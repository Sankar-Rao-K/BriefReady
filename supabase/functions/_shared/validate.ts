// Server-side checks on Gemini output. Nothing reaches the user unless it passes.
import { DECISION_STATES, FINDING_TYPES, LABELS } from "./prompt.ts";

export type Finding = {
  label: (typeof LABELS)[number];
  type: (typeof FINDING_TYPES)[number];
  text: string;
  source_quote: string | null;
  start: number | null;
  end: number | null;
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
export function validateAnalysis(ai: any, original: string) {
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
      });
      continue;
    }

    // confirmed / unclear MUST quote the original word for word
    const found = locateQuote(original, f.source_quote);
    if (!found) {
      rejected.push({ reason: "quote not found in original text", item: f });
      continue;
    }
    // A "confirmed" item whose own text says it is vague or unspecified is really unclear.
    const label = f.label === "confirmed" && SOUNDS_UNSETTLED.test(text) ? "unclear" : f.label;
    accepted.push({
      label, type, text, source_quote: found.quote, start: found.start, end: found.end,
      decision_state: DECISION_STATES.includes(f.decision_state) ? f.decision_state : "requested",
      origin: "ai", accepted: false,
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

// deno-lint-ignore no-explicit-any
export function validatePrd(ai: any, fields: readonly string[]) {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = ai?.[f];
    out[f] = typeof v === "string" && v.trim() ? v.trim().slice(0, 4000) : "To be confirmed";
  }
  return out;
}
