import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  PlusCircle,
  Quote,
  RefreshCw,
  Send,
  Shield,
  XCircle,
} from 'lucide-react';
import {
  callFunctionOrThrow as callFunction,
  listChangeRequests,
  saveChangeRequest,
} from '../lib/api.js';

function normalizeClassValue(rawClass) {
  const val = typeof rawClass === 'string' ? rawClass.trim().toLowerCase() : '';
  if (val === 'in_scope' || val === 'in-scope' || val === 'in scope') {
    return 'in_scope';
  }
  if (val === 'change' || val === 'changed') {
    return 'change';
  }
  return 'new_work';
}

function normalizeScopeResults(response, briefItems, fallbackMessage) {
  const rawList = Array.isArray(response)
    ? response
    : Array.isArray(response?.items)
    ? response.items
    : Array.isArray(response?.results)
    ? response.results
    : Array.isArray(response?.classifications)
    ? response.classifications
    : [];

  const propItems = Array.isArray(briefItems) ? briefItems : [];

  return rawList.map((entry, idx) => {
    const obj = entry && typeof entry === 'object' ? entry : {};
    const cls = normalizeClassValue(obj.class || obj.classification || obj.category);
    const briefItemId =
      obj.brief_item_id || obj.briefItemId || obj.brief_id || obj.matched_id || null;
    const rawLine =
      typeof (obj.brief_line ?? obj.matched_line ?? obj.brief_text) === 'string'
        ? (obj.brief_line ?? obj.matched_line ?? obj.brief_text).trim()
        : '';

    const matchedProp =
      propItems.find((b) => briefItemId && b?.id === briefItemId) ||
      (rawLine
        ? propItems.find(
            (b) =>
              typeof b?.text === 'string' &&
              b.text.trim().toLowerCase() === rawLine.toLowerCase()
          )
        : null);

    const briefLine = rawLine || (typeof matchedProp?.text === 'string' ? matchedProp.text.trim() : '');
    // Only the client's own words from the new message count as the quote.
    const quote = typeof obj.quote === 'string' ? obj.quote.trim() : '';

    const requestedWork =
      typeof (obj.requested_work ?? obj.request ?? obj.item ?? obj.text) === 'string' &&
      (obj.requested_work ?? obj.request ?? obj.item ?? obj.text).trim()
        ? (obj.requested_work ?? obj.request ?? obj.item ?? obj.text).trim()
        : fallbackMessage;

    return {
      id: obj.id || `scope-res-${idx + 1}`,
      class: cls,
      requested_work: requestedWork,
      brief_item_id: matchedProp?.id || briefItemId || null,
      brief_line: briefLine,
      quote,
      reason: typeof obj.reason === 'string' ? obj.reason.trim() : '',
      what_changes:
        typeof obj.what_changes === 'string' ? obj.what_changes.trim() : '',
      questions: typeof obj.question === 'string' ? obj.question.trim() : '',
    };
  });
}

