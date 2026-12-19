// The project behind "Try the demo". The chat is invented. The findings were written by hand to match it,
// so the demo opens at once and does not use the Gemini quota.
const client = (id, time, text) => ({ id, sender: 'Meera', time, text, is_client: true });
const builder = (id, time, text) => ({ id, sender: 'You', time, text, is_client: false });

const messages = [
  client('m1', '14/12/26 10:02 am', 'Hi, I need a website for my tiffin service. Something modern.'),
  builder('m2', '14/12/26 10:05 am', 'Sure. Which pages do you want?'),
  client('m3', '14/12/26 10:11 am', 'Home, weekly menu and contact page. Budget ₹20,000 hai.'),
  client('m4', '14/12/26 10:12 am', 'Abhi orders WhatsApp pe lete hain, that is okay for now.'),
  builder('m5', '14/12/26 10:20 am', 'I can also add a blog if you like.'),
  client('m6', '15/12/26 6:40 pm', 'Customers should see the weekly menu and send the order on WhatsApp with one button.'),
  client('m7', '16/12/26 9:15 am', 'I talked to my brother. Ok make it ₹30,000 but it should work well on phone.'),
  client('m8', '16/12/26 9:16 am', 'Need it soon please.'),
];

const finding = (id, label, type, text, message_id, source_quote, decision_state = 'requested') => ({
  id: `demo-${id}`, label, type, text, message_id, source_quote, decision_state,
  origin: label === 'missing' ? 'rule' : 'ai', accepted: true, dismissed: false,
});

export const SAMPLE_NAME = 'Sample: Meera Tiffin website';
export const SAMPLE_CONVERSATION = { kind: 'whatsapp', clientName: 'Meera', leftOut: 0, messages };

export const SAMPLE_FINDINGS = [
  finding(1, 'confirmed', 'deliverable', 'A website for a tiffin service', 'm1', 'a website for my tiffin service'),
  finding(2, 'unclear', 'constraint', '"Modern" needs an example or a reference site', 'm1', 'modern'),
  finding(3, 'confirmed', 'pages', 'Home, weekly menu and contact page', 'm3', 'Home, weekly menu and contact page'),
  finding(4, 'confirmed', 'constraint', 'Orders are taken on WhatsApp today', 'm4', 'orders WhatsApp pe lete hain', 'current_practice'),
  finding(5, 'confirmed', 'feature', 'Customers see the weekly menu and send the order on WhatsApp with one button', 'm6',
    'send the order on WhatsApp with one button'),
  finding(6, 'confirmed', 'constraint', 'The website must work well on phones', 'm7', 'it should work well on phone'),
  finding(7, 'unclear', 'deadline', '"Soon" is not a date', 'm8', 'soon'),
  finding(8, 'missing', 'content_owner', 'Who provides the photos and menu text is not decided', null, null, 'undecided'),
  finding(9, 'missing', 'done_when', 'What counts as finished is not decided', null, null, 'undecided'),
];

export const SAMPLE_QUESTIONS = [
  'Which exact date should the website go live?',
  'Who will provide the food photos and the weekly menu text?',
  'What should be ready before you count the website as finished?',
].map((text, i) => ({ priority: i + 1, text, selected: true }));

export const SAMPLE_GUIDE = [
  'This is a sample project from an imported WhatsApp chat. Try these steps:',
  '1. In Findings, choose between the two budgets Meera gave.',
  '2. In Draft Brief, save the project and create a client link. Open it, answer a question and approve.',
  '3. Come back here. The reply arrives by itself in about 20 seconds.',
  '4. In Scope Guard, paste: "Please add online payment and change the contact page to a booking form".',
].join('\n');
