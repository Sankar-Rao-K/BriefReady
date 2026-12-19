// POST /functions/v1/portal   (Round 3, improvement 2)
// create        { brief_id }                              signed-in builder -> { link_id, token }
// view          { token }                                 client -> read-only brief
// respond       { token, answers, decision, comment }     client -> saved against that exact version
// decide_change { token, change_id, decision, comment }   client -> approves or rejects a change request
//
// The client has no account. The long random token is the only key, so every action checks it first,
// and view returns only the fields listed here, never the builder's chat, notes or history.
import { corsHeaders, json } from "../_shared/cors.ts";
import { db, DbError, signedInUserId } from "../_shared/db.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{48}$/;
const MAX_TEXT = 2000;

class PortalError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
const bad = (message: string) => new PortalError(400, "BAD_REQUEST", message);
const words = (v: unknown) => typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "";

function newToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
type Row = any;

async function linkFor(token: unknown): Promise<Row> {
  const notFound = new PortalError(404, "LINK_NOT_FOUND", "This link is not valid.");
  if (typeof token !== "string" || !TOKEN.test(token)) throw notFound;
  const [link] = await db(`share_links?select=id,brief_id,revoked_at&token=eq.${token}`);
  if (!link) throw notFound;
  if (link.revoked_at) {
    throw new PortalError(410, "LINK_REVOKED", "This link has been turned off. Ask the sender for a new one.");
  }
  return link;
}

/** Brief fields as plain text. Empty or "To be confirmed" becomes null. */
export function fieldsOf(content: Row): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [name, value] of Object.entries(content?.brief?.fields ?? {})) {
    const text = words(value);
    out[name] = text && text.toLowerCase() !== "to be confirmed" ? text : null;
  }
  return out;
}

export function changesBetween(before: Record<string, string | null>, now: Record<string, string | null>) {
  const added = [], removed = [], changed = [];
  for (const field of new Set([...Object.keys(before), ...Object.keys(now)])) {
    const from = before[field] ?? null, to = now[field] ?? null;
    if (from === to) continue;
    if (!from) added.push({ field, value: to });
    else if (!to) removed.push({ field, value: from });
    else changed.push({ field, from, to });
  }
  return { added, removed, changed };
}

export function openQuestions(content: Row): string[] {
  const list = content?.session?.questions;
  return (Array.isArray(list) ? list : [])
    .filter((q: Row) => q && q.selected !== false && !q.answered && words(q.text))
    .map((q: Row) => words(q.text))
    .slice(0, 20);
}

function quotesOf(content: Row): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [name, list] of Object.entries(content?.brief?.quotes ?? {})) {
    const quotes = (Array.isArray(list) ? list : []).map(words).filter(Boolean).slice(0, 5);
    if (quotes.length) out[name] = quotes;
  }
  return out;
}

const changeForClient = (row: Row) => {
  const item = Array.isArray(row.items) ? row.items[0] ?? {} : {};
  return {
    id: row.id,
    status: row.status,
    created_at: row.created_at,
    class: item.class === "change" ? "change" : "new_work",
    requested_work: words(item.requested_work) || words(item.what_changes),
    quote: words(item.quote),
    brief_line: words(item.brief_line),
    what_changes: words(item.what_changes),
    questions: words(item.questions),
    timeline: words(item.timeline) || "To be confirmed",
    cost: words(item.cost) || "To be confirmed",
  };
};

async function create(req: Request, body: Row) {
  const userId = await signedInUserId(req);
  if (!userId) throw new PortalError(401, "SIGN_IN", "Please sign in and save the project first.");
  if (typeof body.brief_id !== "string" || !UUID.test(body.brief_id)) {
    throw bad("Save the project first to create a client link.");
  }
  const [brief] = await db(`briefs?select=id,projects(owner_id)&id=eq.${body.brief_id}`);
  if (!brief || brief.projects?.owner_id !== userId) {
    throw new PortalError(404, "NOT_FOUND", "This saved version was not found in your projects.");
  }
  // Clicking twice gives the same link, not two.
  const [active] = await db(
    `share_links?select=id,token&brief_id=eq.${brief.id}&revoked_at=is.null&order=created_at.desc&limit=1`,
  );
  const link = active ?? (await db("share_links", { method: "POST", body: { brief_id: brief.id, token: newToken() } }))[0];
  return { link_id: link.id, token: link.token };
}

