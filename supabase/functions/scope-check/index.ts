// POST /functions/v1/scope-check   (Round 3, improvement 3)
// Body: { briefItems: [{ id, text }], message }
// Returns each request in the message as in_scope, change or new_work, with the client's quote.
import { corsHeaders, json } from "../_shared/cors.ts";
import { GeminiError, generateJson } from "../_shared/gemini.ts";
import { asData, SCOPE_SCHEMA, SCOPE_SYSTEM_PROMPT } from "../_shared/prompt.ts";
import { type BriefItem, validateScope } from "../_shared/validate.ts";
import { overLimit } from "../_shared/usage.ts";

export const MAX_MESSAGE = 4000;

const COMMON = new Set(("the and for with you your our can could please add need want also this that have will would " +
  "make change from into new some any are not but just page pages").split(" "));
const wordsOf = (s: string) =>
  new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !COMMON.has(w)));

/** Used when Gemini is unavailable. It never says "in scope", because only a person or the AI
 *  can judge that, and it always asks the builder to check. */
export function ruleScope(message: string, briefItems: BriefItem[]) {
  return message.split(/\n+|(?<=[.!?])\s+|\s+(?:and also|also|and)\s+/i)
    .map((s) => s.trim().replace(/[.!?,\s]+$/, ""))
    .filter((s) => wordsOf(s).size > 0)
    .slice(0, 12)
    .map((quote) => {
      const words = wordsOf(quote);
      const line = briefItems.find((b) => [...wordsOf(b.text)].some((w) => words.has(w)));
      return {
        quote,
        class: line ? "change" as const : "new_work" as const,
        brief_item_id: line?.id ?? null,
        brief_line: line?.text ?? "",
        requested_work: quote,
        reason: line ? "Shares words with an agreed line. Please check." : "No agreed line mentions this. Please check.",
        what_changes: quote,
        question: "",
      };
    });
}

export async function handleScopeCheck(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST.", code: "BAD_REQUEST" }, 405);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "The request body must be JSON.", code: "BAD_REQUEST" }, 400);
  }

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return json({ error: "Please paste the client's new message first.", code: "BAD_REQUEST" }, 400);
  if (message.length > MAX_MESSAGE) {
    return json({
      error: `Please keep the message under ${MAX_MESSAGE.toLocaleString("en-IN")} characters.`,
      code: "TOO_LONG",
    }, 400);
  }
  const briefItems: BriefItem[] = (Array.isArray(body?.briefItems) ? body.briefItems : [])
    .slice(0, 60)
    // deno-lint-ignore no-explicit-any
    .map((b: any) => ({ id: String(b?.id ?? "").trim().slice(0, 40), text: String(b?.text ?? "").trim().slice(0, 600) }))
    .filter((b: BriefItem) => b.id && b.text);
  if (briefItems.length === 0) {
    return json({ error: "The approved brief has no confirmed lines to compare with.", code: "EMPTY_BRIEF" }, 400);
  }

  const fallback = () => json({ items: ruleScope(message, briefItems), ai_status: "rules" });
  if (await overLimit(req)) return fallback();

  try {
    const ai = await generateJson(
      SCOPE_SYSTEM_PROMPT,
      `Approved brief lines:\n${briefItems.map((b) => `[${b.id}] ${b.text}`).join("\n")}\n\n` +
        `<request>\n${asData(message)}\n</request>\n\nReturn the JSON for this message.`,
      SCOPE_SCHEMA,
    );
    const items = validateScope(ai, message, briefItems);
    return items.length ? json({ items, ai_status: "ok" }) : fallback();
  } catch (e) {
    console.error("scope-check failed:", e instanceof GeminiError ? e.code : e);
    return fallback();
  }
}

if (import.meta.main) Deno.serve(handleScopeCheck);
