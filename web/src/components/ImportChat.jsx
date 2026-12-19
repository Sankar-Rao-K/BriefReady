// Improvement 1: import a WhatsApp export or an email thread, check it, then analyse it.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, FileText, MessageSquare, Upload, X } from 'lucide-react';
import { parseChat } from '../lib/parseChat.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const field =
  'w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#053349]/80 border border-sky-300/35 text-white ' +
  'placeholder:text-sky-200/55 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/35';

export default function ImportChat({ open, initialText = '', onClose, onAnalyse, onUseAsText }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [client, setClient] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setText(initialText);
    setFileName('');
    setError('');
    setClient('');
    boxRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const chat = useMemo(() => parseChat(text), [text]);
  const senders = useMemo(() => {
    const count = new Map();
    chat.messages.forEach((m) => count.set(m.sender, (count.get(m.sender) || 0) + 1));
    return [...count].sort((a, b) => b[1] - a[1]);
  }, [chat]);
  const chosen = senders.some(([name]) => name === client) ? client : senders.length === 1 ? senders[0][0] : '';

  if (!open) return null;

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (/\.zip$/i.test(file.name)) {
      setError('This is a .zip file. Open it on your device first, then choose the .txt file inside.');
      return;
    }
    if (!/\.txt$/i.test(file.name) && file.type !== 'text/plain') {
      setError('Please choose the .txt file that WhatsApp exports.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('This file is larger than 5 MB. Export the chat without media and try again.');
      return;
    }
    try {
      const content = await file.text();
      if (!content.trim()) {
        setError('This file is empty.');
        return;
      }
      setText(content);
      setFileName(file.name);
    } catch {
      setError('Could not read this file. Please try again.');
    }
  }

  const unknown = text.trim() && chat.messages.length === 0;

  return (
    <div className="fixed inset-0 z-[80] flex items-start sm:items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close import window"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#053349] border border-sky-300/35 shadow-2xl text-sky-50"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#053349] border-b border-sky-300/25">
          <h2 id="import-title" className="font-display text-lg font-bold text-white">
            Import a conversation
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          <p className="text-sm text-sky-100/85">
            In WhatsApp, open the chat and choose <strong className="text-white">Export chat</strong>, then{' '}
            <strong className="text-white">Without media</strong>. You can also paste an email thread.
          </p>

          <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl crystal-btn cursor-pointer focus-within:ring-2 focus-within:ring-sky-400">
            <Upload className="w-4 h-4" />
            <span>{fileName || 'Choose a .txt file'}</span>
            <input type="file" accept=".txt,text/plain,.zip" onChange={handleFile} className="sr-only" />
          </label>

          <div>
            <label htmlFor="import-text" className="block text-xs font-semibold text-sky-200 mb-1.5">
              Or paste the chat or email thread
            </label>
            <textarea
              id="import-text"
              ref={boxRef}
              rows={4}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setFileName('');
                setError('');
              }}
              placeholder="16/12/26, 9:30 am - Ravi: Hi, I need a website…"
              className={field}
            />
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-sm text-rose-100">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </p>
          )}

          {unknown && !error && (
            <div role="alert" className="p-3 rounded-xl bg-amber-950/45 border border-amber-400/45 text-sm text-amber-100 space-y-2.5">
              <p>This does not look like a WhatsApp chat or an email thread.</p>
              <button
                type="button"
                onClick={() => onUseAsText(text)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl crystal-btn cursor-pointer"
              >
                Use it as a normal request
              </button>
            </div>
          )}

          {chat.messages.length > 0 && (
            <>
              <fieldset>
                <legend className="text-sm font-semibold text-white mb-2">Which of these is the client?</legend>
                <div className="flex flex-wrap gap-2">
                  {senders.map(([name, count]) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={chosen === name}
                      onClick={() => setClient(name)}
                      className={`min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer ${
                        chosen === name ? 'btn-cosmic-active' : 'crystal-btn'
                      }`}
                    >
                      {name} <span className="opacity-75 font-normal">({count})</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-sky-200/80 mt-2">Only the client&apos;s own messages can confirm a requirement.</p>
              </fieldset>

              <div>
                <p className="text-xs text-sky-200/90 mb-1.5 flex items-center gap-1.5">
                  {chat.kind === 'email' ? <FileText className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                  {chat.messages.length} message{chat.messages.length === 1 ? '' : 's'} found
                  {chat.skipped > 0 && ` · ${chat.skipped} system or media line${chat.skipped === 1 ? '' : 's'} skipped`}
                </p>
                {chat.leftOut > 0 && (
                  <p role="status" className="mb-2 p-2.5 rounded-lg bg-amber-950/45 border border-amber-400/45 text-xs text-amber-100">
                    This chat is long, so the {chat.leftOut} oldest message{chat.leftOut === 1 ? ' was' : 's were'} left out. The newest ones are kept.
                  </p>
                )}
                <ol tabIndex={0} aria-label="Messages found" className="max-h-56 overflow-y-auto rounded-xl border border-sky-300/25 divide-y divide-sky-300/15">
                  {chat.messages.map((m) => (
                    <li key={m.id} className="px-3.5 py-2.5 text-sm">
                      <p className="text-[11px] text-sky-200/80">
                        <span className={m.sender === chosen ? 'font-bold text-[#5EEAD4]' : 'font-semibold text-sky-100'}>
                          {m.sender}{m.sender === chosen ? ' (client)' : ''}
                        </span>
                        {m.time && ` · ${m.time}`}
                      </p>
                      <p className="whitespace-pre-wrap break-words text-white">{m.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </div>

        <footer className="sticky bottom-0 px-5 py-4 bg-[#053349] border-t border-sky-300/25 flex flex-wrap items-center justify-end gap-2.5">
          <p className="text-xs text-sky-200/80 mr-auto">Only import chats you are allowed to share.</p>
          <button
            type="button"
            disabled={!chosen}
            onClick={() =>
              onAnalyse({
                kind: chat.kind,
                clientName: chosen,
                leftOut: chat.leftOut,
                messages: chat.messages.map((m) => ({ ...m, is_client: m.sender === chosen })),
              })
            }
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-xl glossy-btn cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {chat.messages.length > 0 && !chosen ? 'Choose the client first' : 'Analyse conversation'}
          </button>
        </footer>
      </section>
    </div>
  );
}