async function view(body: Row) {
  const link = await linkFor(body.token);
  const [brief] = await db(`briefs?select=id,project_id,version,content,projects(name)&id=eq.${link.brief_id}`);
  if (!brief) throw new PortalError(404, "LINK_NOT_FOUND", "This link is not valid.");

  const [previous, responses, changes] = await Promise.all([
    db(`briefs?select=version,content,share_links!inner(id)&project_id=eq.${brief.project_id}` +
      `&version=lt.${brief.version}&order=version.desc&limit=1`),
    db(`client_responses?select=kind,question,answer,decision,comment,created_at&brief_id=eq.${brief.id}&order=created_at.asc`),
    db(`change_requests?select=id,status,items,created_at&brief_id=eq.${brief.id}&status=neq.draft&order=created_at.desc`),
  ]);

  const fields = fieldsOf(brief.content);
  const decided = responses.find((r) => r.kind === "decision");
  return {
    project_name: brief.projects?.name ?? "Project brief",
    version: brief.version,
    brief: { fields, quotes: quotesOf(brief.content) },
    questions: openQuestions(brief.content),
    changes: previous[0]
      ? changesBetween(fieldsOf(previous[0].content), fields)
      : { added: [], removed: [], changed: [] },
    decision: decided?.decision ?? null,
    decision_comment: decided?.comment ?? "",
    answers: responses.filter((r) => r.kind !== "decision")
      .map((r) => ({ question: r.question, answer: r.answer ?? "", not_sure: r.kind === "not_sure" })),
    change_requests: changes.map(changeForClient),
  };
}

async function respond(body: Row) {
  const link = await linkFor(body.token);
  const decision = body.decision ?? null;
  if (decision !== null && decision !== "approved" && decision !== "changes_requested") {
    throw bad("The decision must be Approve or Request changes.");
  }
  const comment = words(body.comment);
  if (decision === "changes_requested" && !comment) {
    throw bad("Please add a short comment explaining the requested changes.");
  }

  const [brief] = await db(`briefs?select=id,content&id=eq.${link.brief_id}`);
  const asked = new Set(openQuestions(brief?.content));
  const base = { link_id: link.id, brief_id: link.brief_id, question: null, answer: null, decision: null, comment: null };
  const rows: Row[] = [];
  for (const a of Array.isArray(body.answers) ? body.answers.slice(0, 20) : []) {
    const question = words(a?.question), answer = words(a?.answer);
    if (!asked.delete(question)) continue; // unknown or repeated question
    if (a.not_sure === true) rows.push({ ...base, kind: "not_sure", question });
    else if (answer) rows.push({ ...base, kind: "answer", question, answer });
  }
  if (decision) rows.push({ ...base, kind: "decision", decision, comment: comment || null });
  if (rows.length === 0) throw bad("There is nothing to send yet.");

  const already = new PortalError(409, "ALREADY_DECIDED", "A decision was already sent for this version.");
  const [decided] = await db(`client_responses?select=id&brief_id=eq.${link.brief_id}&kind=eq.decision&limit=1`);
  if (decided) throw already;
  try {
    await db("client_responses", { method: "POST", body: rows }); // all rows or none
  } catch (e) {
    if (e instanceof DbError && e.code === "23505") throw already; // two clicks at the same moment
    throw e;
  }
  if (decision) {
    await db("approvals", { method: "POST", body: { brief_id: link.brief_id, decision, comment: comment || null } });
    await db(`briefs?id=eq.${link.brief_id}`, { method: "PATCH", body: { status: decision } });
  }
  return { ok: true, decision };
}

async function decideChange(body: Row) {
  const link = await linkFor(body.token);
  if (typeof body.change_id !== "string" || !UUID.test(body.change_id)) throw bad("The change request was not found.");
  if (body.decision !== "approved" && body.decision !== "rejected") throw bad("Please approve or reject the request.");
  const [row] = await db(
    `change_requests?id=eq.${body.change_id}&brief_id=eq.${link.brief_id}&status=eq.sent`,
    {
      method: "PATCH",
      body: { status: body.decision, comment: words(body.comment) || null, decided_at: new Date().toISOString() },
    },
  );
  if (!row) throw new PortalError(409, "ALREADY_DECIDED", "This change request was already decided or was withdrawn.");
  return { ok: true, change_request: changeForClient(row) };
}

export async function handlePortal(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST.", code: "BAD_REQUEST" }, 405);
  try {
    let body: Row;
    try {
      body = await req.json();
    } catch {
      throw bad("The request body must be JSON.");
    }
    switch (body?.action) {
      case "create": return json(await create(req, body));
      case "view": return json(await view(body));
      case "respond": return json(await respond(body));
      case "decide_change": return json(await decideChange(body));
      default: throw bad("Unknown action.");
    }
  } catch (e) {
    if (e instanceof PortalError) return json({ error: e.message, code: e.code }, e.status);
    console.error("portal failed:", e instanceof Error ? e.message : e);
    return json({ error: "Something went wrong on our side. Please try again.", code: "SERVER_ERROR" }, 500);
  }
}

if (import.meta.main) Deno.serve(handlePortal);
