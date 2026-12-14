// POST /functions/v1/analyze
// Body: { sourceText: string, stream?: string, role?: "client" | "freelancer" }
// Pipeline: input checks -> rule-based scan (rules.ts) -> Gemini -> server-side validation.
import { corsHeaders, json } from "../_shared/cors.ts";
import { scanRequest } from "../_shared/rules.ts";
import { FRIENDLY, GeminiError, generateJson, geminiModel } from "../_shared/gemini.ts";
import { ANALYZE_SCHEMA, ANALYZE_SYSTEM_PROMPT } from "../_shared/prompt.ts";
import { validateAnalysis } from "../_shared/validate.ts";

export const MAX_CHARS = 5000;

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

  const text = typeof body?.sourceText === "string" ? body.sourceText
    : typeof body?.text === "string" ? body.text : "";
  if (!text.trim()) {
    return json({ error: "Please paste a project request first.", code: "BAD_REQUEST" }, 400);
  }
  if (text.length > MAX_CHARS) {
    return json({ error: `Please keep the request under ${MAX_CHARS} characters.`, code: "TOO_LONG" }, 400);
  }

  // 1. Cheap rule-based scan first. It works even when Gemini does not.
  const rules = scanRequest(text);

  // 2. Gemini, with the pasted text clearly marked as data.
  const stream = typeof body.stream === "string" ? body.stream.slice(0, 60) : "General";
  const role = body.role === "client" ? "a client scoping their own project"
    : "a freelancer scoping a client's request";
  const userPrompt = `Context: the user is ${role}. Project stream: ${stream}.\n\n` +
    `<request>\n${text}\n</request>\n\nReturn the JSON for this request.`;

  try {
    const ai = await generateJson(ANALYZE_SYSTEM_PROMPT, userPrompt, ANALYZE_SCHEMA);
    const { findings, questions, rejected } = validateAnalysis(ai, text);
    if (rejected.length) console.warn("Rejected AI findings:", JSON.stringify(rejected).slice(0, 1000));
    return json({
      findings,
      questions,
      rules,
      rejected_count: rejected.length,
      ai_status: "ok",
      model: geminiModel(),
    });
  } catch (e) {
    const code = e instanceof GeminiError ? e.code : "AI_UNAVAILABLE";
    if (!(e instanceof GeminiError)) console.error("analyze failed:", e);
    const info = FRIENDLY[code];
    return json({ error: info.message, code, rules, ai_status: "error" }, info.status);
  }
}

if (import.meta.main) Deno.serve(handleAnalyze);
