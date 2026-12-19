// When the client changes their mind, both statements are shown and the user chooses (I1.5).
// A conflict: { id, type, earlier: { message_id, quote }, latest: { message_id, quote }, chosen }
import { REAL_DATE } from './answers.js';

const AMOUNT =
  /(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|thousand|hazaa?r)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|thousand|hazaa?r)\b/gi;
const PER_UNIT = /^\s*(?:\/|per\b|each\b|off\b|only per\b|delivery\b)/i;
const DEADLINE_WORDS = /\b(launch|live|deadline|ready|before|finish|deliver|need|want|chahiye|tak|by|until|make it|date)\b/i;

function amountsIn(text) {
  return [...text.matchAll(AMOUNT)]
    .filter((m) => !PER_UNIT.test(text.slice(m.index + m[0].length)))
    .map((m) => {
      const number = Number((m[1] || m[3]).replace(/,/g, ''));
      const unit = (m[2] || m[4] || '').toLowerCase();
      const value = /^(k|th|ha)/.test(unit) ? number * 1e3 : /^la/.test(unit) ? number * 1e5 : number;
      return { value, quote: m[0].trim() };
    })
    .filter((a) => a.value >= 1000);
}

function firstAndLast(mentions, type) {
  if (mentions.length < 2) return [];
  const earlier = mentions[0];
  const latest = mentions[mentions.length - 1];
  if (String(earlier.value) === String(latest.value)) return [];
  return [{
    type,
    earlier: { message_id: earlier.message_id, quote: earlier.quote },
    latest: { message_id: latest.message_id, quote: latest.quote },
  }];
}

/** Finds a changed budget or deadline without AI, so it also works when Gemini is down. */
export function detectConflicts(messages) {
  const fromClient = (messages || []).filter((m) => m.is_client);
  const budgets = [];
  const dates = [];
  for (const m of fromClient) {
    const amounts = amountsIn(m.text);
    // The first amount must be about the budget. Later amounts then count as a change to it.
    if (amounts.length && (budgets.length || /budget|₹|\brs\b|\binr\b|spend|total/i.test(m.text))) {
      const a = amounts[amounts.length - 1];
      budgets.push({ value: a.value, message_id: m.id, quote: a.quote });
    }
    const date = DEADLINE_WORDS.test(m.text) ? m.text.match(new RegExp(REAL_DATE.source, 'i')) : null;
    if (date) {
      dates.push({
        value: date[0].toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\bof\b/g, '')
          .split(/[\s/.-]+/).filter(Boolean).map((p) => p.slice(0, 3)).sort().join(' '),
        message_id: m.id,
        quote: date[0],
      });
    }
  }
  return [...firstAndLast(budgets, 'budget'), ...firstAndLast(dates, 'deadline')];
}

/** AI conflicts first; a rule conflict is added only for a decision the AI did not report. */
export function mergeConflicts(fromAi, fromRules) {
  const ai = Array.isArray(fromAi) ? fromAi : [];
  return [...ai, ...fromRules.filter((r) => !ai.some((a) => a.type === r.type))].map((c, i) => ({
    ...c,
    id: `conflict-${c.type}-${i + 1}`,
    chosen: null,
  }));
}

const touches = (finding, conflict) =>
  finding.type === conflict.type &&
  ['earlier', 'latest'].some((side) => {
    const s = conflict[side];
    if (finding.message_id !== s.message_id || !finding.source_quote) return false;
    const a = finding.source_quote.toLowerCase();
    const b = s.quote.toLowerCase();
    return a.includes(b) || b.includes(a);
  });

/** One Unclear finding stands for each open conflict, so neither value reaches the brief yet. */
export function applyConflicts(findings, conflicts) {
  let out = findings;
  for (const c of conflicts) {
    out = [
      openFinding(c),
      ...out.filter((f) => !touches(f, c) && !(f.label === 'missing' && f.type === c.type)),
    ];
  }
  return out;
}

function openFinding(c) {
  return {
    id: c.id,
    label: 'unclear',
    type: c.type,
    text: `The client said "${c.earlier.quote}" first and "${c.latest.quote}" later. Choose which one applies.`,
    source_quote: c.latest.quote,
    message_id: c.latest.message_id,
    decision_state: 'undecided',
    origin: 'rule',
    accepted: true,
    dismissed: false,
  };
}

/** side: 'earlier', 'latest', or null to open the conflict again. */
export function resolveConflict(findings, conflict, side) {
  const rest = findings.filter((f) => f.id !== conflict.id);
  if (!side) return [openFinding(conflict), ...rest];
  const chosen = conflict[side];
  return [
    {
      ...openFinding(conflict),
      label: 'confirmed',
      text: chosen.quote,
      source_quote: chosen.quote,
      message_id: chosen.message_id,
      decision_state: 'requested',
    },
    ...rest,
  ];
}
