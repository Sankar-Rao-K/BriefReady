import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { callFunctionOrThrow as callFunction, listShareLinks, revokeShareLink } from '../lib/api.js';

function formatLinkTimestamp(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function buildPortalUrl(token) {
  if (!token || typeof window === 'undefined') return '';
  return `${window.location.origin}/#portal=${token}`;
}

export default function ShareLinkPanel({ briefId, version = 1, hasNewChanges = false, onSave, isSaving = false }) {
  const [links, setLinks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [latestUrl, setLatestUrl] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadLinks = useCallback(async () => {
    if (!briefId) {
      setLinks([]);
      return;
    }
    setIsLoading(true);
    setErrorMessage('');
    try {
      const rows = await listShareLinks(briefId);
      setLinks(rows);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not load share links for this brief.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [briefId]);

  useEffect(() => {
    setLatestUrl('');
    setConfirmingId(null);
    setErrorMessage('');
    loadLinks();
  }, [loadLinks]);

  async function handleCreateLink() {
    if (!briefId || isCreating) return;
    setIsCreating(true);
    setErrorMessage('');
    try {
      const result = await callFunction('portal', {
        action: 'create',
        brief_id: briefId,
      });

      const returnedToken = result?.token;
      if (!returnedToken) {
        throw new Error('Server did not return a portal link token.');
      }

      const fullUrl = buildPortalUrl(returnedToken);
      setLatestUrl(fullUrl);
      setConfirmingId(null);
      await loadLinks();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not create a client portal link right now.'
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCopyUrl(url, key) {
    if (!url) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      setErrorMessage('Could not copy automatically. Please select and copy the URL.');
    }
  }

  async function handleConfirmRevoke(link) {
    if (!link?.id || link.revoked_at || revokingId === link.id) return;
    setRevokingId(link.id);
    setErrorMessage('');
    try {
      await revokeShareLink(link.id, briefId);
      setConfirmingId(null);
      if (latestUrl && link.token && latestUrl.includes(link.token)) {
        setLatestUrl('');
      }
      await loadLinks();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not turn off this link.'
      );
    } finally {
      setRevokingId(null);
    }
  }

  if (!briefId) {
    return (
      <section
        aria-label="Client portal share links"
        className="pt-5 border-t border-sky-300/25 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Link2 className="w-4.5 h-4.5 text-sky-300" />
          <h3 className="font-display text-lg font-bold text-white">
            Client Portal Link
          </h3>
        </div>
        <div className="p-4 rounded-xl glossy-surface border border-sky-300/30 text-xs sm:text-sm text-sky-100/85">
          <p>Save the project first to create a client link.</p>
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving}
              className="mt-3 min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl glossy-btn cursor-pointer disabled:opacity-60"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Saving…' : 'Save project'}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Client portal share links"
      className="pt-5 border-t border-sky-300/25 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link2 className="w-4.5 h-4.5 text-sky-300 shrink-0" />
            <h3 className="font-display text-lg font-bold text-white">
              Client Portal Link
            </h3>
          </div>
          <p className="text-xs text-sky-100/75 mt-0.5">
            The client reads version {version || 1}, answers the open questions and approves, without an account.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateLink}
          disabled={isCreating}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
            isCreating
              ? 'bg-[#063b54]/60 text-sky-200/60 border border-sky-300/25 cursor-not-allowed'
              : 'glossy-btn active:scale-[0.98] cursor-pointer'
          }`}
        >
          {isCreating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-200" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>{isCreating ? 'Creating link…' : 'Create link'}</span>
        </button>
      </div>

      {hasNewChanges && onSave && (
        <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-400/45 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
          <span>You changed the brief after saving. The client link still shows version {version || 1}.</span>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="min-h-[44px] px-3.5 py-2 font-semibold rounded-xl crystal-btn cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save a new version'}
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-xs text-rose-100 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Newly Created Client URL */}
      {latestUrl && (
        <div className="p-3.5 rounded-xl glossy-surface border border-[#5EEAD4]/45 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#5EEAD4]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Client link ready</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-sky-200/80">
              v{version || 1}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#053349]/85 border border-sky-300/30 text-xs font-mono-tabular text-sky-100 break-all select-all">
              {latestUrl}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyUrl(latestUrl, 'latest')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                  copiedId === 'latest'
                    ? 'crystal-btn btn-cosmic-active'
                    : 'crystal-btn'
                }`}
              >
                {copiedId === 'latest' ? (
                  <Check className="w-3.5 h-3.5 text-[#5EEAD4]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'latest' ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={latestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl glossy-btn whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span>Open</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Existing Share Links List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-sky-200/85">
            Existing links ({links.length})
          </span>
          <button
            type="button"
            onClick={loadLinks}
            disabled={isLoading}
            className="min-h-[36px] px-2 inline-flex items-center gap-1 text-[11px] font-medium text-sky-200/80 hover:text-white rounded-lg cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <RefreshCw
              className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {isLoading && links.length === 0 ? (
          <div className="p-4 rounded-xl glossy-surface border border-sky-300/25 flex items-center gap-2 text-xs text-sky-100/80">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
            <span>Loading share links…</span>
          </div>
        ) : links.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#063b54]/60 border border-dashed border-sky-300/30 text-xs text-sky-100/75">
            No share links created yet for this brief. Click &ldquo;Create
            link&rdquo; above to generate one.
          </div>
        ) : (
          <div className="space-y-2.5">
            {links.map((link) => {
              const isRevoked = Boolean(link.revoked_at);
              const fullUrl = buildPortalUrl(link.token);
              const isConfirming = confirmingId === link.id;
              const isRevoking = revokingId === link.id;

              return (
                <div
                  key={link.id}
                  className={`p-3.5 rounded-xl border space-y-2.5 transition-opacity ${
                    isRevoked
                      ? 'bg-[#053349]/45 border-rose-400/30 opacity-80'
                      : 'glossy-surface border-sky-300/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        isRevoked ? 'text-[#FCA5A5]' : 'text-[#5EEAD4]'
                      }`}
                    >
                      {isRevoked ? (
                        <Ban className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{isRevoked ? 'Revoked' : 'Active'}</span>
                    </span>

                    <span className="font-mono-tabular text-[11px] text-sky-200/75">
                      Created{' '}
                      {formatLinkTimestamp(link.created_at)}
                    </span>
                  </div>

                  <p
                    className={`text-xs font-mono-tabular break-all ${
                      isRevoked
                        ? 'text-sky-200/50 line-through'
                        : 'text-sky-100/90'
                    }`}
                  >
                    {fullUrl}
                  </p>

                  {isRevoked ? (
                    <p className="text-[11px] text-rose-200/80">
                      Turned off on {formatLinkTimestamp(link.revoked_at)}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(fullUrl, link.id)}
                          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                            copiedId === link.id
                              ? 'crystal-btn btn-cosmic-active'
                              : 'crystal-btn'
                          }`}
                        >
                          {copiedId === link.id ? (
                            <Check className="w-3.5 h-3.5 text-[#5EEAD4]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === link.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl crystal-btn whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#7DD3FC]" />
                          <span>Open</span>
                        </a>

                        {!isConfirming && (
                          <button
                            type="button"
                            disabled={isRevoking}
                            onClick={() => setConfirmingId(link.id)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl crystal-btn border-rose-400/45 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                          >
                            <Ban className="w-3.5 h-3.5 text-[#FCA5A5]" />
                            <span>Turn off link</span>
                          </button>
                        )}
                      </div>

                      {isConfirming && (
                        <div className="p-3 rounded-xl bg-rose-950/45 border border-rose-400/45 space-y-2">
                          <p className="text-xs text-rose-100 leading-relaxed">
                            Turn off this client link? Once turned off, the
                            client can no longer use it.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isRevoking}
                              onClick={() => handleConfirmRevoke(link)}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-rose-600/85 hover:bg-rose-600 text-white border border-rose-300/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                            >
                              {isRevoking && (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              )}
                              <span>
                                {isRevoking ? 'Turning off…' : 'Confirm turn off'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={isRevoking}
                              onClick={() => setConfirmingId(null)}
                              className="min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold rounded-xl crystal-btn whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                            >
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
