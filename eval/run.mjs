// BriefReady evaluation. Needs Node.js 20 or later, nothing to install.
//   node eval/run.mjs            runs all cases through the real AI functions, writes eval/results.md
//   node eval/run.mjs --no-ai    checks only the parts that work without AI, writes eval/results-no-ai.md
// The address and public key come from web/.env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseChat } from '../web/src/lib/parseChat.js';
import { detectConflicts, mergeConflicts } from '../web/src/lib/conflicts.js';

const here = (p) => new URL(p, import.meta.url);
const noAi = process.argv.includes('--no-ai');
const cases = JSON.parse(readFileSync(here('cases.json'), 'utf8'));
const pause = Number(process.env.EVAL_PAUSE_MS ?? 7000); // keeps inside the free Gemini limit per minute

function settings() {
  const env = {};
  for (const file of ['../web/.env', '../web/.env.local']) {
    try {
      for (const line of readFileSync(here(file), 'utf8').split('\n')) {
        const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\r]*)"?\s*$/);
        if (m && m[2]) env[m[1]] = m[2].trim();
      }
    } catch { /* the file is optional */ }
  }
  return {
    url: process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL,
    key: process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY,
  };
}
const { url, key } = settings();
if (!noAi && (!url || !key)) {
  console.error('Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to web/.env.local first.');
  process.exit(1);
}

const models = new Set();
async function call(name, body) {
  await new Promise((r) => setTimeout(r, pause));
  const res = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error([data.error || data.message || `HTTP ${res.status}`, data.reason].filter(Boolean).join(' '));
  if (data.model) models.add(data.model);
  return data;
}

const has = (a, b) => String(a ?? '').toLowerCase().includes(b.toLowerCase());
const scores = {};
function score(name, ok) {
  scores[name] ??= { ok: 0, all: 0 };
  scores[name].all += 1;
  if (ok) scores[name].ok += 1;
  return ok;
}

const rows = [];
function report(c, checked, problems) {
  rows.push({ id: c.id, title: c.title, language: c.language ?? '', source: c.source, checked, problems });
  console.log(`${checked ? (problems.length ? 'CHECK' : 'PASS ') : 'ERROR'} ${c.id} ${c.title}${problems.length ? `: ${problems.join('; ')}` : ''}`);
}

for (const c of cases.conversations) {
  const problems = [];
  const check = (name, ok, problem) => { if (!score(name, ok)) problems.push(problem); };
  const parsed = parseChat(c.chat.join('\n'));
  const messages = parsed.messages.map((m) => ({
    ...m, is_client: c.client_is_first ? m.sender === parsed.messages[0].sender : m.sender === c.client,
  }));
  if (c.messages) check('Messages read correctly', messages.length === c.messages, `read ${messages.length} messages, expected ${c.messages}`);
  else check('Messages read correctly', messages.length > 0 && messages.some((m) => m.is_client), 'the client was not found');

  let ai = { findings: [], conflicts: [] };
  if (!noAi) {
    try {
      ai = await call('analyze', { sourceText: messages.map((m) => m.text).join('\n'), messages });
    } catch (e) {
      report(c, false, [e.message]);
      continue;
    }
  }

  // The same merge the app uses: AI conflicts first, then the rule check.
  const conflicts = mergeConflicts(ai.conflicts, detectConflicts(messages)).map((x) => x.type);
  if (noAi) {
    for (const t of ['budget', 'deadline']) {
      check('Changed budgets and dates found without AI', conflicts.includes(t) === c.conflicts.includes(t),
        conflicts.includes(t) ? `false ${t} conflict` : `missed ${t} conflict`);
    }
  } else {
    for (const t of c.conflicts) check('Changed decisions found', conflicts.includes(t), `missed ${t} conflict`);
    const extra = conflicts.filter((t) => !c.conflicts.includes(t));
    check('No false conflicts', extra.length === 0, `false ${extra.join(', ')} conflict`);

    const confirmed = ai.findings.filter((f) => f.label === 'confirmed');
    const byId = new Map(messages.map((m) => [m.id, m]));
    for (const f of ai.findings.filter((x) => x.label !== 'missing')) {
      check('Quotes found word for word in the named message', !!f.source_quote && has(byId.get(f.message_id)?.text, f.source_quote),
        `quote not in message: "${f.source_quote}"`);
    }
    for (const f of confirmed) {
      check('Confirmed points that come from the client', byId.get(f.message_id)?.is_client, `confirmed from the builder: "${f.source_quote}"`);
    }
    for (const q of c.confirmed ?? []) {
      check('Expected confirmed points found', confirmed.some((f) => has(f.source_quote, q)), `did not confirm "${q}"`);
    }
    for (const q of c.unclear ?? []) {
      check('Vague words marked unclear', ai.findings.some((f) => f.label === 'unclear' && has(f.source_quote, q)) &&
        !confirmed.some((f) => f.source_quote.toLowerCase() === q.toLowerCase()), `did not mark "${q}" unclear`);
    }
    for (const t of c.not_confirmed ?? []) {
      check('Undecided points kept out of confirmed', !confirmed.some((f) => f.type === t), `wrongly confirmed ${t}`);
    }
    for (const q of c.not_confirmed_quotes ?? []) {
      check('Undecided points kept out of confirmed',
        !confirmed.some((f) => has(f.source_quote, q) && !['considering', 'undecided'].includes(f.decision_state)), `wrongly confirmed "${q}"`);
    }
  }
  report(c, true, problems);
}

