// Decides whether a reply settles a question (faults F2 and F4).
// checkAnswer('ASAP', 'deadline')          -> 'unclear'
// checkAnswer('20th December', 'deadline') -> 'confirmed'
export const VAGUE_WORDS = [
  'modern', 'simple', 'nice', 'clean', 'professional', 'beautiful', 'attractive',
  'user-friendly', 'user friendly', 'fast', 'quickly', 'quick', 'asap', 'soon', 'urgent',
  'cheap', 'affordable', 'flexible', 'maybe', 'good', 'best', 'premium', 'minimal',
  'sleek', 'basic', 'etc', 'something like', "like my friend's",
];

const NON_ANSWER =
  /^(y|ya|yes|yeah|yep|yup|ok|okay|sure|fine|no|nope|nah|na|none|nothing|idk|maybe|later|tbd|tbc|thanks|thank you|no idea|will tell later)$/;
const UNDECIDED =
  /\b(not sure|not yet|don'?t know|do not know|not decided|undecided|haven'?t decided|decide later|tell you later|will tell you|let you know|depends|as soon as possible|no \w+ yet|any ?time|whenever|up to you)\b/;

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
export const REAL_DATE = new RegExp(
  `\\b\\d{1,2}(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}\\b|\\b${MONTH}\\s+\\d{1,2}(st|nd|rd|th)?\\b|\\b\\d{1,2}[/.-]\\d{1,2}([/.-]\\d{2,4})?\\b|\\b\\d{4}-\\d{2}-\\d{2}\\b`
);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Good morning" is a greeting, not a vague requirement. */
export function vaguePattern(word, flags = 'i') {
  const tail = word === 'good' ? '(?!\\s+(?:morning|afternoon|evening|night|day))' : '';
  return new RegExp(`\\b${escape(word)}\\b${tail}`, flags);
}

export function findVagueWord(text) {
  return VAGUE_WORDS.find((w) => vaguePattern(w).test(text)) || null;
}

export function isNonAnswer(answer) {
  const a = (answer || '').trim().toLowerCase().replace(/’/g, "'").replace(/[.!?,\s]+$/, '');
  if (a.length < 3 && !/^\d+$/.test(a)) return true;
  if (/\?\s*$/.test((answer || '').trim())) return true; // the reply is itself a question
  return NON_ANSWER.test(a) || UNDECIDED.test(a);
}

// What a reply is about. The question decides first, because short replies ("Me", "5") say little.
const TOPICS = [
  ['deadline', /\b(deadline|launch|date|when|timeline|finish(?:ed)? by)\b/i],
  ['budget', /\bbudget\b|\bspend\b|\bhow much\b|₹/i],
  ['content_owner', /\b(who (?:will|can|should) (?:provide|supply|write|give|send)|photos?|images?|logo|copywriting|content)\b/i],
  ['hosting', /\b(hosting|domain|server)\b/i],
  ['done_when', /\b(sign[- ]?off|handover|accept(?:ed|ance)?|count(?:s)? as (?:done|finished|complete)|consider(?:ed)? (?:done|finished|complete)|definition of done)\b/i],
  ['pages', /\b(pages?|screens?|sections?)\b/i],
];
const topicOf = (text) => (TOPICS.find(([, pattern]) => pattern.test(text || '')) || [null])[0];

export function inferAnswerType(answer, question = '') {
  return topicOf(question) || topicOf(answer) || (REAL_DATE.test((answer || '').toLowerCase()) ? 'deadline' : 'feature');
}

export function checkAnswer(answer, type) {
  if (isNonAnswer(answer)) return 'unclear';
  const a = answer.toLowerCase();
  if (type === 'deadline' && !REAL_DATE.test(a)) return 'unclear';
  if (type === 'budget' && !/\d/.test(a)) return 'unclear';
  return findVagueWord(a) ? 'unclear' : 'confirmed';
}
