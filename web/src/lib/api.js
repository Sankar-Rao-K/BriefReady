// Calls the Supabase Edge Functions and the tables used by the client portal and the scope guard.
import { supabase } from './supabase.js';

const NOT_CONFIGURED = {
  error:
    'The AI service is not connected (Supabase settings are missing). Rule-based findings and manual editing remain active.',
  code: 'NOT_CONFIGURED',
};
const TIMEOUT_MS = 65000;

/** Returns { ok, data } so callers can fall back to rule-based results on failure. */
export async function callFunction(name, body) {
  if (!supabase) return { ok: false, data: NOT_CONFIGURED };
  let timer;
  try {
    const tooLong = new Promise((resolve) => {
      timer = window.setTimeout(
        () => resolve({ timedOut: true }),
        TIMEOUT_MS
      );
    });
    const result = await Promise.race([supabase.functions.invoke(name, { body }), tooLong]);
    if (result.timedOut) {
      return { ok: false, data: { error: 'This took too long. Please try again.', code: 'TIMEOUT' } };
    }
    const { data, error } = result;
    if (error) {
      let payload = {};
      try {
        payload = (await error.context?.json()) ?? {};
      } catch {
        // response had no JSON body
      }
      return { ok: false, data: payload };
    }
    return { ok: true, data: data ?? {} };
  } catch {
    return { ok: false, data: {} };
  } finally {
    window.clearTimeout(timer);
  }
}

/** Same call for the portal screens, which show an error message instead of falling back. */
export async function callFunctionOrThrow(name, body) {
  const { ok, data } = await callFunction(name, body);
  if (ok) return data;
  const err = new Error(data.error || 'Could not reach the server. Please try again.');
  err.code = data.code || '';
  throw err;
}

async function rows(query, what) {
  if (!supabase) throw new Error('Supabase settings are missing (see web/.env.example).');
  const { data, error } = await query();
  if (error) throw new Error(`Could not ${what}. Please try again.`);
  return data || [];
}

export function listShareLinks(briefId) {
  return rows(
    () => supabase.from('share_links').select('id, token, created_at, revoked_at')
      .eq('brief_id', briefId).order('created_at', { ascending: false }),
    'load the client links'
  );
}

export async function revokeShareLink(linkId) {
  const updated = await rows(
    () => supabase.from('share_links').update({ revoked_at: new Date().toISOString() })
      .eq('id', linkId).select('id'),
    'turn off this link'
  );
  if (updated.length === 0) throw new Error('This link was not found in your projects.');
}

export async function listChangeRequests(briefId) {
  const list = await rows(
    () => supabase.from('change_requests').select('id, status, comment, items, created_at, decided_at')
      .eq('brief_id', briefId).order('created_at', { ascending: false }),
    'load the change requests'
  );
  return list.map(({ items, ...row }) => ({ ...(items?.[0] || {}), ...row }));
}

export function saveChangeRequest({ brief_id: briefId, client_message: clientMessage, ...item }) {
  return rows(
    () => supabase.from('change_requests')
      .insert({ brief_id: briefId, client_message: clientMessage, items: [item], status: 'sent' })
      .select('id'),
    'send the change request'
  );
}

/** New answers and decisions from the client portal (I2.5). Each row is handed over only once,
 *  even with two tabs open, because it is marked as processed first. */
export async function takeClientReplies(projectId) {
  if (!supabase || !projectId) return [];
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return [];
  const unread = await rows(
    () => supabase.from('client_responses').select('id, briefs!inner(project_id)')
      .eq('briefs.project_id', projectId).is('processed_at', null),
    'check for client replies'
  );
  if (unread.length === 0) return [];
  return rows(
    () => supabase.from('client_responses').update({ processed_at: new Date().toISOString() })
      .in('id', unread.map((r) => r.id)).is('processed_at', null)
      .select('id, brief_id, kind, question, answer, decision, comment, created_at'),
    'read the client replies'
  );
}

/** The exact saved version a client decided on. */
export async function loadBriefVersion(briefId) {
  const [row] = await rows(
    () => supabase.from('briefs').select('id, version, content').eq('id', briefId),
    'load the approved version'
  );
  return row || null;
}
