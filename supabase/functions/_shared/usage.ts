// Stops one visitor from using up the shared Gemini quota (fault F7).
import { db, hasDatabase } from "./db.ts";

const HOUR = 60 * 60 * 1000;

async function visitorHash(req: Request): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const salt = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${ip}`));
  return [...new Uint8Array(bytes)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** True when this visitor has reached the hourly limit. If counting fails, the request goes through. */
export async function overLimit(req: Request, now = Date.now()): Promise<boolean> {
  if (!hasDatabase()) return false; // running on a laptop, for example for the evaluation
  const limit = Number(Deno.env.get("AI_CALLS_PER_HOUR")) || 40;
  try {
    const visitor = await visitorHash(req);
    const since = new Date(now - HOUR).toISOString();
    const rows = await db(`api_usage?select=id&visitor=eq.${visitor}&created_at=gte.${since}&limit=${limit}`);
    if (rows.length >= limit) return true;
    await db("api_usage", { method: "POST", body: { visitor } });
    await db(`api_usage?created_at=lt.${new Date(now - 24 * HOUR).toISOString()}`, { method: "DELETE" });
  } catch (e) {
    console.error("usage check failed:", e instanceof Error ? e.message : e);
  }
  return false;
}

export const LIMIT_MESSAGE =
  "You have used all AI checks for this hour. Rule-based findings and manual editing remain active. Please try again later.";