if (!noAi) {
  for (const c of cases.scope) {
    const problems = [];
    const briefItems = c.brief.map((text, i) => ({ id: `b${i + 1}`, text }));
    let result;
    try {
      result = await call('scope-check', { briefItems, message: c.message });
      if (result.ai_status !== 'ok') throw new Error('AI was not available, so only the word check ran');
    } catch (e) {
      report(c, false, [e.message]);
      continue;
    }
    for (const x of c.expect) {
      const found = result.items.filter((i) => has(i.quote, x.quote));
      if (!score('Scope requests sorted correctly', found.some((i) => i.class === x.class))) {
        problems.push(`"${x.quote}" expected ${x.class}, got ${found.map((i) => i.class).join(', ') || 'nothing'}`);
      }
      if (x.line && !score('Matching brief line correct', found.some((i) => i.brief_item_id === `b${x.line}`))) {
        problems.push(`"${x.quote}" matched the wrong brief line`);
      }
    }
    report(c, true, problems);
  }
}

const real = rows.filter((r) => r.source === 'real').length;
const errors = rows.filter((r) => !r.checked).length;
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ');
const out = [
  `# Evaluation results${noAi ? ' (without AI)' : ''}`, '',
  `Run on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.${noAi ? ' Gemini was not called.' : ` Model used: ${[...models].join(', ') || 'not reported'}.`}`,
  `Cases: ${rows.length} (${real} real, ${rows.length - real} synthetic). Not checked because of an error: ${errors}.`, '',
  '| Measure | Correct | Total | Percent |', '| --- | --- | --- | --- |',
  ...Object.entries(scores).map(([n, s]) => `| ${n} | ${s.ok} | ${s.all} | ${Math.round((100 * s.ok) / s.all)}% |`), '',
  '| Case | Language | Source | Result | What went wrong |', '| --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.id} ${cell(r.title)} | ${r.language} | ${r.source} | ${!r.checked ? 'Error' : r.problems.length ? 'Check' : 'Pass'} | ${cell(r.problems.join('; '))} |`), '',
  'The team wrote the synthetic cases, so these numbers describe this test set and not every real client chat.', '',
];
const file = noAi ? 'results-no-ai.md' : 'results.md';
writeFileSync(here(file), out.join('\n'));
console.log(`\nSaved eval/${file}`);
if (errors) process.exitCode = 1;
