// Splits a WhatsApp export or an email thread into messages (I1.1, I1.2, I1.7).
// parseChat(text) -> { kind, messages: [{ id, sender, time, text }], skipped, leftOut }
export const MAX_CONVERSATION_CHARS = 20000;

// Android: 16/12/26, 9:30 am - Ravi: hello     iPhone: [16/12/26, 9:30:15 AM] Ravi: hello
const ANDROID = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),? (\d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]\.?m\.?)?) - (.*)$/i;
const IPHONE = /^\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),? (\d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]\.?m\.?)?)\] (.*)$/i;
const SKIP = /^(<media omitted>|(image|video|audio|sticker|gif|document|contact card) omitted|this message was deleted|you deleted this message|null)\.?$/i;

function parseWhatsApp(lines) {
  const messages = [];
  let skipped = 0;
  let current = null;
  for (const line of lines) {
    const m = line.match(ANDROID) || line.match(IPHONE);
    if (!m) {
      if (current) current.text += `\n${line}`; // the same message, next line
      continue;
    }
    const split = m[3].match(/^([^:]{1,60}): ?([\s\S]*)$/);
    if (!split) { // system line, such as "Messages are end-to-end encrypted"
      skipped += 1;
      current = null;
      continue;
    }
    current = { sender: split[1].trim(), time: `${m[1]} ${m[2]}`, text: split[2] };
    messages.push(current);
  }
  const kept = messages.filter((x) => x.text.trim() && !SKIP.test(x.text.trim()));
  return { messages: kept, skipped: skipped + messages.length - kept.length };
}

function parseEmail(lines) {
  const messages = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.replace(/^(>\s?)+/, '');
    const from = line.match(/^\*?From:\*?\s*(.+)$/i);
    const wrote = line.match(/^On (.+),\s*([^,]+?)\s+wrote:$/i);
    if (from || wrote) {
      const name = (from ? from[1] : wrote[2]).replace(/<[^>]*>/g, '').replace(/"/g, '').trim();
      current = { sender: name || 'Unknown', time: wrote ? wrote[1] : '', text: '' };
      messages.push(current);
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = { sender: 'Latest email', time: '', text: '' };
      messages.push(current);
    }
    const sent = line.match(/^\*?(?:Sent|Date):\*?\s*(.+)$/i);
    if (sent && !current.text.trim()) { current.time = sent[1]; continue; }
    if (/^\*?(To|Cc|Subject):/i.test(line) && !current.text.trim()) continue;
    current.text += `${line}\n`;
  }
  const kept = messages.filter((x) => x.text.trim());
  // A pasted thread is normally newest first; put the oldest first.
  return { messages: kept.reverse(), skipped: 0 };
}

export function parseChat(input) {
  const lines = (input || '')
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '') // invisible marks in exports
    .replace(/[\u202f\u00a0]/g, ' ')
    .split(/\r?\n/);
  let kind = 'unknown';
  let result = { messages: [], skipped: 0 };
  if (lines.some((l) => ANDROID.test(l) || IPHONE.test(l))) {
    kind = 'whatsapp';
    result = parseWhatsApp(lines);
  } else if (lines.some((l) => /^(>\s?)*\*?From:/i.test(l) || /^(>\s?)*On .+ wrote:$/i.test(l))) {
    kind = 'email';
    result = parseEmail(lines);
  }
  // Keep the newest whole messages that fit the limit
  let total = 0;
  let start = result.messages.length;
  while (start > 0 && total + result.messages[start - 1].text.length + 1 <= MAX_CONVERSATION_CHARS) {
    start -= 1;
    total += result.messages[start].text.length + 1; // +1 for the line break
  }
  return {
    kind,
    messages: result.messages.slice(start).map((m, i) => ({ id: `m${i + 1}`, ...m, text: m.text.trim() })),
    skipped: result.skipped,
    leftOut: start,
  };
}
