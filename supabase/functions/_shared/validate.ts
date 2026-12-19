// Server-side checks on Gemini output. Nothing reaches the user unless it passes.
import { DECISION_STATES, FINDING_TYPES, LABELS, SCOPE_CLASSES } from "./prompt.ts";
import type { Message } from "./messages.ts";

export type Finding = {
  label: (typeof LABELS)[number];
  type: (typeof FINDING_TYPES)[number];
  text: string;
  source_quote: string | null;
  start: number | null;
  end: number | null;
  message_id?: string | null;
  decision_state: (typeof DECISION_STATES)[number];
  origin: "ai";
  accepted: false;
};

export const MAX_FINDINGS = 25;

const SOUNDS_UNSETTLED =
  /\b(vague|unclear|ambiguous|not (?:clearly )?(?:specified|defined|stated|mentioned|clear|given|provided)|unspecified|undefined|left open|left vague|to be (?:confirmed|decided)|tbd|without a (?:concrete|specific|clear|fixed))\b/i;
export const MAX_QUESTIONS = 6;

/** Finds the quote in the original text. Exact match first, then case-insensitive.
 *  Returns the words as they appear in the ORIGINAL text, with their position. */
export function locateQuote(original: string, quote: unknown) {
  if (typeof quote !== "string") return null;
  const q = quote.trim();
  if (!q) return null;
  let start = original.indexOf(q);
  if (start === -1) start = original.toLowerCase().indexOf(q.toLowerCase());
  if (start === -1) return null;
  return { quote: original.slice(start, start + q.length), start, end: start + q.length };
}

// deno-lint-ignore no-explicit-any
/** With messages, each quote must be inside the message the AI names, and start/end count inside it. */
export function validateAnalysis(ai: any, original: string, messages: Message[] | null = null) {
  const byId = new Map((messages ?? []).map((m) => [m.id, m]));
  const clientKnown = (messages ?? []).some((m) => m.is_client);
  const accepted: Finding[] = [];
  const rejected: { reason: string; item: unknown }[] = [];
  const items = Array.isArray(ai?.findings) ? ai.findings : [];

  for (const f of items) {
    if (accepted.length >= MAX_FINDINGS) break;
    if (!f || typeof f.text !== "string" || !f.text.trim()) {
      rejected.push({ reason: "empty text", item: f });
      continue;
    }
    if (!LABELS.includes(f.label)) {
      rejected.push({ reason: "unknown label", item: f });
      continue;
    }
    const type = FINDING_TYPES.includes(f.type) ? f.type : "constraint";
    const text = f.text.trim().slice(0, 400);

    if (f.label === "missing") {
      accepted.push({
        label: "missing", type, text, source_quote: null, start: null, end: null,
        decision_state: "undecided", origin: "ai", accepted: false,
        ...(messages ? { message_id: null } : {}),
      });
      continue;
    }

    // confirmed / unclear MUST quote the original word for word
    const message = messages ? byId.get(String(f.message_id ?? "")) : null;
    if (messages && !message) {
      rejected.push({ reason: "unknown message id", item: f });
      continue;
    }
    const found = locateQuote(message ? message.text : original, f.source_quote);
    if (!found) {
      rejected.push({ reason: "quote not found in original text", item: f });
      continue;
    }
    // A "confirmed" item whose own text says it is vague or unspecified is really unclear.
    // Only the client can confirm a requirement, so a builder's message never does.
    const notFromClient = message ? clientKnown && !message.is_client : false;
    const label = f.label === "confirmed" && (notFromClient || SOUNDS_UNSETTLED.test(text))
      ? "unclear" : f.label;
    accepted.push({
      label, type, text, source_quote: found.quote, start: found.start, end: found.end,
      decision_state: DECISION_STATES.includes(f.decision_state) ? f.decision_state : "requested",
      origin: "ai", accepted: false,
      ...(message ? { message_id: message.id } : {}),
    });
  }

  const questions = (Array.isArray(ai?.questions) ? ai.questions : [])
    // deno-lint-ignore no-explicit-any
    .filter((q: any) => q && typeof q.text === "string" && q.text.trim())
    // deno-lint-ignore no-explicit-any
    .sort((a: any, b: any) => (a.priority ?? 99) - (b.priority ?? 99))
    .slice(0, MAX_QUESTIONS)
    // deno-lint-ignore no-explicit-any
    .map((q: any, i: number) => ({ priority: i + 1, text: q.text.trim().slice(0, 300) }));

  return { findings: accepted, questions, rejected };
}

export type ConflictSide = { message_id: string; quote: string };
export type Conflict = { type: string; earlier: ConflictSide; latest: ConflictSide };

/** Keeps a conflict only if both quotes are really in two different client messages.
 *  The later message always becomes "latest", whatever order the AI used. */
// deno-lint-ignore no-explicit-any
export function validateConflicts(ai: any, messages: Message[]): Conflict[] {
  const order = new Map(messages.map((m, i) => [m.id, i]));
  const clientKnown = messages.some((m) => m.is_client);
  const out: Conflict[] = [];
  const seen = new Set<string>();

  // deno-lint-ignore no-explicit-any
  const side = (raw: any): ConflictSide | null => {
    const index = order.get(String(raw?.message_id ?? ""));
    if (index === undefined) return null;
    const message = messages[index];
    if (clientKnown && !message.is_client) return null;
    const found = locateQuote(message.text, raw.quote);
    return found ? { message_id: message.id, quote: found.quote } : null;
  };

  for (const c of Array.isArray(ai?.conflicts) ? ai.conflicts.slice(0, 10) : []) {
    const a = side(c?.earlier), b = side(c?.latest);
    if (!a || !b || a.message_id === b.message_id) continue;
    if (a.quote.toLowerCase() === b.quote.toLowerCase()) continue;
    const [earlier, latest] = order.get(a.message_id)! < order.get(b.message_id)! ? [a, b] : [b, a];
    const type = FINDING_TYPES.includes(c.type) ? c.type : "constraint";
    const key = `${type}|${earlier.message_id}|${latest.message_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ type, earlier, latest });
  }
  return out;
}

export type BriefItem = { id: string; text: string };

/** Every item must quote the client's message. Without a real brief line, nothing counts as agreed. */
// deno-lint-ignore no-explicit-any
export function validateScope(ai: any, message: string, briefItems: BriefItem[]) {
  const lines = new Map(briefItems.map((b) => [b.id, b]));
  const words = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";
  // deno-lint-ignore no-explicit-any
  return (Array.isArray(ai?.items) ? ai.items : []).slice(0, 12).flatMap((raw: any) => {
    const found = locateQuote(message, raw?.quote);
    if (!found) return [];
    const line = lines.get(String(raw.brief_item_id ?? "")) ?? null;
    let cls = SCOPE_CLASSES.includes(raw.class) ? raw.class : "new_work";
    if (!line) cls = "new_work";
    const matched = cls === "new_work" ? null : line;
    return [{
      quote: found.quote,
      class: cls as (typeof SCOPE_CLASSES)[number],
      brief_item_id: matched?.id ?? null,
      brief_line: matched?.text ?? "",
      requested_work: words(raw.requested_work, 300) || found.quote,
      reason: words(raw.reason, 300),
      what_changes: words(raw.what_changes, 400) || found.quote,
      question: words(raw.question, 300),
    }];
  });
}

// deno-lint-ignore no-explicit-any
export function validatePrd(ai: any, fields: readonly string[]) {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = ai?.[f];
    out[f] = typeof v === "string" && v.trim() ? v.trim().slice(0, 4000) : "To be confirmed";
  }
  return out;
}
