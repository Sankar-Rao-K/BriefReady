// Improvement 1 on screen: the imported messages with highlighted quotes, and the conflict cards.
import React, { useEffect, useRef } from 'react';
import { ArrowRightLeft } from 'lucide-react';

/** Cuts a message into plain and highlighted parts. Overlapping quotes keep the first one. */
function partsOf(message, findings) {
  const marks = [];
  for (const f of findings) {
    if (f.message_id !== message.id || !f.source_quote) continue;
    const start = message.text.indexOf(f.source_quote);
    const end = start + f.source_quote.length;
    if (start < 0 || marks.some((m) => start < m.end && end > m.start)) continue;
    marks.push({ start, end, finding: f });
  }
  marks.sort((a, b) => a.start - b.start);
  const parts = [];
  let at = 0;
  for (const m of marks) {
    if (m.start > at) parts.push({ text: message.text.slice(at, m.start) });
    parts.push({ text: message.text.slice(m.start, m.end), finding: m.finding });
    at = m.end;
  }
  if (at < message.text.length) parts.push({ text: message.text.slice(at) });
  return parts;
}

export function ConversationSource({ conversation, findings, activeId, focus, labels, onPick }) {
  const boxRef = useRef(null);

  // Scroll only this box, so the rest of the panel stays where the user is.
  useEffect(() => {
    const box = boxRef.current;
    const row = focus && box?.querySelector(`[data-message="${focus.message_id}"]`);
    if (row) box.scrollTo({ top: row.offsetTop - box.offsetTop - 24, behavior: 'smooth' });
  }, [focus]);

  // The active finding goes first, so its quote wins where two quotes overlap.
  const ordered = [...findings].sort((a, b) => (b.id === activeId) - (a.id === activeId));

  return (
    <ol
      ref={boxRef}
      tabIndex={0}
      aria-label="Imported conversation"
      className="relative max-h-72 overflow-y-auto rounded-xl bg-[#053349]/70 border border-sky-300/25 divide-y divide-sky-300/15"
    >
      {conversation.messages.map((m) => (
        <li
          key={m.id}
          data-message={m.id}
          className={`px-3.5 py-2.5 text-sm ${focus?.message_id === m.id ? 'bg-sky-400/15' : ''}`}
        >
          <p className="text-[11px] text-sky-200/85">
            <span className={m.is_client ? 'font-bold text-[#5EEAD4]' : 'font-semibold text-sky-100'}>
              {m.sender}{m.is_client ? ' (client)' : ''}
            </span>
            {m.time && ` · ${m.time}`}
          </p>
          <p className="whitespace-pre-wrap break-words text-white leading-relaxed">
            {partsOf(m, ordered).map((part, i) => {
              if (!part.finding) return <span key={i}>{part.text}</span>;
              const style = labels[part.finding.label] || labels.unclear;
              return (
                <mark
                  key={i}
                  title={`${style.text}: ${part.finding.text}`}
                  onClick={() => onPick(part.finding.id)}
                  className={`rounded px-0.5 cursor-pointer ${part.finding.id === activeId ? style.activeHighlight : style.highlight}`}
                >
                  {part.text}
                </mark>
              );
            })}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function ConflictCards({ conflicts, conversation, typeNames, onChoose, onShow }) {
  if (!conflicts.length) return null;
  const messageOf = (id) => conversation.messages.find((m) => m.id === id);

  return (
    <section aria-label="Conflicting statements" className="space-y-3">
      <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
        <ArrowRightLeft className="w-4 h-4 text-[#FCD34D]" />
        The client changed their mind ({conflicts.length})
      </h3>
      {conflicts.map((c) => (
        <div key={c.id} className="p-4 rounded-2xl bg-amber-950/35 border border-amber-400/45 space-y-3">
          <p className="text-sm font-semibold text-white">
            {typeNames[c.type] || 'Detail'}:{' '}
            {c.chosen ? `using "${c[c.chosen].quote}"` : 'choose which statement applies'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {['earlier', 'latest'].map((side) => {
              const m = messageOf(c[side].message_id);
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => onShow(c[side])}
                  className="text-left p-3 rounded-xl bg-[#053349]/80 border border-sky-300/30 hover:border-sky-300 cursor-pointer"
                >
                  <span className="block text-[11px] text-sky-200/85">
                    {side === 'earlier' ? 'First' : 'Latest'}{m ? ` · ${m.sender}${m.time ? `, ${m.time}` : ''}` : ''}
                  </span>
                  <span className="block text-base font-bold text-white mt-0.5">&ldquo;{c[side].quote}&rdquo;</span>
                  <span className="block text-[11px] text-[#7DD3FC] underline mt-1">Show in chat</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {c.chosen ? (
              <button type="button" onClick={() => onChoose(c.id, null)} className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl crystal-btn cursor-pointer">
                Change my choice
              </button>
            ) : (
              <>
                <button type="button" onClick={() => onChoose(c.id, 'latest')} className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl glossy-btn cursor-pointer">
                  Use latest (suggested)
                </button>
                <button type="button" onClick={() => onChoose(c.id, 'earlier')} className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl crystal-btn cursor-pointer">
                  Use first
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