function formatDateTime(iso) {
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

export default function ScopeGuard({
  briefId,
  approved = false,
  briefItems = [],
  version = 1,
}) {
  const [clientMessage, setClientMessage] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [hasChecked, setHasChecked] = useState(false);
  const [classifiedItems, setClassifiedItems] = useState([]);
  const [withoutAi, setWithoutAi] = useState(false);

  const [draftsById, setDraftsById] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [saveErrorsById, setSaveErrorsById] = useState({});
  const [sentSuccessById, setSentSuccessById] = useState({});

  const [savedRequests, setSavedRequests] = useState([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [loadSavedError, setLoadSavedError] = useState('');

  const loadExistingRequests = useCallback(async () => {
    if (!briefId || !approved) {
      setSavedRequests([]);
      return;
    }
    setIsLoadingSaved(true);
    setLoadSavedError('');
    try {
      const rows = await listChangeRequests(briefId);
      setSavedRequests(rows);
    } catch (err) {
      setLoadSavedError(
        err instanceof Error
          ? err.message
          : 'Could not load saved change requests.'
      );
    } finally {
      setIsLoadingSaved(false);
    }
  }, [briefId, approved]);

  useEffect(() => {
    loadExistingRequests();
  }, [loadExistingRequests]);

  useEffect(() => {
    setHasChecked(false);
    setClassifiedItems([]);
    setDraftsById({});
    setSaveErrorsById({});
    setSentSuccessById({});
    setCheckError('');
  }, [briefId]);

  const payloadBriefItems = useMemo(() => {
    if (!Array.isArray(briefItems)) return [];
    return briefItems
      .map((item, idx) => ({
        id:
          typeof item?.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `b${idx + 1}`,
        text: typeof item?.text === 'string' ? item.text.trim() : '',
      }))
      .filter((item) => item.text.length > 0);
  }, [briefItems]);

  async function handleCheckScope(e) {
    e.preventDefault();
    if (!approved || isChecking) return;

    const trimmed = clientMessage.trim();
    if (!trimmed) {
      setCheckError("Please enter the client's new message before checking scope.");
      return;
    }

    setIsChecking(true);
    setCheckError('');
    setSaveErrorsById({});
    setSentSuccessById({});

    try {
      const response = await callFunction('scope-check', {
        briefItems: payloadBriefItems,
        message: trimmed,
      });

      const normalized = normalizeScopeResults(response, briefItems, trimmed);
      setClassifiedItems(normalized);
      setWithoutAi(response.ai_status === 'rules');
      setHasChecked(true);

      const initialDrafts = {};
      normalized.forEach((item) => {
        if (item.class === 'change' || item.class === 'new_work') {
          initialDrafts[item.id] = {
            what_changes: item.what_changes || item.requested_work || '',
            questions: item.questions || '',
            timeline: 'To be confirmed',
            cost: 'To be confirmed',
          };
        }
      });
      setDraftsById(initialDrafts);
    } catch (err) {
      setCheckError(
        err instanceof Error
          ? err.message
          : 'Could not check scope right now. Please try again.'
      );
    } finally {
      setIsChecking(false);
    }
  }

  function updateDraftField(itemId, field, value) {
    setDraftsById((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {
          what_changes: '',
          questions: '',
          timeline: 'To be confirmed',
          cost: 'To be confirmed',
        }),
        [field]: value,
      },
    }));
    if (saveErrorsById[itemId]) {
      setSaveErrorsById((prev) => ({ ...prev, [itemId]: '' }));
    }
  }

  async function handleSendToClient(item) {
    if (!approved || savingId === item.id || sentSuccessById[item.id]) return;

    if (!briefId) {
      setSaveErrorsById((prev) => ({
        ...prev,
        [item.id]: 'Save the project first before sending a change request.',
      }));
      return;
    }

    const draft = draftsById[item.id] || {
      what_changes: '',
      questions: '',
      timeline: 'To be confirmed',
      cost: 'To be confirmed',
    };

    if (!draft.what_changes.trim()) {
      setSaveErrorsById((prev) => ({
        ...prev,
        [item.id]: 'Please enter what changes before sending to the client.',
      }));
      return;
    }

    setSavingId(item.id);
    setSaveErrorsById((prev) => ({ ...prev, [item.id]: '' }));

    try {
      await saveChangeRequest({
        brief_id: briefId,
        client_message: clientMessage.trim(),
        requested_work: item.requested_work,
        quote: item.quote || '',
        class: item.class,
        brief_line: item.brief_line || '',
        what_changes: draft.what_changes.trim(),
        questions: draft.questions.trim(),
        timeline: draft.timeline.trim() || 'To be confirmed',
        cost: draft.cost.trim() || 'To be confirmed',
      });

      setSentSuccessById((prev) => ({
        ...prev,
        [item.id]: 'Sent. The client sees it on their private link for this version.',
      }));
      await loadExistingRequests();
    } catch (err) {
      setSaveErrorsById((prev) => ({
        ...prev,
        [item.id]:
          err instanceof Error
            ? err.message
            : 'Could not save change request. Please try again.',
      }));
    } finally {
      setSavingId(null);
    }
  }

  const inScopeItems = useMemo(
    () => classifiedItems.filter((item) => item.class === 'in_scope'),
    [classifiedItems]
  );
  const changeItems = useMemo(
    () => classifiedItems.filter((item) => item.class === 'change'),
    [classifiedItems]
  );
  const newWorkItems = useMemo(
    () => classifiedItems.filter((item) => item.class === 'new_work'),
    [classifiedItems]
  );

  if (!approved) {
    return (
      <section
        aria-label="Scope Guard"
        className="pt-5 border-t border-sky-300/25 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4.5 h-4.5 text-sky-300 shrink-0" />
          <h3 className="font-display text-lg font-bold text-white">
            Scope Guard
          </h3>
        </div>
        <div className="p-4 rounded-xl glossy-surface border border-sky-300/30 text-xs sm:text-sm text-sky-100/85">
          Available after the client approves a version
        </div>
      </section>
    );
  }

  const groups = [
    {
      key: 'in_scope',
      heading: 'Already in scope',
      label: 'In scope',
      items: inScopeItems,
      icon: CheckCircle2,
      accentText: 'text-[#5EEAD4]',
      cardBorder: 'border-teal-400/40',
      cardBg: 'bg-teal-950/30',
      needsForm: false,
    },
    {
      key: 'change',
      heading: 'Change to an agreed item',
      label: 'Change',
      items: changeItems,
      icon: ArrowRightLeft,
      accentText: 'text-[#FCD34D]',
      cardBorder: 'border-amber-400/45',
      cardBg: 'bg-amber-950/30',
      needsForm: true,
    },
    {
      key: 'new_work',
      heading: 'New work',
      label: 'New work',
      items: newWorkItems,
      icon: PlusCircle,
      accentText: 'text-[#7DD3FC]',
      cardBorder: 'border-sky-400/45',
      cardBg: 'bg-sky-950/35',
      needsForm: true,
    },
  ];

  return (
    <section
      aria-label="Scope Guard"
      className="pt-5 border-t border-sky-300/25 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-4.5 h-4.5 text-sky-300 shrink-0" />
            <h3 className="font-display text-lg font-bold text-white">
              Scope Guard
            </h3>
          </div>
          <p className="text-xs text-sky-100/75 mt-0.5">
            Paste a new client message to compare it against approved brief v
            {version || 1} and prepare clear change requests.
          </p>
        </div>
        <span className="text-xs font-mono-tabular text-[#5EEAD4] font-semibold">
          v{version || 1} approved
        </span>
      </div>

      {/* PART 2: CLIENT MESSAGE INPUT */}
      <form onSubmit={handleCheckScope} className="space-y-3">
        <div className="space-y-1.5">
          <label
            htmlFor="scope-guard-client-message"
            className="block text-xs font-bold text-white"
          >
            Client&apos;s new message
          </label>
          <textarea
            id="scope-guard-client-message"
            rows={3}
            disabled={isChecking}
            value={clientMessage}
            onChange={(e) => {
              setClientMessage(e.target.value);
              if (checkError) setCheckError('');
            }}
            placeholder='e.g. "Please add online payment"'
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#053349]/80 border border-sky-300/35 text-white placeholder:text-sky-200/45 resize-y focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/35 disabled:opacity-60"
          />
        </div>

        {checkError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-xs text-rose-100 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
            <span>{checkError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-sky-200/75 font-mono-tabular">
            Checking against {payloadBriefItems.length} agreed brief item
            {payloadBriefItems.length === 1 ? '' : 's'}
          </span>
          <button
            type="submit"
            disabled={isChecking}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl glossy-btn active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isChecking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-200" />
            ) : (
              <Shield className="w-3.5 h-3.5 text-[#7DD3FC]" />
            )}
            <span>{isChecking ? 'Checking scope…' : 'Check scope'}</span>
          </button>
        </div>
      </form>

      {/* PART 3 & PART 4: CLASSIFIED RESULTS + CHANGE REQUEST FORMS */}
      {hasChecked && (
        <div className="space-y-5">
          {withoutAi && (
            <p
              role="status"
              className="p-3 rounded-xl bg-amber-950/40 border border-amber-400/45 text-xs text-amber-100"
            >
              The AI is not available right now, so this is a simple word match with the brief. Please check each item yourself.
            </p>
          )}
          {groups.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.key} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 shrink-0 ${group.accentText}`} />
                    <h4 className="font-display text-sm sm:text-base font-bold text-white">
                      {group.heading}
                    </h4>
                  </div>
                  <span className="text-xs font-mono-tabular text-sky-200/75">
                    {group.items.length} item{group.items.length === 1 ? '' : 's'}
                  </span>
                </div>

                {group.items.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#063b54]/55 border border-dashed border-sky-300/25 text-xs text-sky-200/70">
                    No items in this category.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {group.items.map((item) => {
                      const draft = draftsById[item.id] || {
                        what_changes: item.what_changes || item.requested_work || '',
                        questions: item.questions || '',
                        timeline: 'To be confirmed',
                        cost: 'To be confirmed',
                      };
                      const isSaving = savingId === item.id;
                      const saveError = saveErrorsById[item.id] || '';
                      const sentSuccess = sentSuccessById[item.id] || '';

                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 sm:p-4 rounded-xl border ${group.cardBg} ${group.cardBorder} space-y-3`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-xs">
                                <span className={`font-bold ${group.accentText}`}>
                                  {group.label}
                                </span>
                                {group.needsForm && (
                                  <>
                                    <span aria-hidden="true" className="text-sky-300/50">
                                      ·
                                    </span>
                                    <span className="text-sky-200/80">
                                      Requires client approval
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-white leading-snug">
                                {item.requested_work}
                              </p>
                              {item.reason && (
                                <p className="text-xs text-sky-100/80 leading-relaxed">
                                  {item.reason}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Matching Brief Line + Client Original Quote */}
                          {item.brief_line && (
                            <div className="p-3 rounded-lg bg-[#053349]/70 border border-sky-300/25 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                              <div className="space-y-0.5">
                                <div className="font-semibold text-sky-200/85">
                                  Matching agreed brief line
                                </div>
                                <p className="text-white leading-relaxed">
                                  {item.brief_line}
                                </p>
                              </div>
                              <div className="space-y-0.5">
                                <div className="font-semibold text-sky-200/85 inline-flex items-center gap-1">
                                  <Quote className="w-3 h-3 text-[#7DD3FC]" />
                                  <span>Client&apos;s original quote</span>
                                </div>
                                <p className="text-sky-100/90 italic leading-relaxed">
                                  {item.quote
                                    ? `"${item.quote}"`
                                    : 'No direct quote recorded'}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Change Request Form for change / new_work */}
                          {group.needsForm && (
                            <div className="pt-2 border-t border-sky-300/20 space-y-3">
                              <div className="text-xs font-bold text-white">
                                Prepare Change Request
                              </div>

                              <div className="space-y-2.5">
                                <div className="space-y-1">
                                  <label
                                    htmlFor={`cr-what-${item.id}`}
                                    className="block text-xs font-semibold text-sky-200"
                                  >
                                    What changes
                                  </label>
                                  <textarea
                                    id={`cr-what-${item.id}`}
                                    rows={2}
                                    disabled={isSaving || Boolean(sentSuccess)}
                                    value={draft.what_changes}
                                    onChange={(e) =>
                                      updateDraftField(
                                        item.id,
                                        'what_changes',
                                        e.target.value
                                      )
                                    }
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[#053349]/85 border border-sky-300/35 text-white placeholder:text-sky-200/45 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label
                                    htmlFor={`cr-questions-${item.id}`}
                                    className="block text-xs font-semibold text-sky-200"
                                  >
                                    Questions
                                  </label>
                                  <textarea
                                    id={`cr-questions-${item.id}`}
                                    rows={2}
                                    disabled={isSaving || Boolean(sentSuccess)}
                                    value={draft.questions}
                                    onChange={(e) =>
                                      updateDraftField(
                                        item.id,
                                        'questions',
                                        e.target.value
                                      )
                                    }
                                    placeholder="Any clarifying questions for the client…"
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[#053349]/85 border border-sky-300/35 text-white placeholder:text-sky-200/45 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                                  />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`cr-timeline-${item.id}`}
                                      className="block text-xs font-semibold text-sky-200"
                                    >
                                      Timeline
                                    </label>
                                    <input
                                      id={`cr-timeline-${item.id}`}
                                      type="text"
                                      disabled={isSaving || Boolean(sentSuccess)}
                                      value={draft.timeline}
                                      onChange={(e) =>
                                        updateDraftField(
                                          item.id,
                                          'timeline',
                                          e.target.value
                                        )
                                      }
                                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[#053349]/85 border border-sky-300/35 text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`cr-cost-${item.id}`}
                                      className="block text-xs font-semibold text-sky-200"
                                    >
                                      Cost
                                    </label>
                                    <input
                                      id={`cr-cost-${item.id}`}
                                      type="text"
                                      disabled={isSaving || Boolean(sentSuccess)}
                                      value={draft.cost}
                                      onChange={(e) =>
                                        updateDraftField(
                                          item.id,
                                          'cost',
                                          e.target.value
                                        )
                                      }
                                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[#053349]/85 border border-sky-300/35 text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                                    />
                                  </div>
                                </div>
                              </div>

                              {saveError && (
                                <div
                                  role="alert"
                                  className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-400/50 text-xs text-rose-100 flex items-center gap-2"
                                >
                                  <AlertCircle className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" />
                                  <span>{saveError}</span>
                                </div>
                              )}

                              {sentSuccess ? (
                                <div
                                  role="status"
                                  className="p-2.5 rounded-lg bg-teal-950/60 border border-teal-400/45 text-xs text-[#5EEAD4] font-semibold flex items-center gap-2"
                                >
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                  <span>{sentSuccess}</span>
                                </div>
                              ) : (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleSendToClient(item)}
                                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl glossy-btn cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {isSaving ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-200" />
                                    ) : (
                                      <Send className="w-3.5 h-3.5 text-[#7DD3FC]" />
                                    )}
                                    <span>
                                      {isSaving ? 'Sending…' : 'Send to client'}
                                    </span>
                                  </button>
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
            );
          })}
        </div>
      )}

      {/* SAVED CHANGE REQUESTS LIST */}
      <div className="space-y-2.5 pt-2 border-t border-sky-300/20">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-sky-200/85">
            Change requests ({savedRequests.length})
          </span>
          <button
            type="button"
            onClick={loadExistingRequests}
            disabled={isLoadingSaved}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-200/80 hover:text-white cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3 h-3 ${isLoadingSaved ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {loadSavedError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-xs text-rose-100 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
            <span>{loadSavedError}</span>
          </div>
        )}

        {isLoadingSaved && savedRequests.length === 0 ? (
          <div className="p-3.5 rounded-xl glossy-surface border border-sky-300/25 flex items-center gap-2 text-xs text-sky-100/80">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
            <span>Loading change requests…</span>
          </div>
        ) : savedRequests.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-[#063b54]/60 border border-dashed border-sky-300/30 text-xs text-sky-100/75">
            No change requests sent yet. Check a client message above to create one.
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedRequests.map((cr) => {
              const statusLabel =
                cr.status === 'approved'
                  ? 'Approved'
                  : cr.status === 'rejected'
                  ? 'Rejected'
                  : 'Sent to client';
              const StatusIcon =
                cr.status === 'approved'
                  ? CheckCircle2
                  : cr.status === 'rejected'
                  ? XCircle
                  : Send;
              const statusColor =
                cr.status === 'approved'
                  ? 'text-[#5EEAD4]'
                  : cr.status === 'rejected'
                  ? 'text-[#FCA5A5]'
                  : 'text-[#FCD34D]';

              return (
                <div
                  key={cr.id}
                  className="p-3.5 rounded-xl glossy-surface border border-sky-300/30 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span>{statusLabel}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-sky-200/75">
                      {cr.class === 'change' ? 'Change' : 'New work'} ·{' '}
                      {formatDateTime(cr.created_at)}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-white">
                    {cr.what_changes}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-sky-100/85">
                    <div>
                      <span className="text-sky-200/70">Timeline: </span>
                      <span className="font-medium text-white">
                        {cr.timeline || 'To be confirmed'}
                      </span>
                    </div>
                    <div>
                      <span className="text-sky-200/70">Cost: </span>
                      <span className="font-medium text-white font-mono-tabular">
                        {cr.cost || 'To be confirmed'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
