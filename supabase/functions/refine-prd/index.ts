// POST /functions/v1/refine-prd
// Body: { stream, role, sourceText, acceptedFindings: Finding[], openQuestions: Question[] }
// Rewrites the PRD sections in clean prose, ONLY from findings the user kept.
import { corsHeaders, json } from "../_shared/cors.ts";
import { FRIENDLY, GeminiError, generateJson } from "../_shared/gemini.ts";
import { asData, PRD_FIELDS, PRD_SCHEMA, PRD_SYSTEM_PROMPT } from "../_shared/prompt.ts";
import { validatePrd } from "../_shared/validate.ts";

export async function handleRefinePrd(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST.", code: "BAD_REQUEST" }, 405);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "The request body must be JSON.", code: "BAD_REQUEST" }, 400);
  }

  const findings = Array.isArray(body?.acceptedFindings) ? body.acceptedFindings : [];
  if (findings.length === 0) {
    return json({ error: "There are no findings to build the PRD from.", code: "BAD_REQUEST" }, 400);
  }

  // Send only the fields Gemini needs, with length limits.
  // deno-lint-ignore no-explicit-any
  const slimFindings = findings.slice(0, 40).map((f: any) => ({
    label: String(f?.label ?? ""), type: String(f?.type ?? ""),
    text: String(f?.text ?? "").slice(0, 400),
    source_quote: f?.source_quote ? String(f.source_quote).slice(0, 300) : null,
    decision_state: String(f?.decision_state ?? ""),
  }));
  const openQuestions = (Array.isArray(body?.openQuestions) ? body.openQuestions : [])
    // deno-lint-ignore no-explicit-any
    .slice(0, 10).map((q: any) => String(q?.text ?? "").slice(0, 300));
  const source = typeof body?.sourceText === "string" ? asData(body.sourceText.slice(0, 20000)) : "";

  const userPrompt = `Stream: ${String(body?.stream ?? "General").slice(0, 60)}\n` +
    `Role: ${body?.role === "client" ? "client" : "freelancer"}\n\n` +
    `<request>\n${source}\n</request>\n\n` +
    `Accepted findings (the ONLY facts you may use):\n${JSON.stringify(slimFindings, null, 2)}\n\n` +
    `Open questions (write these as 'To be confirmed'):\n${JSON.stringify(openQuestions, null, 2)}`;

  try {
    let model = "";
    const ai = await generateJson(PRD_SYSTEM_PROMPT, userPrompt, PRD_SCHEMA, (name) => model = name);
    return json({ prd: validatePrd(ai, PRD_FIELDS), model });
  } catch (e) {
    const code = e instanceof GeminiError ? e.code : "AI_UNAVAILABLE";
    if (!(e instanceof GeminiError)) console.error("refine-prd failed:", e);
    const info = FRIENDLY[code];
    return json({ error: info.message, code }, info.status);
  }
}

if (import.meta.main) Deno.serve(handleRefinePrd);
