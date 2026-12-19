// POST /functions/v1/analyze
// Body: { sourceText, stream?, role?: "client" | "freelancer",
//         messages?: [{ id, sender, time, text, is_client }] }
// Pipeline: input checks -> rule-based scan (rules.ts) -> Gemini -> server-side validation.
// With messages, every finding names its message and contradictions come back as conflicts.
import { corsHeaders, json } from "../_shared/cors.ts";
import { scanRequest } from "../_shared/rules.ts";
import { FRIENDLY, GeminiError, generateJson } from "../_shared/gemini.ts";
import {
  ANALYZE_SCHEMA, ANALYZE_SYSTEM_PROMPT, asData, CONVERSATION_RULES, CONVERSATION_SCHEMA,
} from "../_shared/prompt.ts";
import { messagesForPrompt, readMessages } from "../_shared/messages.ts";
import { validateAnalysis, validateConflicts } from "../_shared/validate.ts";
import { LIMIT_MESSAGE, overLimit } from "../_shared/usage.ts";

export const MAX_CHARS = 20000;

export async function handleAnalyze(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST.", code: "BAD_REQUEST" }, 405);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "The request body must be JSON.", code: "BAD_REQUEST" }, 400);
  }

  const messages = readMessages(body?.messages);
  const text = messages ? messages.map((m) => m.text).join("\n")
    : typeof body?.sourceText === "string" ? body.sourceText
    : typeof body?.text === "string" ? body.text : "";
  if (!text.trim()) {
    return json({ error: "Please paste a project request first.", code: "BAD_REQUEST" }, 400);
  }
  if (text.length > MAX_CHARS) {
    return json({
      error: `Please keep the request under ${MAX_CHARS.toLocaleString("en-IN")} characters.`,
      code: "TOO_LONG",
    }, 400);
  }

  // 1. Cheap rule-based scan first. It works even when Gemini does not.
  const rules = scanRequest(text);

  if (await overLimit(req)) {
    return json({ error: LIMIT_MESSAGE, code: "RATE_LIMITED", rules, ai_status: "error" }, 429);
  }

  // 2. Gemini, with the pasted text clearly marked as data.
  const stream = typeof body.stream === "string" ? body.stream.slice(0, 60) : "General";
  const role = body.role === "client" ? "a client scoping their own project"
    : "a freelancer scoping a client's request";
  const userPrompt = `Context: the user is ${role}. Project stream: ${stream}.\n\n` +
    `<request>\n${messages ? messagesForPrompt(messages) : asData(text)}\n</request>\n\n` +
    `Return the JSON for this request.`;

  let model = "";
  try {
    const ai = await generateJson(
      messages ? ANALYZE_SYSTEM_PROMPT + "\n" + CONVERSATION_RULES : ANALYZE_SYSTEM_PROMPT,
      userPrompt,
      messages ? CONVERSATION_SCHEMA : ANALYZE_SCHEMA,
      (name) => model = name,
    );
    const { findings, questions, rejected } = validateAnalysis(ai, text, messages);
    if (rejected.length) console.warn("Rejected AI findings:", rejected.map((r) => r.reason).join(", "));
    return json({
      findings,
      questions,
      ...(messages ? { conflicts: validateConflicts(ai, messages) } : {}),
      rules,
      rejected_count: rejected.length,
      ai_status: "ok",
      model,
    });
  } catch (e) {
    const code = e instanceof GeminiError ? e.code : "AI_UNAVAILABLE";
    if (!(e instanceof GeminiError)) console.error("analyze failed:", e);
    const info = FRIENDLY[code];
    return json({ error: info.message, code, rules, ai_status: "error", reason: e instanceof GeminiError ? e.message : "" }, info.status);
  }
}

if (import.meta.main) Deno.serve(handleAnalyze);
