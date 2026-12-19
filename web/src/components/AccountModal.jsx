// Sign in, save the current project, and open or delete saved projects (plan feature S2).
import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, LogOut, Save, Trash2, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase.js';
import {
  deleteProject,
  getCurrentUser,
  listProjects,
  loadProject,
  onAuthChange,
  saveProject,
  signIn,
  signOut,
  signUp,
} from '../lib/projects.js';

const inputCls =
  'w-full rounded-xl border border-sky-300/35 bg-[#063b54] px-3 py-2.5 text-sm text-white ' +
  'focus:outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-400/40';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white ' +
  'bg-[#0284C7] hover:bg-[#0369A1] rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white ' +
  'bg-[#063b54] border border-sky-300/35 hover:border-sky-300 rounded-xl cursor-pointer disabled:opacity-50';

function suggestName(session) {
  if (session?.projectName) return session.projectName;
  if (session?.tracker?.projectTitle) return session.tracker.projectTitle;
  const text = (session?.sourceText || '').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 48) + (text.length > 48 ? '…' : '') : 'Untitled project';
}

export default function AccountModal({ open, onClose, session, brief, prd, quotes, onSaved, onOpenProject }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projects, setProjects] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [message, setMessage] = useState(null); // { kind: 'error' | 'success' | 'info', text }
  const firstFieldRef = useRef(null);

  // Track who is signed in.
  useEffect(() => {
    let active = true;
    getCurrentUser().then((u) => {
      if (active) {
        setUser(u);
        setChecking(false);
      }
    });
    const stop = onAuthChange((u) => setUser(u));
    return () => {
      active = false;
      stop();
    };
  }, []);

  // Refresh the project list and the suggested name each time the panel opens.
  useEffect(() => {
    if (!open) return;
    setMessage(null);
    setConfirmDeleteId(null);
    setProjectName(suggestName(session));
    window.setTimeout(() => firstFieldRef.current?.focus(), 30);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && user) refreshProjects();
  }, [open, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes the panel.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  async function refreshProjects() {
    try {
      setProjects(await listProjects());
    } catch (e) {
      setProjects([]);
      setMessage({ kind: 'error', text: e.message || 'Could not load your projects.' });
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
        setPassword('');
      } else {
        const { needsConfirmation } = await signUp(email.trim(), password);
        setPassword('');
        if (needsConfirmation) {
          setMode('signin');
          setMessage({ kind: 'info', text: 'Account created. Check your email to confirm it, then sign in.' });
        }
      }
    } catch (err) {
      setMessage({ kind: 'error', text: err.message || 'Could not sign in.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await saveProject({ session, brief, prd, quotes, name: projectName });
      onSaved(result);
      setMessage({ kind: 'success', text: `Saved "${result.projectName}" (save ${result.version}).` });
      refreshProjects();
    } catch (e) {
      setMessage({ kind: 'error', text: e.message || 'Could not save. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleOpen(id) {
    setBusy(true);
    setMessage(null);
    try {
      const loaded = await loadProject(id);
      onOpenProject(loaded);
      onClose();
    } catch (e) {
      setMessage({ kind: 'error', text: e.message || 'Could not open this project.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    setBusy(true);
    setMessage(null);
    try {
      await deleteProject(id);
      setConfirmDeleteId(null);
      if (session?.projectId === id) onSaved({ projectId: null, projectName: '', version: 0 });
      setMessage({ kind: 'success', text: 'Project and all its data deleted.' });
      refreshProjects();
    } catch (e) {
      setMessage({ kind: 'error', text: e.message || 'Could not delete this project.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    setProjects(null);
    setMessage({ kind: 'info', text: 'Signed out. Your current work stays on this device.' });
  }

  if (!open) return null;

  // One reviewer must not remove the shared sample for the next one.
  const sharedDemo = Boolean(user?.email) && user.email === import.meta.env.VITE_DEMO_EMAIL;
  const canSave = Boolean(session?.roleConfirmed && session?.sourceText && session.sourceText.trim());

  return (
    <div className="fixed inset-0 z-[80] flex items-start sm:items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label="Close projects panel"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px] cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#053349] border border-sky-300/35 shadow-2xl"
      >
        <header className="sticky top-0 flex items-center justify-between gap-3 px-5 py-4 bg-[#053349] border-b border-sky-300/35/70">
          <h2 id="account-title" className="font-display text-lg font-bold text-white">
            {user ? 'My Projects' : 'Sign in to save projects'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-sky-100/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-5">
          {message && (
            <div
              role={message.kind === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
                message.kind === 'error'
                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  : message.kind === 'success'
                  ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                  : 'bg-[#EFF6FF] border-sky-300/35 text-[#1E3A8A]'
              }`}
            >
              {message.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {!isSupabaseConfigured ? (
            <p className="text-sm text-sky-100/80 leading-relaxed">
              Saving is not available because this copy of BriefReady is not connected to Supabase. Your work is
              still kept on this device, and you can share it with the brief link.
            </p>
          ) : checking ? (
            <p className="text-sm text-sky-100/80">Checking your account…</p>
          ) : !user ? (
            <form onSubmit={handleAuth} className="space-y-4">
              <p className="text-sm text-sky-100/80 leading-relaxed">
                An account is only needed to save and reopen projects. Analysing, editing and copying work without one.
              </p>
              <div className="space-y-1.5">
                <label htmlFor="acct-email" className="block text-xs font-semibold text-white">
                  Email
                </label>
                <input
                  id="acct-email"
                  ref={firstFieldRef}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="acct-password" className="block text-xs font-semibold text-white">
                  Password (8 or more characters)
                </label>
                <input
                  id="acct-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busy} className={primaryBtn}>
                  {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'signin' ? 'signup' : 'signin');
                    setMessage(null);
                  }}
                  className="text-xs font-medium text-[#7DD3FC] hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100/80">
                <span>
                  Signed in as <strong className="text-white">{user.email || 'demo visitor (temporary)'}</strong>
                </span>
                <button type="button" onClick={handleSignOut} className={secondaryBtn}>
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>

              <div className="rounded-xl border border-sky-300/35 bg-[#063b54] p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  {session?.projectId ? 'Save a new version of this project' : 'Save current project'}
                </h3>
                {canSave ? (
                  <>
                    <label htmlFor="acct-project-name" className="block text-xs font-semibold text-white">
                      Project name
                    </label>
                    <input
                      id="acct-project-name"
                      ref={firstFieldRef}
                      value={projectName}
                      maxLength={120}
                      onChange={(e) => setProjectName(e.target.value)}
                      className={inputCls}
                    />
                    <button type="button" onClick={handleSave} disabled={busy} className={primaryBtn}>
                      <Save className="w-3.5 h-3.5" />
                      {busy ? 'Saving…' : 'Save project'}
                    </button>
                    <p className="text-[11px] text-sky-100/80 leading-relaxed">
                      Saves the original request, findings, questions, brief, PRD and approval status. Every save
                      is kept as a new version.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-sky-100/80">Analyse a request first, then save it here.</p>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white">Saved projects</h3>
                {projects === null ? (
                  <p className="text-xs text-sky-100/80">Loading…</p>
                ) : projects.length === 0 ? (
                  <p className="text-xs text-sky-100/80">No saved projects yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {projects.map((p) => (
                      <li
                        key={p.id}
                        className={`rounded-xl border bg-[#063b54] p-3 ${
                          session?.projectId === p.id ? 'border-[#5EEAD4]' : 'border-sky-300/35'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white break-words">{p.name}</p>
                            <p className="text-[11px] text-sky-100/80">
                              {p.inputPath === 'guided' ? 'Guided start' : 'Pasted request'} · save{' '}
                              {p.latestVersion} · {p.latestStatus.replace('_', ' ')} ·{' '}
                              {new Date(p.updatedAt).toLocaleString()}
                              {session?.projectId === p.id ? ' · open now' : ''}
                            </p>
                          </div>
                          {confirmDeleteId === p.id ? (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-rose-200">Delete everything?</span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDelete(p.id)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                              >
                                Yes, delete
                              </button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className={secondaryBtn}>
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleOpen(p.id)}
                                className={secondaryBtn}
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                Open
                              </button>
                              {!sharedDemo && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete project ${p.name}`}
                                className={secondaryBtn}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
