import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Ban,
  Check,
  CheckCircle2,
  Edit3,
  History,
  HelpCircle,
  Loader2,
  MessageSquare,
  MinusCircle,
  PlusCircle,
  Quote,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import AmbientStarfield from './AmbientStarfield.jsx';
import { callFunctionOrThrow as callFunction } from '../lib/api.js';

const BRIEFREADY_LOGO_SRC = '/assets/brand/logo.jpeg';

function normalizeBriefFields(fields) {
  if (Array.isArray(fields)) {
    return fields.map((item, idx) => ({
      label: item?.label || item?.name || `Item ${idx + 1}`,
      value: typeof item?.value === 'string' ? item.value : item?.value ?? '',
    }));
  }
  if (fields && typeof fields === 'object') {
    return Object.entries(fields).map(([label, value]) => ({
      label,
      value: typeof value === 'string' ? value : value ?? '',
    }));
  }
  return [];
}

function normalizeBriefQuotes(quotes) {
  if (Array.isArray(quotes)) {
    return quotes
      .map((item) => {
        if (typeof item === 'string') {
          return { label: '', quotes: [item] };
        }
        if (item && typeof item === 'object') {
          const textList = Array.isArray(item.quotes)
            ? item.quotes
            : item.quote || item.text
            ? [item.quote || item.text]
            : [];
          return {
            label: item.label || item.field || '',
            quotes: textList.filter((q) => typeof q === 'string' && q.trim()),
          };
        }
        return null;
      })
      .filter((entry) => entry && entry.quotes.length > 0);
  }
  if (quotes && typeof quotes === 'object') {
    return Object.entries(quotes)
      .map(([label, list]) => {
        const normalized = Array.isArray(list)
          ? list.filter((q) => typeof q === 'string' && q.trim())
          : typeof list === 'string' && list.trim()
          ? [list.trim()]
          : [];
        return { label, quotes: normalized };
      })
      .filter((entry) => entry.quotes.length > 0);
  }
  return [];
}

function normalizeQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  return questions
    .map((item, idx) => {
      if (typeof item === 'string') {
        return {
          id: `q-${idx}`,
          question: item,
          placeholder: 'Type your answer here…',
        };
      }
      if (item && typeof item === 'object') {
        const text = item.question || item.text || '';
        if (!text.trim()) return null;
        return {
          id: item.id || `q-${idx}`,
          question: text,
          placeholder: item.placeholder || 'Type your answer here…',
        };
      }
      return null;
    })
    .filter(Boolean);
}

function normalizeDiffEntry(item) {
  if (typeof item === 'string') {
    const text = item.trim();
    return text ? { field: '', value: text } : null;
  }
  if (item && typeof item === 'object') {
    const field =
      typeof (item.field ?? item.label ?? item.name) === 'string'
        ? (item.field ?? item.label ?? item.name).trim()
        : '';
    const rawVal = item.value ?? item.to ?? item.from ?? item.text ?? item.item ?? '';
    const value = typeof rawVal === 'string' ? rawVal.trim() : String(rawVal || '').trim();
    if (!field && !value) return null;
    return { field, value };
  }
  return null;
}

function normalizeChangedEntry(item) {
  if (typeof item === 'string') {
    const text = item.trim();
    return text ? { field: '', from: '', to: text } : null;
  }
  if (item && typeof item === 'object') {
    const field =
      typeof (item.field ?? item.label ?? item.name) === 'string'
        ? (item.field ?? item.label ?? item.name).trim()
        : '';
    const rawFrom = item.from ?? item.previous ?? item.old ?? '';
    const rawTo = item.to ?? item.next ?? item.new ?? item.value ?? '';
    const from = rawFrom === null || rawFrom === undefined ? '' : String(rawFrom).trim();
    const to = rawTo === null || rawTo === undefined ? '' : String(rawTo).trim();
    if (!field && !from && !to) return null;
    return { field, from, to };
  }
  return null;
}

function normalizeChanges(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return { added: [], removed: [], changed: [] };
  }
  const added = Array.isArray(changes.added)
    ? changes.added.map(normalizeDiffEntry).filter(Boolean)
    : [];
  const removed = Array.isArray(changes.removed)
    ? changes.removed.map(normalizeDiffEntry).filter(Boolean)
    : [];
  const changed = Array.isArray(changes.changed)
    ? changes.changed.map(normalizeChangedEntry).filter(Boolean)
    : [];
  return { added, removed, changed };
}

function normalizeRevisionNotes(changeRequests) {
  if (!Array.isArray(changeRequests)) return [];
  return changeRequests
    .map((item, idx) => {
      if (typeof item === 'string' && item.trim()) {
        return { id: `cr-${idx}`, comment: item.trim(), created_at: '' };
      }
      if (item && typeof item === 'object') {
        const hasStructuredStatus =
          item.status === 'sent' ||
          item.status === 'approved' ||
          item.status === 'rejected';
        if (hasStructuredStatus || typeof item.what_changes === 'string') {
          return null;
        }
        const comment = item.comment || item.note || item.text || '';
        if (!comment.trim()) return null;
        return {
          id: item.id || `cr-${idx}`,
          comment: comment.trim(),
          created_at: item.created_at || '',
        };
      }
      return null;
    })
    .filter(Boolean);
}

