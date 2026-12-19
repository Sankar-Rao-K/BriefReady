// Run in web/: npm test     (no network or keys needed)
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkAnswer, inferAnswerType } from './answers.js';
import { applyConflicts, detectConflicts, mergeConflicts, resolveConflict } from './conflicts.js';
import { parseChat } from './parseChat.js';
import { SAMPLE_CONVERSATION, SAMPLE_FINDINGS } from './sampleProject.js';

test('vague replies never settle a question', () => {
  for (const [reply, type] of [
    ['ASAP', 'deadline'], ['next week', 'deadline'], ['depends', 'budget'], ['No budget yet', 'budget'],
    ['not sure', 'pages'], ['I’m not sure yet', 'pages'], ['thanks', 'feature'], ["haven't decided", 'hosting'],
    ['we will decide later', 'budget'], ['something modern', 'feature'], ['yes', 'pages'], ['what do you mean?', 'pages'],
  ]) assert.equal(checkAnswer(reply, type), 'unclear', reply);
});

test('real answers settle a question', () => {
  for (const [reply, type] of [
    ['20th December', 'deadline'], ['Dec 20', 'deadline'], ['20/12/2026', 'deadline'], ['25000', 'budget'],
    ['₹25k', 'budget'], ['Home, About and Contact', 'pages'], ['I will provide photos', 'content_owner'], ['GoDaddy', 'hosting'],
  ]) assert.equal(checkAnswer(reply, type), 'confirmed', reply);
});

test('the question decides what a short reply is about', () => {
  assert.equal(inferAnswerType('Me', 'Who will provide the photos?'), 'content_owner');
  assert.equal(inferAnswerType('maybe in may', 'What budget range do you have?'), 'budget');
  assert.equal(inferAnswerType('20th December', ''), 'deadline');
});

test('Android export: multi-line messages stay together, system and media lines are skipped', () => {
  const r = parseChat(
    '16/12/26, 9:00\u202fam - Messages and calls are end-to-end encrypted.\n' +
    '16/12/26, 9:30\u202fam - Ravi: Budget ₹20,000 hai\nhome page chahiye\n' +
    '16/12/26, 9:31 am - Dev: ok: noted\n16/12/26, 9:32 am - Ravi: <Media omitted>'
  );
  assert.deepEqual(r.messages.map((m) => [m.id, m.sender, m.text]),
    [['m1', 'Ravi', 'Budget ₹20,000 hai\nhome page chahiye'], ['m2', 'Dev', 'ok: noted']]);
  assert.equal(r.skipped, 2);
});

test('iPhone export and email thread', () => {
  const phone = parseChat('\u200e[16/12/26, 9:30:15\u202fAM] Ravi: Need site\n[16/12/26, 9:32:00 AM] Dev: sure');
  assert.deepEqual(phone.messages.map((m) => m.sender), ['Ravi', 'Dev']);
  const mail = parseChat('Make it 5 pages.\n\nOn Tue, 16 Dec 2026 at 10:00, Ravi Kumar <r@x.in> wrote:\n> Need a website.');
  assert.deepEqual(mail.messages.map((m) => m.text), ['Need a website.', 'Make it 5 pages.']);
});

test('text that is not a chat, and a chat that is too long', () => {
  assert.equal(parseChat('two eggs and flour').messages.length, 0);
  const long = parseChat(Array.from({ length: 60 }, (_, i) => `16/12/26, 9:30 am - R: ${i} ${'x'.repeat(990)}`).join('\n'));
  assert.ok(long.leftOut > 0 && long.messages.at(-1).text.startsWith('59 '));
});

const say = (id, text, is_client = true) => ({ id, text, is_client });

test('a changed budget is a conflict; the builder, unit prices and repeats are not', () => {
  const [c] = detectConflicts([say('m1', 'Budget ₹20,000 hai'), say('m2', 'ok make it 30k')]);
  assert.deepEqual([c.type, c.earlier.quote, c.latest.quote], ['budget', '₹20,000', '30k']);
  assert.deepEqual(detectConflicts([say('m1', 'Budget ₹20,000'), say('m2', 'I charge ₹40,000', false)]), []);
  assert.deepEqual(detectConflicts([say('m1', 'Budget ₹20,000'), say('m2', 'cake is ₹1,200 per kg')]), []);
  assert.deepEqual(detectConflicts([say('m1', 'Budget ₹20,000'), say('m2', 'yes 20k only')]), []);
});

test('a changed deadline is a conflict, also when the date is written another way', () => {
  assert.equal(detectConflicts([say('m1', 'launch by 20 January'), say('m2', 'need it 5 Feb')])[0].type, 'deadline');
  assert.deepEqual(detectConflicts([say('m1', 'launch by 20th January'), say('m2', 'ready by Jan 20')]), []);
});

test('an open conflict keeps both values out of the brief until the user chooses', () => {
  const conflicts = mergeConflicts([], detectConflicts(SAMPLE_CONVERSATION.messages));
  const open = applyConflicts(SAMPLE_FINDINGS, conflicts);
  assert.equal(open.filter((f) => f.type === 'budget' && f.label === 'confirmed').length, 0);
  const done = resolveConflict(open, conflicts[0], 'latest').filter((f) => f.type === 'budget');
  assert.deepEqual(done.map((f) => [f.label, f.source_quote]), [['confirmed', '₹30,000']]);
  assert.equal(resolveConflict(done, conflicts[0], null)[0].label, 'unclear');
});

test('every quote in the demo project is really in its message', () => {
  for (const f of SAMPLE_FINDINGS.filter((x) => x.source_quote)) {
    const m = SAMPLE_CONVERSATION.messages.find((x) => x.id === f.message_id);
    assert.ok(m.is_client && m.text.includes(f.source_quote), f.text);
  }
});
