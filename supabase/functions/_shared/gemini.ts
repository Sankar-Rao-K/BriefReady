// Calls the Gemini REST API. The key and model live only in Supabase secrets.

export class GeminiError extends Error {
  constructor(public code: "NO_API_KEY" | "QUOTA_EXCEEDED" | "AUTH_ERROR" | "AI_UNAVAILABLE" | "BAD_OUTPUT",
              message: string) {
    super(message);
  }
}

/** Tried in this order. The next model is used when one is busy, retired or out of quota. */
export function geminiModels(): string[] {
  return [...new Set([
    Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
  ])];
}

const API_BASE = Deno.env.get("GEMINI_API_BASE") ||
  "https://generativelanguage.googleapis.com/v1beta";
const TOTAL_MS = 55_000; // the web app stops waiting after 65 seconds
const PER_CALL_MS = 25_000;

async function callOnce(model: string, system: string, userText: string, schema: unknown, ms: number) {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new GeminiError("NO_API_KEY", "Gemini API key is not configured on the server.");

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      // No temperature: Google retired it, and newer models answer HTTP 400 when it is sent.
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: schema,
          thinkingConfig: { thinkingLevel: "low" },
          maxOutputTokens: 16384,
        },
      }),
      signal: AbortSignal.timeout(ms),
    });
  } catch (_e) {
    throw new GeminiError("AI_UNAVAILABLE", `${model}: timeout or network error`);
  }

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500);
    console.error("Gemini", model, "HTTP", res.status, detail);
    if (res.status === 429) throw new GeminiError("QUOTA_EXCEEDED", `${model}: HTTP 429`);
    if (res.status === 401 || res.status === 403 || /API[_ ]KEY[_ ]INVALID|API key (not valid|expired)/i.test(detail)) {
      throw new GeminiError("AUTH_ERROR", `${model}: HTTP ${res.status}, API key refused`);
    }
    throw new GeminiError("AI_UNAVAILABLE", `${model}: HTTP ${res.status}`);
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const raw = parts
    .filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text ?? "")
    .join("")
    .trim();
  try {
    return JSON.parse(raw);
  } catch {
    throw new GeminiError("BAD_OUTPUT", `${model}: answer was not valid JSON`);
  }
}

/** Tries each model once. Key problems stop at once, because no other model would help.
 *  onModel receives the name of the model that answered. */
export async function generateJson(
  system: string, userText: string, schema: unknown, onModel: (name: string) => void = () => {},
) {
  const stopAt = Date.now() + TOTAL_MS;
  const errors: GeminiError[] = [];
  for (const model of geminiModels()) {
    const left = stopAt - Date.now();
    if (left < 3000) break;
    try {
      const answer = await callOnce(model, system, userText, schema, Math.min(PER_CALL_MS, left));
      onModel(model);
      return answer;
    } catch (e) {
      if (!(e instanceof GeminiError) || e.code === "NO_API_KEY" || e.code === "AUTH_ERROR") throw e;
      errors.push(e);
    }
  }
  // "Quota used up" is shown only when every model said so.
  const main = errors.find((e) => e.code !== "QUOTA_EXCEEDED") ?? errors[0];
  throw new GeminiError(main.code, errors.map((e) => e.message).join("; "));
}

export const FRIENDLY: Record<GeminiError["code"], { status: number; message: string }> = {
  NO_API_KEY: {
    status: 503,
    message: "The AI service is not configured yet. Rule-based findings and manual editing remain active.",
  },
  QUOTA_EXCEEDED: {
    status: 429,
    message: "The AI quota is used up for now. Rule-based findings and manual editing remain active. Please try again in a minute.",
  },
  AUTH_ERROR: {
    status: 503,
    message: "The AI key is not authorised. Rule-based findings and manual editing remain active.",
  },
  AI_UNAVAILABLE: {
    status: 502,
    message: "The AI could not be reached right now. Rule-based findings and manual editing remain active.",
  },
  BAD_OUTPUT: {
    status: 502,
    message: "The AI returned an unreadable answer. Rule-based findings and manual editing remain active.",
  },
};