function normalizeScopeChangeRequests(changeRequests) {
  if (!Array.isArray(changeRequests)) return [];
  return changeRequests
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const status = typeof item.status === 'string' ? item.status.trim().toLowerCase() : '';
      const hasStructuredFields =
        status === 'sent' ||
        status === 'approved' ||
        status === 'rejected' ||
        typeof item.what_changes === 'string';
      if (!hasStructuredFields) return null;

      return {
        id: item.id || `scope-cr-${idx}`,
        requested_work:
          typeof item.requested_work === 'string' && item.requested_work.trim()
            ? item.requested_work.trim()
            : typeof item.brief_line === 'string' && item.brief_line.trim()
            ? item.brief_line.trim()
            : typeof item.what_changes === 'string'
            ? item.what_changes.trim()
            : 'Requested change',
        quote: typeof item.quote === 'string' ? item.quote.trim() : '',
        class: item.class === 'change' ? 'change' : 'new_work',
        brief_line: typeof item.brief_line === 'string' ? item.brief_line.trim() : '',
        what_changes:
          typeof item.what_changes === 'string' ? item.what_changes.trim() : '',
        questions: typeof item.questions === 'string' ? item.questions.trim() : '',
        timeline:
          typeof item.timeline === 'string' && item.timeline.trim()
            ? item.timeline.trim()
            : 'To be confirmed',
        cost:
          typeof item.cost === 'string' && item.cost.trim()
            ? item.cost.trim()
            : 'To be confirmed',
        status: status || 'sent',
        created_at: item.created_at || '',
      };
    })
    .filter(Boolean);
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

function classifyPortalError(err) {
  const code = (err?.code || '').toUpperCase();
  const msg = (err?.message || '').toUpperCase();
  if (code === 'LINK_REVOKED' || msg.includes('LINK_REVOKED')) {
    return 'LINK_REVOKED';
  }
  if (code === 'LINK_NOT_FOUND' || msg.includes('LINK_NOT_FOUND')) {
    return 'LINK_NOT_FOUND';
  }
  return 'GENERIC';
}

