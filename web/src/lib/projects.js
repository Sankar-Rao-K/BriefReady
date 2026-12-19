// Accounts and saved projects (plan feature S2), using Lalitha's tables.
// Row Level Security makes sure each user only ever sees their own projects.
import { supabase } from './supabase.js';

const SNAPSHOT_VERSION = 1;
export const MAX_REQUEST_CHARS = 20000;
const LABELS = new Set(['confirmed', 'unclear', 'missing']);
const STATES = new Set(['requested', 'current_practice', 'considering', 'undecided']);
const ORIGINS = new Set(['rule', 'ai', 'user']);

function requireClient() {
  if (!supabase) throw new Error('Saving needs Supabase settings (see web/.env.example).');
  return supabase;
}

// ---------------------------------------------------------------- auth
export async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

export function onAuthChange(callback) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, s) => callback(s?.user ?? null));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email, password) {
  const { error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email, password) {
  const { data, error } = await requireClient().auth.signUp({ email, password });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

/** Reviewer access without an account. Each visitor gets a private, temporary login.
 *  If anonymous sign-ins are off in Supabase, the shared demo account is used instead. */
export async function signInAsDemo() {
  const db = requireClient();
  if (await getCurrentUser()) return;
  const { error } = await db.auth.signInAnonymously();
  if (!error) return;
  const email = import.meta.env.VITE_DEMO_EMAIL;
  const password = import.meta.env.VITE_DEMO_PASSWORD;
  if (!email || !password) throw error;
  await signIn(email, password);
}

export async function signOut() {
  await requireClient().auth.signOut();
}

// ---------------------------------------------------------------- helpers
function snapshotOf(session) {
  return {
    ...session,
    messages: (session.messages || []).map((m) => ({ ...m, animate: false })),
  };
}

function findingRows(findings, text, projectId, requestId) {
  return (findings || [])
    .filter((f) => f && !f.dismissed && LABELS.has(f.label) && typeof f.text === 'string' && f.text.trim())
    .map((f) => {
      const start = f.source_quote ? text.indexOf(f.source_quote) : -1;
      return {
        project_id: projectId,
        request_id: requestId,
        label: f.label,
        type: f.type || 'constraint',
        text: f.text,
        decision_state: STATES.has(f.decision_state) ? f.decision_state : null,
        source_quote: f.source_quote || null,
        start_pos: start >= 0 ? start : null,
        end_pos: start >= 0 ? start + f.source_quote.length : null,
        origin: ORIGINS.has(f.origin) ? f.origin : 'user',
        accepted: Boolean(f.accepted),
      };
    });
}

function clarificationRows(questions, projectId) {
  return (questions || [])
    .filter((q) => q && typeof q.text === 'string' && q.text.trim())
    .map((q, i) => ({
      project_id: projectId,
      question: q.text,
      priority: i + 1,
      answer: q.answerText || null,
      status: q.answered ? 'answered' : q.selected === false ? 'dropped' : q.notSure ? 'not_sure' : 'open',
    }));
}

function check(result, what) {
  if (result.error) {
    const e = new Error(`Could not save ${what}: ${result.error.message}`);
    e.cause = result.error;
    throw e;
  }
  return result.data;
}

// ---------------------------------------------------------------- save
/**
 * Saves the current workspace. Each save creates a new brief version (v1, v2, ...).
 * The original request rows are never changed; a new row is added only when the text changes.
 */
export async function saveProject({ session, brief, prd, quotes, name }) {
  const db = requireClient();
  const user = await getCurrentUser();
  if (!user) throw new Error('Please sign in to save projects.');

  const projectName = (name || '').trim().slice(0, 120) || 'Untitled project';
  const inputPath = session.entryMode === 'scratch' ? 'guided' : 'paste';
  let projectId = session.projectId || null;

  // 1. Project row (create, or rename the existing one)
  if (projectId) {
    const rows = check(
      await db.from('projects').update({ name: projectName }).eq('id', projectId).select('id'),
      'the project'
    );
    if (!rows || rows.length === 0) projectId = null; // it was deleted elsewhere
  }
  if (!projectId) {
    const created = check(
      await db.from('projects').insert({ name: projectName, input_path: inputPath }).select('id').single(),
      'the project'
    );
    projectId = created.id;
  }

  // 2. Original request (only stored if it fits the 20,000-character rule)
  const text = session.sourceText || '';
  let requestId = null;
  if (text.trim() && text.length <= MAX_REQUEST_CHARS) {
    const latest = check(
      await db.from('requests').select('id, original_text').eq('project_id', projectId)
        .order('created_at', { ascending: false }).limit(1).maybeSingle(),
      'the request'
    );
    if (latest && latest.original_text === text) {
      requestId = latest.id;
    } else {
      const kind = session.conversation ? 'conversation'
        : text.includes('\n\nClient answers:\n') ? 'with_answers' : 'original';
      requestId = check(
        await db.from('requests').insert({ project_id: projectId, original_text: text, kind })
          .select('id').single(),
        'the request'
      ).id;
    }
  }

  // 3. Current findings and client questions (replaced on every save)
  check(await db.from('findings').delete().eq('project_id', projectId), 'findings');
  const fRows = requestId ? findingRows(session.findings, text, projectId, requestId) : [];
  if (fRows.length) check(await db.from('findings').insert(fRows), 'findings');

  check(await db.from('clarifications').delete().eq('project_id', projectId), 'questions');
  const qRows = clarificationRows(session.questions, projectId);
  if (qRows.length) check(await db.from('clarifications').insert(qRows), 'questions');

  // 4. New brief version holding the full workspace snapshot
  const last = check(
    await db.from('briefs').select('version').eq('project_id', projectId)
      .order('version', { ascending: false }).limit(1).maybeSingle(),
    'the brief'
  );
  const version = (last?.version ?? 0) + 1;
  const savedBrief = check(
    await db.from('briefs').insert({
      project_id: projectId,
      version,
      status: session.approvalStatus || 'draft',
      content: {
        snapshotVersion: SNAPSHOT_VERSION,
        brief: brief ? { ...brief, quotes: quotes ?? {} } : null, // the portal shows these quotes
        prd: prd ?? null,
        session: snapshotOf({ ...session, projectId, projectName }),
      },
    }).select('id').single(),
    'the brief'
  );

  // 5. Client decision on this exact version (plan feature C2)
  if (session.approvalSource !== 'client'
    && (session.approvalStatus === 'approved' || session.approvalStatus === 'changes_requested')) {
    check(
      await db.from('approvals').insert({
        brief_id: savedBrief.id,
        decision: session.approvalStatus,
        comment: session.approvalNote || null,
      }),
      'the approval'
    );
  }

  return { projectId, projectName, version, briefId: savedBrief.id };
}

// ---------------------------------------------------------------- list / open / delete
export async function listProjects() {
  const db = requireClient();
  const rows = check(
    await db.from('projects')
      .select('id, name, input_path, created_at, briefs(version, status, created_at)')
      .order('created_at', { ascending: false }),
    'projects'
  );
  return (rows || []).map((p) => {
    const versions = (p.briefs || []).slice().sort((a, b) => b.version - a.version);
    return {
      id: p.id,
      name: p.name,
      inputPath: p.input_path,
      createdAt: p.created_at,
      latestVersion: versions[0]?.version ?? 0,
      latestStatus: versions[0]?.status ?? 'draft',
      updatedAt: versions[0]?.created_at ?? p.created_at,
    };
  });
}

export async function loadProject(id) {
  const db = requireClient();
  const project = check(await db.from('projects').select('id, name').eq('id', id).single(), 'project');
  const latest = check(
    await db.from('briefs').select('id, version, content').eq('project_id', id)
      .order('version', { ascending: false }).limit(1).maybeSingle(),
    'project'
  );
  const snap = latest?.content?.session;
  if (!snap) throw new Error('This project has no saved brief yet.');
  return {
    ...snap,
    projectId: project.id,
    projectName: project.name,
    briefId: latest.id,
    savedVersion: latest.version,
    briefVersion: latest.version,
    messages: (snap.messages || []).map((m) => ({ ...m, animate: false })),
  };
}

export async function deleteProject(id) {
  // Tables use ON DELETE CASCADE: requests, findings, questions, briefs and approvals go too.
  check(await requireClient().from('projects').delete().eq('id', id), 'the deletion');
}
