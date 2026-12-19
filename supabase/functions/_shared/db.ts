// Small helper for the database and login API. The service-role key stays inside the Edge Functions.

const url = () => Deno.env.get("SUPABASE_URL") ?? "";
const serviceKey = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

export const hasDatabase = () => Boolean(url() && serviceKey());

export class DbError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** Calls the database as the service role, which is not limited by Row Level Security.
 *  Every caller must check for itself what the visitor may see. */
// deno-lint-ignore no-explicit-any
export async function db(path: string, init: { method?: string; body?: unknown } = {}): Promise<any[]> {
  const res = await fetch(`${url()}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: serviceKey(),
      Authorization: `Bearer ${serviceKey()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) {
    let code = "";
    try {
      code = JSON.parse(text).code ?? "";
    } catch { /* not JSON */ }
    throw new DbError(res.status, code, text.slice(0, 300));
  }
  return text ? JSON.parse(text) : [];
}

/** The signed-in user's id, checked by Supabase Auth. Null for a visitor. */
export async function signedInUserId(req: Request): Promise<string | null> {
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization) return null;
  const res = await fetch(`${url()}/auth/v1/user`, {
    headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") || serviceKey(), Authorization: authorization },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    await res.body?.cancel();
    return null;
  }
  const user = await res.json();
  return typeof user?.id === "string" ? user.id : null;
}