export default function ClientPortal({ token = '' }) {
  const [portalData, setPortalData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadErrorKind, setLoadErrorKind] = useState(null); // null | 'LINK_REVOKED' | 'LINK_NOT_FOUND' | 'GENERIC'

  const [answersState, setAnswersState] = useState({});
  const [decisionMode, setDecisionMode] = useState('idle'); // 'idle' | 'request_changes'
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [justSubmitted, setJustSubmitted] = useState(false);

  const [submittingChangeId, setSubmittingChangeId] = useState(null);
  const [changeDecisionErrors, setChangeDecisionErrors] = useState({});
  const [decidedChangeIds, setDecidedChangeIds] = useState([]);
  const changeNoteRef = useRef(null);

  const loadPortalBrief = useCallback(async () => {
    const cleanToken = (token || '').trim();
    if (!cleanToken) {
      setPortalData(null);
      setLoadErrorKind('LINK_NOT_FOUND');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadErrorKind(null);
    setSubmitError('');

    try {
      const response = await callFunction('portal', {
        action: 'view',
        token: cleanToken,
      });

      setPortalData(response);

      const normalizedQs = normalizeQuestions(response?.questions);
      const savedAnswers = Array.isArray(response?.answers)
        ? response.answers
        : [];
      const initialAnswers = {};
      normalizedQs.forEach((q) => {
        const matched = savedAnswers.find((a) => a?.question === q.question);
        initialAnswers[q.id] = {
          text: matched && !matched.not_sure ? matched.answer || '' : '',
          not_sure: Boolean(matched?.not_sure),
        };
      });
      setAnswersState(initialAnswers);
    } catch (err) {
      setPortalData(null);
      setLoadErrorKind(classifyPortalError(err));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    setJustSubmitted(false);
    setDecisionMode('idle');
    setComment('');
    setCommentError('');
    setSubmittingChangeId(null);
    setChangeDecisionErrors({});
    setDecidedChangeIds([]);
    loadPortalBrief();
  }, [loadPortalBrief]);

  const briefFields = useMemo(
    () => normalizeBriefFields(portalData?.brief?.fields),
    [portalData]
  );

  const briefQuotes = useMemo(
    () => normalizeBriefQuotes(portalData?.brief?.quotes),
    [portalData]
  );

  const openQuestions = useMemo(
    () => normalizeQuestions(portalData?.questions),
    [portalData]
  );

  const parsedChanges = useMemo(
    () => normalizeChanges(portalData?.changes),
    [portalData]
  );

  const isFirstVersion = Number(portalData?.version ?? 1) <= 1;
  const hasChangeSummary =
    !isFirstVersion &&
    (parsedChanges.added.length > 0 ||
      parsedChanges.removed.length > 0 ||
      parsedChanges.changed.length > 0);

  const changeRequests = useMemo(
    () => normalizeRevisionNotes(portalData?.change_requests),
    [portalData]
  );

  const scopeChangeRequests = useMemo(() => {
    const all = normalizeScopeChangeRequests(portalData?.change_requests);
    return all.filter(
      (cr) => cr.status === 'sent' || decidedChangeIds.includes(cr.id)
    );
  }, [portalData, decidedChangeIds]);

  const existingDecision = useMemo(() => {
    const raw = portalData?.decision;
    if (!raw) return null;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (typeof raw === 'object' && typeof raw.decision === 'string') {
      return raw.decision;
    }
    if (typeof raw === 'object' && typeof raw.status === 'string') {
      return raw.status;
    }
    return null;
  }, [portalData]);

  const hasExistingDecision = Boolean(existingDecision);

  function handleAnswerTextChange(questionId, value) {
    if (hasExistingDecision || isSubmitting) return;
    setAnswersState((prev) => ({
      ...prev,
      [questionId]: {
        text: value,
        not_sure: false,
      },
    }));
  }

  function handleToggleNotSure(questionId) {
    if (hasExistingDecision || isSubmitting) return;
    setAnswersState((prev) => {
      const current = prev[questionId] || { text: '', not_sure: false };
      return {
        ...prev,
        [questionId]: {
          ...current,
          not_sure: !current.not_sure,
        },
      };
    });
  }

  function collectFormattedAnswers() {
    return openQuestions.map((q) => {
      const entry = answersState[q.id] || { text: '', not_sure: false };
      return {
        question: q.question,
        answer: entry.not_sure ? '' : entry.text.trim(),
        not_sure: Boolean(entry.not_sure),
      };
    });
  }

  async function submitDecision(decisionValue, noteValue = '') {
    if (isSubmitting || hasExistingDecision) return;

    const cleanToken = (token || '').trim();
    const collectedAnswers = collectFormattedAnswers();
    const cleanComment = noteValue.trim();

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const response = await callFunction('portal', {
        action: 'respond',
        token: cleanToken,
        answers: collectedAnswers,
        decision: decisionValue,
        comment: cleanComment,
      });

      const nextChangeRequests = Array.isArray(response?.change_requests)
        ? response.change_requests
        : decisionValue === 'changes_requested' && cleanComment
        ? [
            ...(Array.isArray(portalData?.change_requests)
              ? portalData.change_requests
              : []),
            { comment: cleanComment, created_at: new Date().toISOString() },
          ]
        : portalData?.change_requests || [];

      setPortalData((prev) =>
        prev
          ? {
              ...prev,
              decision: response?.decision || decisionValue,
              change_requests: nextChangeRequests,
              answers: collectedAnswers,
            }
          : prev
      );
      setDecisionMode('idle');
      setJustSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const kind = classifyPortalError(err);
      if (kind === 'LINK_REVOKED' || kind === 'LINK_NOT_FOUND') {
        setPortalData(null);
        setLoadErrorKind(kind);
      } else {
        if (err?.code === 'ALREADY_DECIDED') loadPortalBrief();
        else setSubmitError('Could not send. Your answers are still here. Try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleApprove() {
    setCommentError('');
    submitDecision('approved', '');
  }

  function handleOpenRequestChanges() {
    if (isSubmitting || hasExistingDecision) return;
    setDecisionMode('request_changes');
    setCommentError('');
    setSubmitError('');
    window.requestAnimationFrame(() => {
      changeNoteRef.current?.focus();
    });
  }

  function handleSubmitChangeRequest(e) {
    e.preventDefault();
    if (!comment.trim()) {
      setCommentError(
        'Please write a short comment explaining what you would like changed.'
      );
      return;
    }
    setCommentError('');
    submitDecision('changes_requested', comment);
  }

  async function handleDecideChangeRequest(changeItem, decisionValue) {
    if (!changeItem?.id || submittingChangeId === changeItem.id) return;
    const cleanToken = (token || '').trim();
    if (!cleanToken) return;

    setSubmittingChangeId(changeItem.id);
    setChangeDecisionErrors((prev) => ({ ...prev, [changeItem.id]: '' }));

    try {
      const response = await callFunction('portal', {
        action: 'decide_change',
        token: cleanToken,
        change_id: changeItem.id,
        decision: decisionValue,
        comment: '',
      });

      const updatedRecord = response?.change_request;
      const nextStatus = updatedRecord?.status || decisionValue;

      setDecidedChangeIds((prev) =>
        prev.includes(changeItem.id) ? prev : [...prev, changeItem.id]
      );

      setPortalData((prev) => {
        if (!prev) return prev;
        const currentList = Array.isArray(prev.change_requests)
          ? prev.change_requests
          : [];
        const updatedList = currentList.map((entry) =>
          entry && typeof entry === 'object' && entry.id === changeItem.id
            ? {
                ...entry,
                ...(updatedRecord && typeof updatedRecord === 'object'
                  ? updatedRecord
                  : {}),
                status: nextStatus,
              }
            : entry
        );
        return {
          ...prev,
          change_requests: updatedList,
        };
      });
    } catch (err) {
      const kind = classifyPortalError(err);
      if (kind === 'LINK_REVOKED' || kind === 'LINK_NOT_FOUND') {
        setPortalData(null);
        setLoadErrorKind(kind);
      } else {
        setChangeDecisionErrors((prev) => ({
          ...prev,
          [changeItem.id]:
            err instanceof Error && err.message
              ? err.message
              : 'Could not send your decision. Try again.',
        }));
      }
    } finally {
      setSubmittingChangeId(null);
    }
  }

  const confirmedCount = briefFields.filter(
    (item) => typeof item.value === 'string' && item.value.trim() !== ''
  ).length;
  const toBeConfirmedCount = briefFields.length - confirmedCount;

  return (
    <div className="min-h-screen slate-ambient-bg text-[#f0f9ff] flex flex-col">
      <AmbientStarfield />

      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 w-full border-b border-sky-300/25 glossy-bar">
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-11 h-8 sm:w-12 sm:h-9 rounded-xl p-0.5 logo-emblem-shell inline-flex items-center justify-center shrink-0">
              <img
                src={BRIEFREADY_LOGO_SRC}
                alt="BriefReady logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain logo-blend-img"
              />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              BriefReady
            </span>
          </div>

          <span className="text-xs font-medium text-sky-200/85 whitespace-nowrap shrink-0">
            Client Review
          </span>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {isLoading ? (
          /* ================================================================ */
          /* LOADING STATE                                                    */
          /* ================================================================ */
          <section
            aria-live="polite"
            aria-label="Loading brief"
            className="section-fade-up card-elevated rounded-3xl border border-sky-300/35 p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-4 min-h-[260px]"
          >
            <Loader2 className="w-8 h-8 animate-spin text-[#7DD3FC]" />
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                Loading your project brief…
              </h1>
              <p className="text-sm text-sky-100/80">
                Fetching the latest version and open questions for you.
              </p>
            </div>
          </section>
        ) : loadErrorKind || !portalData ? (
          /* ================================================================ */
          /* REVOKED / INVALID / ERROR SCREEN (ZERO PROJECT DATA SHOWN)       */
          /* ================================================================ */
          <section
            aria-live="assertive"
            aria-label="Link status"
            className="section-fade-up card-elevated rounded-3xl border border-sky-300/35 p-6 sm:p-10 space-y-5 text-center max-w-xl mx-auto"
          >
            <div className="w-12 h-12 rounded-2xl glossy-surface border border-rose-400/45 flex items-center justify-center mx-auto">
              {loadErrorKind === 'LINK_REVOKED' ? (
                <Ban className="w-6 h-6 text-[#FCA5A5]" />
              ) : (
                <AlertCircle className="w-6 h-6 text-[#FCA5A5]" />
              )}
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                {loadErrorKind === 'LINK_REVOKED'
                  ? 'Link Turned Off'
                  : loadErrorKind === 'LINK_NOT_FOUND'
                  ? 'Invalid Link'
                  : 'Unable to Load Brief'}
              </h1>
              <p className="text-sm sm:text-base text-sky-100/85 leading-relaxed">
                {loadErrorKind === 'LINK_REVOKED'
                  ? 'This link has been turned off. Ask the sender for a new one.'
                  : loadErrorKind === 'LINK_NOT_FOUND'
                  ? 'This link is not valid.'
                  : 'We could not load this project brief right now. Please try again.'}
              </p>
            </div>

            {loadErrorKind === 'GENERIC' && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={loadPortalBrief}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl glossy-btn cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Try again</span>
                </button>
              </div>
            )}
          </section>
        ) : (
          /* ================================================================ */
          /* LOADED PORTAL FLOW                                               */
          /* Order: 1. Project name & version -> 2. Brief details ->          */
          /*        3. Client's original quotes -> 4. Open questions ->       */
          /*        5. Client decision section                                */
          /* ================================================================ */
          <div className="space-y-6 sm:space-y-8">
            {justSubmitted && (
              <section
                aria-live="polite"
                aria-label="Thank you confirmation"
                className="section-fade-up card-elevated rounded-3xl border border-[#5EEAD4]/50 p-5 sm:p-7 flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-2xl glossy-surface border border-[#5EEAD4]/40 flex items-center justify-center shrink-0">
                  {existingDecision === 'approved' ? (
                    <CheckCircle2 className="w-6 h-6 text-[#5EEAD4]" />
                  ) : (
                    <MessageSquare className="w-6 h-6 text-[#7DD3FC]" />
                  )}
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {existingDecision === 'approved'
                      ? 'Thank you — brief approved!'
                      : 'Thank you — your feedback was sent!'}
                  </h2>
                  <p className="text-sm sm:text-base text-sky-100/85 leading-relaxed">
                    {existingDecision === 'approved'
                      ? 'Your approval and question responses have been recorded. You can close this page now.'
                      : 'Your requested changes and question responses have been sent so the brief can be updated.'}
                  </p>
                </div>
              </section>
            )}

            {/* CHANGE-SUMMARY SECTION AT THE TOP (ONLY FOR VERSION > 1 WITH CHANGES) */}
            {hasChangeSummary && (
              <section
                aria-label="What changed since the last version"
                className="section-fade-up card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <History className="w-5 h-5 text-[#7DD3FC] shrink-0" />
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                      What changed since the last version
                    </h2>
                  </div>
                  <span className="text-xs font-mono-tabular text-sky-200/80 whitespace-nowrap">
                    v{portalData.version}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {parsedChanges.added.map((item, idx) => (
                    <div
                      key={`added-${idx}`}
                      className="p-3.5 sm:px-4 rounded-2xl bg-teal-950/40 border border-teal-400/40 flex items-start gap-3"
                    >
                      <PlusCircle className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                      <p className="text-sm sm:text-[15px] text-white leading-relaxed">
                        <span className="font-bold text-[#5EEAD4] mr-1.5">
                          Added:
                        </span>
                        {item.field && item.value
                          ? `${item.field} — ${item.value}`
                          : item.field || item.value}
                      </p>
                    </div>
                  ))}

                  {parsedChanges.removed.map((item, idx) => (
                    <div
                      key={`removed-${idx}`}
                      className="p-3.5 sm:px-4 rounded-2xl bg-rose-950/40 border border-rose-400/40 flex items-start gap-3"
                    >
                      <MinusCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
                      <p className="text-sm sm:text-[15px] text-white leading-relaxed">
                        <span className="font-bold text-[#FCA5A5] mr-1.5">
                          Removed:
                        </span>
                        {item.field && item.value
                          ? `${item.field} — ${item.value}`
                          : item.field || item.value}
                      </p>
                    </div>
                  ))}

                  {parsedChanges.changed.map((item, idx) => {
                    const fromLabel = item.from || 'To be confirmed';
                    const toLabel = item.to || 'To be confirmed';
                    return (
                      <div
                        key={`changed-${idx}`}
                        className="p-3.5 sm:px-4 rounded-2xl bg-amber-950/35 border border-amber-400/45 flex items-start gap-3"
                      >
                        <ArrowRightLeft className="w-4 h-4 text-[#FCD34D] shrink-0 mt-0.5" />
                        <p className="text-sm sm:text-[15px] text-white leading-relaxed">
                          <span className="font-bold text-[#FCD34D] mr-1.5">
                            Changed:
                          </span>
                          {item.field ? `${item.field} ` : ''}
                          from{' '}
                          <span className="text-sky-100/90 font-medium">
                            {fromLabel}
                          </span>{' '}
                          to{' '}
                          <span className="text-white font-semibold">
                            {toLabel}
                          </span>
                          .
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 1. PROJECT NAME AND VERSION */}
            <section
              aria-label="Project overview"
              className="section-fade-up card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-4"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-sky-200/85 font-mono-tabular">
                <span>Version v{portalData.version ?? 1}</span>
                <span aria-hidden="true">·</span>
                <span>Read-only client review</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                {portalData.project_name || 'Project Brief'}
              </h1>

              <p className="text-sm sm:text-base text-sky-100/85 leading-relaxed max-w-2xl">
                {hasExistingDecision
                  ? 'Here is the summary of this brief along with the decision already submitted for it.'
                  : 'Please read through this summary of your project, answer any questions you know right now, and choose Approve or Request changes at the bottom.'}
              </p>
            </section>

            {/* 2. BRIEF DETAILS (READ-ONLY) */}
            <section
              aria-label="Brief details"
              className="stagger-fade-1 card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Brief Details
                  </h2>
                  <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                    This brief is read-only. Items not settled yet are marked{' '}
                    <span className="font-semibold text-[#FCD34D]">
                      To be confirmed
                    </span>
                    .
                  </p>
                </div>
                <div className="text-xs text-sky-200/80 font-mono-tabular whitespace-nowrap">
                  <span>{confirmedCount} confirmed</span>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span>{toBeConfirmedCount} to be confirmed</span>
                </div>
              </div>

              {briefFields.length === 0 ? (
                <div className="p-4 rounded-2xl glossy-surface border border-sky-300/25 text-sm text-sky-100/80">
                  No brief details have been added yet.
                </div>
              ) : (
                <div className="rounded-2xl glossy-surface border border-sky-300/30 divide-y divide-sky-300/20">
                  {briefFields.map((field) => {
                    const hasValue =
                      typeof field.value === 'string' &&
                      field.value.trim() !== '';

                    return (
                      <div
                        key={field.label}
                        className="p-4 sm:px-5 sm:py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
                      >
                        <div className="sm:col-span-4">
                          <span className="text-xs sm:text-sm font-semibold text-sky-200">
                            {field.label}
                          </span>
                        </div>

                        <div className="sm:col-span-8">
                          <p
                            className={`text-sm sm:text-[15px] leading-relaxed select-text ${
                              hasValue
                                ? 'text-white font-medium'
                                : 'text-[#FCD34D] font-semibold'
                            }`}
                          >
                            {hasValue ? field.value : 'To be confirmed'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. CLIENT'S ORIGINAL QUOTES */}
            <section
              aria-label="Client's original quotes"
              className="stagger-fade-1 card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Your Original Quotes
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                  Exact words shared in your original request so nothing is
                  assumed or changed.
                </p>
              </div>

              {briefQuotes.length === 0 ? (
                <div className="p-4 rounded-2xl glossy-surface border border-sky-300/25 text-xs sm:text-sm text-sky-100/80">
                  No direct quotes recorded for this brief yet.
                </div>
              ) : (
                <div className="rounded-2xl glossy-surface border border-sky-300/25 divide-y divide-sky-300/20">
                  {briefQuotes.map((entry, idx) => (
                    <div
                      key={`${entry.label || 'quote'}-${idx}`}
                      className="p-4 sm:px-5 sm:py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
                    >
                      <span className="sm:col-span-4 text-xs sm:text-sm font-semibold text-sky-200 inline-flex items-center gap-1.5">
                        <Quote className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
                        <span>{entry.label || 'Original quote'}</span>
                      </span>
                      <p className="sm:col-span-8 text-xs sm:text-sm text-sky-100/95 italic leading-relaxed">
                        &ldquo;{entry.quotes.join('" · "')}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 4. OPEN QUESTIONS */}
            <section
              aria-label="Open questions"
              className="stagger-fade-2 card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Open Questions
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                  {hasExistingDecision
                    ? 'Responses submitted for these open questions:'
                    : 'Share any details you know below, or tap "I\'m not sure yet" if you want to decide later.'}
                </p>
              </div>

              {openQuestions.length === 0 ? (
                <div className="p-4 rounded-2xl glossy-surface border border-sky-300/25 text-xs sm:text-sm text-sky-100/80">
                  No open questions right now.
                </div>
              ) : (
                <div className="space-y-4">
                  {openQuestions.map((q, idx) => {
                    const state = answersState[q.id] || {
                      text: '',
                      not_sure: false,
                    };
                    const isNotSure = Boolean(state.not_sure);

                    return (
                      <div
                        key={q.id}
                        className="p-4 sm:p-5 rounded-2xl glossy-surface border border-sky-300/30 space-y-3"
                      >
                        <label
                          htmlFor={`portal-q-${q.id}`}
                          className="block text-sm sm:text-[15px] font-semibold text-white leading-snug"
                        >
                          <span className="font-mono-tabular text-[#7DD3FC] mr-2">
                            {idx + 1}.
                          </span>
                          {q.question}
                        </label>

                        {hasExistingDecision ? (
                          <p
                            className={`text-sm leading-relaxed ${
                              isNotSure
                                ? 'text-[#FCD34D] font-medium'
                                : state.text.trim()
                                ? 'text-white'
                                : 'text-sky-200/60 italic'
                            }`}
                          >
                            {isNotSure
                              ? "I'm not sure yet"
                              : state.text.trim() || 'No answer entered'}
                          </p>
                        ) : (
                          <>
                            <textarea
                              id={`portal-q-${q.id}`}
                              rows={2}
                              disabled={isSubmitting}
                              value={isNotSure ? '' : state.text}
                              onChange={(e) =>
                                handleAnswerTextChange(q.id, e.target.value)
                              }
                              placeholder={
                                isNotSure
                                  ? "Marked as: I'm not sure yet (type here anytime to write an answer)"
                                  : q.placeholder || 'Type your answer here…'
                              }
                              className={`w-full px-3.5 py-2.5 text-sm sm:text-[15px] rounded-xl border transition-all resize-y focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/35 disabled:opacity-60 ${
                                isNotSure
                                  ? 'bg-[#053349]/50 border-amber-400/50 text-sky-100 placeholder:text-amber-200/80'
                                  : 'bg-[#053349]/80 border-sky-300/35 text-white placeholder:text-sky-200/45 focus:border-[#38BDF8]'
                              }`}
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleToggleNotSure(q.id)}
                                aria-pressed={isNotSure}
                                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-50 ${
                                  isNotSure
                                    ? 'crystal-btn btn-cosmic-active'
                                    : 'crystal-btn'
                                }`}
                              >
                                {isNotSure ? (
                                  <Check className="w-4 h-4 text-[#7DD3FC]" />
                                ) : (
                                  <HelpCircle className="w-4 h-4 text-sky-200" />
                                )}
                                <span>I&apos;m not sure yet</span>
                              </button>

                              {!isNotSure && state.text.trim() !== '' && (
                                <span className="text-xs font-medium text-[#5EEAD4]">
                                  Answer added
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 5. CLIENT DECISION SECTION (+ previous change_requests) */}
            <section
              aria-label="Client decision"
              className="stagger-fade-3 card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Your Decision
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                  {hasExistingDecision
                    ? 'A decision has already been submitted for this brief.'
                    : 'Does this look right, or should anything be adjusted before work starts?'}
                </p>
              </div>

              {/* Change Requests History if present */}
              {changeRequests.length > 0 && (
                <div className="p-4 rounded-2xl glossy-surface border border-sky-300/30 space-y-2.5">
                  <div className="text-xs font-semibold text-[#7DD3FC]">
                    Change Requests ({changeRequests.length})
                  </div>
                  <div className="divide-y divide-sky-300/20 space-y-2">
                    {changeRequests.map((cr) => (
                      <div key={cr.id} className="pt-2 first:pt-0 space-y-0.5">
                        <p className="text-sm text-white leading-relaxed">
                          {cr.comment}
                        </p>
                        {cr.created_at && (
                          <p className="text-[11px] font-mono-tabular text-sky-200/70">
                            {formatDateTime(cr.created_at)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasExistingDecision ? (
                /* Existing Decision Display — Buttons Hidden */
                <div className="p-4 sm:p-5 rounded-2xl glossy-surface border border-sky-300/35 flex items-start gap-3">
                  {existingDecision === 'approved' ? (
                    <CheckCircle2 className="w-5 h-5 text-[#5EEAD4] shrink-0 mt-0.5" />
                  ) : (
                    <Edit3 className="w-5 h-5 text-[#7DD3FC] shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-sm sm:text-base font-bold text-white">
                      {existingDecision === 'approved'
                        ? 'Decision: Approved'
                        : 'Decision: Changes Requested'}
                    </div>
                    <p className="text-xs sm:text-sm text-sky-100/80">
                      This review is complete and locked so no duplicate
                      decision can be sent.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {openQuestions.length > 0 && (
                    <p className="text-xs text-sky-200/80">
                      Any answers you entered in Open Questions above will be sent together with your decision.
                    </p>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-xs sm:text-sm text-rose-100 flex items-center gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleApprove}
                      className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold rounded-xl glossy-btn active:scale-[0.99] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      {isSubmitting && decisionMode === 'idle' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-sky-200" />
                      ) : (
                        <CheckCircle2 className="w-4.5 h-4.5 text-[#5EEAD4]" />
                      )}
                      <span>
                        {isSubmitting && decisionMode === 'idle'
                          ? 'Sending…'
                          : 'Approve'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleOpenRequestChanges}
                      aria-pressed={decisionMode === 'request_changes'}
                      className={`min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold rounded-xl transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                        decisionMode === 'request_changes'
                          ? 'crystal-btn btn-cosmic-active'
                          : 'crystal-btn'
                      }`}
                    >
                      <Edit3 className="w-4 h-4 text-[#7DD3FC]" />
                      <span>Request changes</span>
                    </button>
                  </div>

                  {decisionMode === 'request_changes' && (
                    <form
                      onSubmit={handleSubmitChangeRequest}
                      className="p-4 sm:p-5 rounded-2xl glossy-surface border border-sky-300/35 space-y-3"
                    >
                      <label
                        htmlFor="portal-change-note"
                        className="block text-sm font-semibold text-white"
                      >
                        Please write a short comment explaining the requested
                        changes
                      </label>
                      <textarea
                        ref={changeNoteRef}
                        id="portal-change-note"
                        rows={3}
                        disabled={isSubmitting}
                        value={comment}
                        onChange={(e) => {
                          setComment(e.target.value);
                          if (commentError) setCommentError('');
                        }}
                        placeholder="Write a short comment (for example: Please keep budget under ₹25,000 and add UPI checkout)…"
                        className="w-full px-3.5 py-2.5 text-sm sm:text-[15px] rounded-xl bg-[#053349]/80 border border-sky-300/35 text-white placeholder:text-sky-200/45 resize-y focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/35 disabled:opacity-60"
                      />

                      {commentError && (
                        <p className="text-xs font-medium text-[#FCA5A5]">
                          {commentError}
                        </p>
                      )}

                      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            setDecisionMode('idle');
                            setCommentError('');
                          }}
                          className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl crystal-btn cursor-pointer disabled:opacity-50"
                        >
                          <span>Cancel</span>
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl glossy-btn cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isSubmitting ? (
                            <Loader2 className="w-4 h-4 animate-spin text-sky-200" />
                          ) : (
                            <MessageSquare className="w-4 h-4 text-[#7DD3FC]" />
                          )}
                          <span>
                            {isSubmitting
                              ? 'Sending…'
                              : 'Submit change request'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </section>

            {/* 6. SENT CHANGE REQUESTS FROM SCOPE GUARD */}
            {scopeChangeRequests.length > 0 && (
              <section
                aria-label="Scope change requests"
                className="stagger-fade-3 card-elevated rounded-3xl border border-sky-300/35 p-5 sm:p-8 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-[#FCD34D] shrink-0" />
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                        Change Requests
                      </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-sky-100/80 mt-1">
                      Additional or updated work sent for your review and sign-off.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-sky-200/80">
                    {scopeChangeRequests.length} request
                    {scopeChangeRequests.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-4">
                  {scopeChangeRequests.map((cr) => {
                    const isSubmittingThis = submittingChangeId === cr.id;
                    const crError = changeDecisionErrors[cr.id] || '';
                    const isSent = cr.status === 'sent';
                    const isApproved = cr.status === 'approved';
                    const isRejected = cr.status === 'rejected';

                    return (
                      <article
                        key={cr.id}
                        className="p-4 sm:p-5 rounded-2xl glossy-surface border border-sky-300/30 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold ${
                              cr.class === 'change'
                                ? 'text-[#FCD34D]'
                                : 'text-[#7DD3FC]'
                            }`}
                          >
                            {cr.class === 'change'
                              ? 'Change to an agreed item'
                              : 'New work'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isApproved
                                ? 'text-[#5EEAD4]'
                                : isRejected
                                ? 'text-[#FCA5A5]'
                                : 'text-[#FCD34D]'
                            }`}
                          >
                            {isApproved ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : isRejected ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <HelpCircle className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isApproved
                                ? 'Approved'
                                : isRejected
                                ? 'Rejected'
                                : 'Awaiting your decision'}
                            </span>
                          </span>
                        </div>

                        <div className="rounded-xl bg-[#053349]/65 border border-sky-300/20 divide-y divide-sky-300/15">
                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200">
                              Requested work
                            </span>
                            <p className="sm:col-span-8 text-sm font-semibold text-white leading-relaxed">
                              {cr.requested_work}
                            </p>
                          </div>

                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5">
                              <Quote className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
                              <span>Client&apos;s original quote</span>
                            </span>
                            <p className="sm:col-span-8 text-xs sm:text-sm text-sky-100/90 italic leading-relaxed">
                              {cr.quote
                                ? `"${cr.quote}"`
                                : 'No direct quote recorded'}
                            </p>
                          </div>

                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200">
                              What changes
                            </span>
                            <p className="sm:col-span-8 text-sm text-white leading-relaxed">
                              {cr.what_changes || 'To be confirmed'}
                            </p>
                          </div>

                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200">
                              Questions
                            </span>
                            <p className="sm:col-span-8 text-sm text-sky-100/90 leading-relaxed">
                              {cr.questions || 'No additional questions'}
                            </p>
                          </div>

                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200">
                              Timeline
                            </span>
                            <p
                              className={`sm:col-span-8 text-sm font-medium ${
                                cr.timeline === 'To be confirmed'
                                  ? 'text-[#FCD34D]'
                                  : 'text-white'
                              }`}
                            >
                              {cr.timeline}
                            </p>
                          </div>

                          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                            <span className="sm:col-span-4 text-xs font-semibold text-sky-200">
                              Cost
                            </span>
                            <p
                              className={`sm:col-span-8 text-sm font-medium font-mono-tabular ${
                                cr.cost === 'To be confirmed'
                                  ? 'text-[#FCD34D]'
                                  : 'text-white'
                              }`}
                            >
                              {cr.cost}
                            </p>
                          </div>
                        </div>

                        {crError && (
                          <div
                            role="alert"
                            className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-xs sm:text-sm text-rose-100 flex items-center gap-2"
                          >
                            <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                            <span>{crError}</span>
                          </div>
                        )}

                        {isSent ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            <button
                              type="button"
                              disabled={isSubmittingThis}
                              onClick={() =>
                                handleDecideChangeRequest(cr, 'approved')
                              }
                              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl glossy-btn active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isSubmittingThis ? (
                                <Loader2 className="w-4 h-4 animate-spin text-sky-200" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-[#5EEAD4]" />
                              )}
                              <span>
                                {isSubmittingThis ? 'Sending…' : 'Approve'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isSubmittingThis}
                              onClick={() =>
                                handleDecideChangeRequest(cr, 'rejected')
                              }
                              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl crystal-btn border-rose-400/45 active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isSubmittingThis ? (
                                <Loader2 className="w-4 h-4 animate-spin text-sky-200" />
                              ) : (
                                <XCircle className="w-4 h-4 text-[#FCA5A5]" />
                              )}
                              <span>
                                {isSubmittingThis ? 'Sending…' : 'Reject'}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-[#053349]/70 border border-sky-300/25 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-white">
                            {isApproved ? (
                              <CheckCircle2 className="w-4.5 h-4.5 text-[#5EEAD4] shrink-0" />
                            ) : (
                              <XCircle className="w-4.5 h-4.5 text-[#FCA5A5] shrink-0" />
                            )}
                            <span>
                              {isApproved
                                ? 'Decision recorded: Approved'
                                : 'Decision recorded: Rejected'}
                            </span>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
