// Calls the Gemini REST API. The key and model live only in Supabase secrets.

export class GeminiError extends Error {
  constructor(public code: "NO_API_KEY" | "QUOTA_EXCEEDED" | "AUTH_ERROR" | "AI_UNAVAILABLE" | "BAD_OUTPUT",
              message: string) {
    super(message);
  }
}

export function geminiModel(): string {
  return Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
}

const API_BASE = Deno.env.get("GEMINI_API_BASE") ||
  "https://generativelanguage.googleapis.com/v1beta";

async function callOnce(system: string, userText: string, schema: unknown): Promise<unknown> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new GeminiError("NO_API_KEY", "Gemini API key is not configured on the server.");

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/models/${geminiModel()}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.2,
          maxOutputTokens: 8192,
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (_e) {
    throw new GeminiError("AI_UNAVAILABLE", "Gemini could not be reached (timeout or network).");
  }

  if (res.status === 429) throw new GeminiError("QUOTA_EXCEEDED", "Gemini quota reached.");
  if (res.status === 401 || res.status === 403) {
    throw new GeminiError("AUTH_ERROR", "Gemini API key is invalid or not authorised.");
  }
  if (!res.ok) {
    console.error("Gemini HTTP", res.status, (await res.text()).slice(0, 500));
    throw new GeminiError("AI_UNAVAILABLE", `Gemini returned HTTP ${res.status}.`);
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
    throw new GeminiError("BAD_OUTPUT", "Gemini returned text that is not valid JSON.");
  }
}

/** One retry for broken JSON or a temporary failure; never retries quota or auth errors. */
export async function generateJson(system: string, userText: string, schema: unknown) {
  try {
    return await callOnce(system, userText, schema);
  } catch (e) {
    if (e instanceof GeminiError && (e.code === "AI_UNAVAILABLE" || e.code === "BAD_OUTPUT")) {
      return await callOnce(system, userText, schema);
    }
    throw e;
  }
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
