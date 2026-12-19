import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  FolderOpen,
  History,
  Link2,
  ListChecks,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Upload,
  User,
  Briefcase,
  X,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import AmbientStarfield from './components/AmbientStarfield.jsx';
import AccountModal from './components/AccountModal.jsx';
import DemoButton from './components/DemoButton.jsx';
import ImportChat from './components/ImportChat.jsx';
import { ConflictCards, ConversationSource } from './components/ConversationView.jsx';
import ShareLinkPanel from './components/ShareLinkPanel.jsx';
import ScopeGuard from './components/ScopeGuard.jsx';
import { checkAnswer, inferAnswerType, isNonAnswer, vaguePattern, VAGUE_WORDS } from './lib/answers.js';
import { callFunction, loadBriefVersion, takeClientReplies } from './lib/api.js';
import { applyConflicts, detectConflicts, mergeConflicts, resolveConflict } from './lib/conflicts.js';
import { parseChat } from './lib/parseChat.js';
import { getCurrentUser, MAX_REQUEST_CHARS, saveProject } from './lib/projects.js';
import {
  SAMPLE_CONVERSATION, SAMPLE_FINDINGS, SAMPLE_GUIDE, SAMPLE_NAME, SAMPLE_QUESTIONS,
} from './lib/sampleProject.js';

// ============================================================================
// Constants & Domain Configuration (Strictly Indian Rupees ₹)
// ============================================================================

const STORAGE_KEY = 'briefready_session_v1';

const STREAMS = [
  'Web/App Dev',
  'UI/UX & Design',
  'Video & Content',
  'Marketing & Branding',
  'AI/Data',
  'General',
];

const BRIEFREADY_LOGO_SRC =
  '/assets/brand/logo.jpeg';

function BrandMark({ size = 'md' }) {
  const dimClass =
    size === 'sm'
      ? 'w-9 h-7 rounded-lg p-0.5'
      : size === 'lg'
      ? 'w-16 h-12 rounded-2xl p-1'
      : 'w-12 h-9 sm:w-13 sm:h-10 rounded-xl p-0.5';
  return (
    <span
      className={`${dimClass} logo-emblem-shell inline-flex items-center justify-center shrink-0`}
    >
      <img
        src={BRIEFREADY_LOGO_SRC}
        alt="BriefReady logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain logo-blend-img"
      />
    </span>
  );
}

const HERO_ROTATING_KEYWORDS = [
  'traceable briefs',
  'clear ₹ scopes',
  'final PRDs',
];

const SAMPLE_FREELANCER_REQUEST =
  'Hi, need a nice website for my bakery. Customers should be able to order online and I need it ASAP. Budget is around ₹25,000 and we currently take orders on WhatsApp.';

const SAMPLE_CLIENT_IDEA =
  'I want a clean landing page for my home-chef tiffin service in Pune. People should see the weekly menu and subscribe easily. Hoping to launch soon within ₹20,000, right now we share menu photos on Instagram.';

const VAGUE_TERMS = VAGUE_WORDS;

const RELATIVE_DATES = [
  'next week',
  'soon',
  'ASAP',
  'this week',
  'urgent',
  'by month end',
  'as soon as possible',
];

// High-contrast semantic markers calibrated for Cosmic-Blue Frosted Glass surfaces
const FINDING_LABELS = {
  confirmed: {
    text: 'Confirmed',
    tone: 'text-[#5EEAD4]',
    highlight: 'bg-teal-500/25 text-teal-100 ring-1 ring-teal-400/60',
    activeHighlight: 'bg-teal-400/40 text-white ring-2 ring-teal-300',
  },
  unclear: {
    text: 'Unclear',
    tone: 'text-[#FCD34D]',
    highlight: 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/60',
    activeHighlight: 'bg-amber-400/40 text-white ring-2 ring-amber-300',
  },
  missing: {
    text: 'Missing',
    tone: 'text-[#FCA5A5]',
    highlight: 'bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/60',
    activeHighlight: 'bg-rose-400/40 text-white ring-2 ring-rose-300',
  },
};

const TYPE_DISPLAY = {
  deliverable: 'Deliverable',
  pages: 'Pages & Structure',
  feature: 'Core Feature',
  constraint: 'Constraint / Context',
  content_owner: 'Content Owner',
  deadline: 'Deadline',
  budget: 'Budget (₹)',
  hosting: 'Hosting & Domain',
  done_when: 'Definition of Done',
};

// Confirmed-only 9-field structured brief schema (matches BriefReady Round 1 Plan & Guide)
const BRIEF_FIELDS = [
  { label: 'Project type', types: ['deliverable'] },
  { label: 'Pages', types: ['pages'] },
  { label: 'Features', types: ['feature'] },
  { label: 'Deadline', types: ['deadline', 'date'] },
  { label: 'Constraints', types: ['constraint'] },
  { label: 'Content provider', types: ['content_owner', 'responsibility'] },
  { label: 'Budget', types: ['budget'] },
  { label: 'Hosting and domain', types: ['hosting'] },
  { label: 'Done when', types: ['done_when', 'definition_of_done'] },
];

const DECISION_STATE_DISPLAY = {
  requested: 'Requested',
  current_practice: 'Current Practice',
  considering: 'Considering',
  undecided: 'Undecided',
};

const SCRATCH_QUESTIONS = {
  goal: {
    key: 'goal',
    multi: true,
    prompt: 'What outcomes do you want from this project?',
    optionsByStream: {
      'Web/App Dev': [
        'Launch a business website to get leads',
        'Sell products or accept online orders',
        'Build a booking or appointment portal',
        'Create a custom web or mobile app MVP',
      ],
      'UI/UX & Design': [
        'Design a new website or mobile app UI',
        'Redesign an existing product to improve usability',
        'Create clickable wireframes & prototype for pitching',
        'Build a reusable design system & component kit',
      ],
      'Video & Content': [
        'Produce short-form reels / promotional videos',
        'Create a product explainer or demo video',
        'Edit YouTube or podcast episodes regularly',
        'Write website copy & launch content',
      ],
      'Marketing & Branding': [
        'Create a complete brand identity (logo, colours, typography)',
        'Run paid ad campaigns for local or online leads',
        'Set up social media launch calendar & creatives',
        'Improve Google search ranking (SEO) & visibility',
      ],
      'AI/Data': [
        'Automate repetitive customer support or workflows',
        'Build a reporting dashboard from existing spreadsheets',
        'Create an AI-assisted search or document tool',
        'Clean and organize business data for analytics',
      ],
      General: [
        'Launch a new digital offering from scratch',
        'Upgrade an existing manual workflow',
        'Prepare assets for a product or business launch',
        'Get expert scoping before hiring a specialist',
      ],
    },
  },
  deliverables: {
    key: 'deliverables',
    multi: true,
    prompt: 'Which core deliverables or features do you definitely need?',
    optionsByStream: {
      'Web/App Dev': [
        '4–5 core pages (Home, About, Offerings, Contact)',
        'Online catalogue with cart & UPI/card checkout',
        'Admin dashboard to manage items & orders',
        'Lead capture form connected to WhatsApp or email',
      ],
      'UI/UX & Design': [
        'User flows + low-fidelity wireframes',
        'High-fidelity responsive Figma screens (desktop + mobile)',
        'Interactive clickable prototype',
        'Developer handoff specs & style guide',
      ],
      'Video & Content': [
        '4–6 edited vertical reels with captions',
        '1 main 60–90 second explainer video',
        'Scriptwriting + voiceover direction',
        'Thumbnail pack & platform cutdowns',
      ],
      'Marketing & Branding': [
        'Logo suite + brand colour & font guidelines',
        'Social media templates & launch posts',
        'Meta / Google Ads setup & landing copy',
        'Packaging or print-ready collateral',
      ],
      'AI/Data': [
        'Working prototype integrated with current tools',
        'Automated data pipeline & summary dashboard',
        'Evaluation test set & accuracy checklist',
        'Documentation & team handover walkthrough',
      ],
      General: [
        'Clear project plan & milestone breakdown',
        'Primary client-facing deliverable',
        'Source files & editable handover assets',
        'Launch support & basic training',
      ],
    },
  },
  budget: {
    key: 'budget',
    prompt: 'What budget range in Indian Rupees (₹) are you planning for?',
    options: [
      'Under ₹15,000',
      '₹15,000 – ₹30,000',
      '₹30,000 – ₹75,000',
      '₹75,000+',
    ],
  },
  timeline: {
    key: 'timeline',
    prompt: 'When do you ideally need this delivered?',
    options: [
      'Within 2 weeks',
      'Within 1 month',
      '1 – 3 months',
      'Flexible, quality matters more than speed',
    ],
  },
  contentOwner: {
    key: 'contentOwner',
    multi: true,
    prompt: 'Who will provide the text, images, product details, or logo?',
    options: [
      'I already have all text, photos, and logo ready',
      'I have rough notes and photos, need polish',
      'I need the freelancer to create copy and visuals',
    ],
  },
  currentPractice: {
    key: 'currentPractice',
    multi: true,
    prompt: 'How do you currently handle this workflow today (if at all)?',
    options: [
      'We currently manage everything on WhatsApp & phone calls',
      'We currently use spreadsheets or manual notebooks',
      'We have an older website or social page already',
      'Brand new business — no existing workflow yet',
    ],
  },
};

const SCRATCH_STEP_ORDER = [
  'goal',
  'deliverables',
  'budget',
  'timeline',
  'contentOwner',
  'currentPractice',
];

// ============================================================================
// UTF-8 Safe URL-Hash Codec (#brief=<encoded-json> & #progress=<encoded-json>)
// ============================================================================

function encodeBriefToHash(payload, prefix = 'brief') {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `#${prefix}=${base64}`;
}

function decodeBriefFromHash(hash) {
  try {
    if (!hash) return null;
    let hashMode = null;
    let encoded = '';
    if (hash.startsWith('#progress=')) {
      hashMode = 'progress';
      encoded = hash.slice('#progress='.length).trim();
    } else if (hash.startsWith('#brief=')) {
      hashMode = 'brief';
      encoded = hash.slice('#brief='.length).trim();
    } else {
      return null;
    }
    if (!encoded) return null;
    const padded =
      encoded.replace(/-/g, '+').replace(/_/g, '/') +
      '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...parsed, _hashMode: hashMode };
  } catch {
    return null;
  }
}

// ============================================================================
// Stream Auto-Detection & Deterministic Rule Engine + Exact Quote Validation
// ============================================================================

function detectStream(text) {
  const lower = (text || '').toLowerCase();
  const scores = {
    'Web/App Dev': 0,
    'UI/UX & Design': 0,
    'Video & Content': 0,
    'Marketing & Branding': 0,
    'AI/Data': 0,
    General: 0,
  };

  const rules = {
    'Web/App Dev': [
      'website',
      'web app',
      'mobile app',
      'order online',
      'ecommerce',
      'e-commerce',
      'checkout',
      'landing page',
      'portal',
      'shopify',
      'wordpress',
      'react',
      'android',
      'ios',
      'booking',
      'cart',
      'upi',
    ],
    'UI/UX & Design': [
      'ui/ux',
      'ui ',
      'ux ',
      'figma',
      'wireframe',
      'prototype',
      'redesign',
      'design system',
      'interface',
      'mockup',
    ],
    'Video & Content': [
      'video',
      'reel',
      'reels',
      'youtube',
      'podcast',
      'editing',
      'script',
      'copywriting',
      'blog',
      'explainer',
      'animation',
    ],
    'Marketing & Branding': [
      'brand',
      'branding',
      'logo',
      'seo',
      'meta ads',
      'google ads',
      'marketing',
      'social media',
      'instagram',
      'campaign',
      'packaging',
    ],
    'AI/Data': [
      'ai',
      'chatbot',
      'automation',
      'dashboard',
      'analytics',
      'data',
      'machine learning',
      'llm',
      'scrape',
      'spreadsheet',
    ],
  };

  Object.entries(rules).forEach(([stream, keywords]) => {
    keywords.forEach((kw) => {
      if (lower.includes(kw)) {
        scores[stream] += 1;
      }
    });
  });

  let bestStream = 'General';
  let bestScore = 0;
  Object.entries(scores).forEach(([stream, score]) => {
    if (score > bestScore) {
      bestScore = score;
      bestStream = stream;
    }
  });

  return bestStream;
}

function findExactVerbatimQuote(sourceText, candidate) {
  if (!sourceText || !candidate || typeof candidate !== 'string') return null;
  let trimmed = candidate.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  if (!trimmed) return null;

  const exactIdx = sourceText.indexOf(trimmed);
  if (exactIdx !== -1) {
    return sourceText.slice(exactIdx, exactIdx + trimmed.length);
  }

  const lowerIdx = sourceText.toLowerCase().indexOf(trimmed.toLowerCase());
  if (lowerIdx !== -1) {
    return sourceText.slice(lowerIdx, lowerIdx + trimmed.length);
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const flexPattern = new RegExp(words.map(escapeRegExp).join('\\s+'), 'i');
    const flexMatch = flexPattern.exec(sourceText);
    if (flexMatch) {
      return flexMatch[0];
    }
  }

  return null;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function runDeterministicPreScan(sourceText, stream) {
  const text = (sourceText || '').trim();
  const findings = [];
  const questions = [];
  let idCounter = 1;

  const nextId = () => `rule-${idCounter++}`;

  // 1. Detect current practices (MUST NOT be tagged as requested features)
  const currentPracticePatterns = [
    /\b(?:we\s+)?currently\s+[^.!?\n,;]+/gi,
    /\bright\s+now\s+we\s+[^.!?\n,;]+/gi,
    /\bat\s+present\s+we\s+[^.!?\n,;]+/gi,
    /\bwe\s+(?:take|receive|manage|handle|track)\s+[^.!?\n,;]+(?:whatsapp|phone|excel|sheets|instagram|notebook|manually)[^.!?\n,;]*/gi,
  ];

  const matchedPracticeSpans = [];
  currentPracticePatterns.forEach((regex) => {
    let match;
    while ((match = regex.exec(text)) !== null) {
      const exactQuote = match[0].trim();
      if (
        exactQuote.length > 6 &&
        !matchedPracticeSpans.some(
          (s) => s.includes(exactQuote) || exactQuote.includes(s)
        )
      ) {
        matchedPracticeSpans.push(exactQuote);
        findings.push({
          id: nextId(),
          label: 'confirmed',
          type: 'constraint',
          text: `Existing workflow noted ("${exactQuote}") — treated as current practice, not automatically a requested feature.`,
          source_quote: exactQuote,
          decision_state: 'current_practice',
          origin: 'rule',
          accepted: true,
        });
      }
    }
  });

  // 2. Detect explicit ₹ budget mentions
  const budgetRegex =
    /(?:budget(?:\s+is)?(?:\s+around|\s+of)?\s*)?(?:₹\s?\d[\d,]*(?:\s?[–-]\s?₹?\s?\d[\d,]*|\+)?|rs\.?\s?\d[\d,]*|inr\s?\d[\d,]*|under\s+₹\s?\d[\d,]*)/gi;
  let budgetFound = false;
  let budgetMatch;
  while ((budgetMatch = budgetRegex.exec(text)) !== null) {
    const exactQuote = budgetMatch[0].trim();
    if (exactQuote) {
      budgetFound = true;
      const isApproximate = /around|approx|about|maybe|roughly/i.test(exactQuote);
      findings.push({
        id: nextId(),
        label: isApproximate ? 'unclear' : 'confirmed',
        type: 'budget',
        text: isApproximate
          ? `Approximate budget mentioned (${exactQuote}) — confirm whether this is a hard cap or flexible ceiling in ₹.`
          : `Stated budget range: ${exactQuote}.`,
        source_quote: exactQuote,
        decision_state: isApproximate ? 'considering' : 'requested',
        origin: 'rule',
        accepted: true,
      });
      break;
    }
  }

  // 3. Detect explicit deliverables & core features directly quoted
  const deliverablePatterns = [
    /\b(?:a\s+)?(?:[\w-]+\s+)?(?:website|landing page|web app|mobile app|e-?commerce store|online store|portfolio|dashboard|logo|brand identity|explainer video|reels?|prototype|wireframes?)(?:\s+for\s+(?:my|our)\s+[\w\s'-]{2,28})?/gi,
  ];
  let deliverableFound = false;
  const seenDeliverables = new Set();
  deliverablePatterns.forEach((regex) => {
    let m;
    while ((m = regex.exec(text)) !== null) {
      const exactQuote = m[0].trim().replace(/[.,;:]+$/, '');
      if (exactQuote.length >= 4 && !seenDeliverables.has(exactQuote.toLowerCase())) {
        seenDeliverables.add(exactQuote.toLowerCase());
        deliverableFound = true;
        findings.push({
          id: nextId(),
          label: 'confirmed',
          type: 'deliverable',
          text: exactQuote[0].toUpperCase() + exactQuote.slice(1),
          source_quote: exactQuote,
          decision_state: 'requested',
          origin: 'rule',
          accepted: true,
        });
      }
    }
  });

  const featurePatterns = [
    /\b(?:order online|online ordering|book appointments?|subscribe(?:\s+easily)?|weekly menu|cart|checkout|upi(?:\s+payments?)?|payment gateway|admin panel|login|search|whatsapp notifications?|contact form|lead capture)/gi,
  ];
  let featureFound = false;
  const seenFeatures = new Set();
  featurePatterns.forEach((regex) => {
    let m;
    while ((m = regex.exec(text)) !== null) {
      const exactQuote = m[0].trim();
      const overlapsPractice = matchedPracticeSpans.some((p) =>
        p.toLowerCase().includes(exactQuote.toLowerCase())
      );
      if (!overlapsPractice && !seenFeatures.has(exactQuote.toLowerCase())) {
        seenFeatures.add(exactQuote.toLowerCase());
        featureFound = true;
        findings.push({
          id: nextId(),
          label: 'confirmed',
          type: 'feature',
          text: exactQuote[0].toUpperCase() + exactQuote.slice(1),
          source_quote: exactQuote,
          decision_state: 'requested',
          origin: 'rule',
          accepted: true,
        });
      }
    }
  });

  // 4. Flag vague terms
  const flaggedTerms = new Set();
  VAGUE_TERMS.forEach((term) => {
    const regex = vaguePattern(term);
    const match = regex.exec(text);
    if (match && !flaggedTerms.has(term.toLowerCase())) {
      flaggedTerms.add(term.toLowerCase());
      const exactQuote = match[0];
      const isDateWord = ['asap', 'soon', 'urgent'].includes(term.toLowerCase());
      findings.push({
        id: nextId(),
        label: 'unclear',
        type: isDateWord ? 'deadline' : 'constraint',
        text: isDateWord
          ? `Relative urgency term "${exactQuote}" — needs a concrete target calendar date.`
          : `Subjective term "${exactQuote}" — define concrete examples or measurable criteria so expectations match.`,
        source_quote: exactQuote,
        decision_state: 'undecided',
        origin: 'rule',
        accepted: true,
      });
    }
  });

  // 5. Flag relative dates (avoiding duplicate ASAP)
  RELATIVE_DATES.forEach((phrase) => {
    if (flaggedTerms.has(phrase.toLowerCase())) return;
    const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'i');
    const match = regex.exec(text);
    if (match) {
      flaggedTerms.add(phrase.toLowerCase());
      const exactQuote = match[0];
      findings.push({
        id: nextId(),
        label: 'unclear',
        type: 'deadline',
        text: `Relative timeline "${exactQuote}" — replace with an exact launch or milestone date.`,
        source_quote: exactQuote,
        decision_state: 'undecided',
        origin: 'rule',
        accepted: true,
      });
    }
  });

  // 6. 7-Point Missing-Decision Checklist
  const lower = text.toLowerCase();

  const hasStructure =
    /\b(pages?|screens?|sections?|home|about|menu|catalogue|catalog|sitemap|flows?|modules?|episodes?)\b/i.test(
      lower
    );
  const hasContentOwner =
    /\b(content|copy|photos?|images?|logo|assets?|text ready|i will provide|client will provide|freelancer to create|write copy)\b/i.test(
      lower
    );
  const hasExactDeadline =
    /\b(\d{1,2}\s?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{4}-\d{2}-\d{2}|within\s+\d+\s+(?:days?|weeks?|months?)|\d+\s*[–-]\s*\d+\s+(?:days?|weeks?|months?))\b/i.test(
      lower
    );
  const hasHostingPlatform =
    /\b(domain|hosting|shopify|wordpress|webflow|wix|vercel|netlify|ios|android|figma|youtube|instagram|meta ads|google ads|aws|play store)\b/i.test(
      lower
    );
  const hasDoneWhen =
    /\b(definition of done|acceptance criteria|launch criteria|handover|sign[- ]?off|live on domain|tested and deployed)\b/i.test(
      lower
    );

  if (!hasStructure) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'pages',
      text: `Pages / structure not specified for ${stream} (exact sections, screens, or deliverables count).`,
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 1,
      text: `Which exact pages, screens, or core deliverable items should be included in the initial ${stream} scope?`,
    });
  }

  if (!featureFound && !deliverableFound) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'feature',
      text: 'Core features and user actions are not explicitly listed yet.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 1,
      text: 'What are the 2–3 must-have features customers or users must be able to complete on day one?',
    });
  }

  if (!hasContentOwner) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'content_owner',
      text: 'Content owner not decided — unclear who provides text copy, product images, and logo assets.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 2,
      text: 'Who will supply the final copy, photos/images, and logo — are they ready or part of this project?',
    });
  }

  if (!hasExactDeadline) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'deadline',
      text: 'No exact calendar deadline or concrete delivery window stated.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 2,
      text: 'What is the exact target launch date, and are there any fixed external events driving it?',
    });
  }

  if (!budgetFound) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'budget',
      text: 'No budget range in ₹ specified yet.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 1,
      text: 'What budget range in Indian Rupees (₹) is allocated for this project (e.g., ₹15,000 – ₹30,000)?',
    });
  }

  if (!hasHostingPlatform) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'hosting',
      text: 'Hosting, domain, or target platform preferences are not specified.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 3,
      text: 'Do you already own a domain/hosting or prefer a specific platform (e.g., custom site, Shopify, WordPress, Figma)?',
    });
  }

  if (!hasDoneWhen) {
    findings.push({
      id: nextId(),
      label: 'missing',
      type: 'done_when',
      text: 'Definition of Done is missing — unclear what constitutes final handover and sign-off.',
      source_quote: null,
      decision_state: 'undecided',
      origin: 'rule',
      accepted: true,
    });
    questions.push({
      priority: 4,
      text: 'What concrete milestone marks this project "done" (e.g., live on your domain with 1 test order completed)?',
    });
  }

  if (matchedPracticeSpans.length > 0) {
    questions.unshift({
      priority: 1,
      text: `You noted "${matchedPracticeSpans[0]}" as your current workflow — should the new solution replace it completely or continue integrating with it?`,
    });
  }

  const normalizedQuestions = questions
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 6)
    .map((q, idx) => ({ priority: idx + 1, text: q.text, selected: true }));

  return { findings, questions: normalizedQuestions };
}

function validateAndMergeFindings(sourceText, ruleFindings, aiFindings, messages = null) {
  const validLabels = new Set(['confirmed', 'unclear', 'missing']);
  const validTypes = new Set([
    'deliverable',
    'pages',
    'feature',
    'constraint',
    'content_owner',
    'deadline',
    'budget',
    'hosting',
    'done_when',
  ]);
  const validStates = new Set([
    'requested',
    'current_practice',
    'considering',
    'undecided',
  ]);

  let rejectedQuoteCount = 0;
  const validatedAi = [];

  (Array.isArray(aiFindings) ? aiFindings : []).forEach((item, idx) => {
    if (!item || typeof item.text !== 'string' || !item.text.trim()) return;
    const label = validLabels.has(item.label) ? item.label : 'unclear';
    const type = validTypes.has(item.type) ? item.type : 'constraint';
    const decisionState = validStates.has(item.decision_state)
      ? item.decision_state
      : label === 'missing'
      ? 'undecided'
      : 'requested';

    if (label === 'confirmed' || label === 'unclear') {
      const inMessage = messages ? messages.find((m) => m.id === item.message_id) : null;
      const verbatim =
        messages && !inMessage
          ? null
          : findExactVerbatimQuote(inMessage ? inMessage.text : sourceText, item.source_quote);
      if (!verbatim) {
        rejectedQuoteCount += 1;
        return;
      }
      validatedAi.push({
        id: `ai-${idx + 1}-${Date.now()}`,
        label,
        type,
        text: item.text.trim(),
        source_quote: verbatim,
        ...(inMessage ? { message_id: inMessage.id } : {}),
        decision_state: decisionState,
        origin: 'ai',
        // Human oversight: AI suggestions remain visibly tagged until explicitly accepted
        accepted: false,
        dismissed: false,
      });
    } else {
      validatedAi.push({
        id: `ai-${idx + 1}-${Date.now()}`,
        label: 'missing',
        type,
        text: item.text.trim(),
        source_quote: null,
        decision_state: 'undecided',
        origin: 'ai',
        accepted: false,
        dismissed: false,
      });
    }
  });

  const aiConfirmedTypes = new Set(
    validatedAi.filter((a) => a.label === 'confirmed').map((a) => a.type)
  );
  const aiHasAnyDeliverableOrFeature =
    aiConfirmedTypes.has('deliverable') ||
    aiConfirmedTypes.has('feature') ||
    aiConfirmedTypes.has('pages');

  const merged = ruleFindings
    .filter((rf) => {
      if (rf.label !== 'missing') return true;
      if (aiConfirmedTypes.has(rf.type)) return false;
      if (rf.type === 'feature' && aiHasAnyDeliverableOrFeature) return false;
      return true;
    })
    .map((rf) => ({
      ...rf,
      dismissed: false,
    }));

  validatedAi.forEach((aiItem) => {
    if (aiItem.label === 'missing') {
      const existingMissingIdx = merged.findIndex(
        (m) => m.label === 'missing' && m.type === aiItem.type
      );
      if (existingMissingIdx !== -1) {
        merged[existingMissingIdx] = aiItem;
      } else {
        merged.push(aiItem);
      }
      return;
    }

    const aiQuoteLower = (aiItem.source_quote || '').toLowerCase();
    // Found by both the rule scan and the AI: the quotes are equal, or one contains the other.
    const duplicateIdx = merged.findIndex((m) => {
      if (!m.source_quote || m.type !== aiItem.type || m.message_id !== aiItem.message_id) return false;
      const ruleQuoteLower = m.source_quote.toLowerCase();
      return (
        ruleQuoteLower === aiQuoteLower ||
        (m.origin === 'rule' &&
          (ruleQuoteLower.includes(aiQuoteLower) || aiQuoteLower.includes(ruleQuoteLower)))
      );
    });

    if (duplicateIdx !== -1) {
      if (merged[duplicateIdx].decision_state === 'current_practice') {
        return;
      }
      merged[duplicateIdx] = {
        ...merged[duplicateIdx],
        text: aiItem.text,
        label: aiItem.label,
        source_quote: aiItem.source_quote,
        origin: 'ai',
        accepted: false,
      };
    } else {
      merged.push(aiItem);
    }
  });

  return { merged, rejectedQuoteCount };
}

// ============================================================================
// Confirmed-Only Structured Brief Builder & Re-Analysis Helper (M2, M5, M6, M7)
// ============================================================================

/** A reply becomes Confirmed only if it really settles the question (faults F2 and F4). */
function buildAnswerFinding(answer, questionText, type) {
  const settled = checkAnswer(answer, type) === 'confirmed';
  const question = (questionText || '').replace(/\s+/g, ' ').trim();
  return {
    settled,
    finding: {
      id: `user-${Date.now()}`,
      label: settled ? 'confirmed' : 'unclear',
      type,
      text: settled
        ? answer
        : `Reply "${answer}"${question ? ` to: ${question}` : ''} (still needs a clear answer)`,
      answer_to: question || null,
      source_quote: null,
      decision_state: settled ? 'requested' : 'undecided',
      origin: 'user',
      accepted: true,
      dismissed: false,
    },
  };
}

const isOpenQuestion = (q) => Boolean(q) && !q.answered;
/** Questions the chat should still ask. "Not sure" ones stay open for the client but are not repeated. */
const isAskable = (q) => isOpenQuestion(q) && !q.notSure && q.selected !== false && Boolean(q.text?.trim());

/** Confirmed brief lines, used as the agreed scope by the scope guard. */
function agreedLines(brief) {
  const lines = BRIEF_FIELDS
    .filter((field) => (brief?.fields?.[field.label] || '').trim())
    .map((field) => `${field.label}: ${brief.fields[field.label].trim()}`);
  const items = (brief?.checklist || [])
    .filter((c) => c?.confirmed && c.item?.trim())
    .map((c) => `Deliverable: ${c.item.trim()}`);
  return [...lines, ...items].map((text, i) => ({ id: `b${i + 1}`, text }));
}

const briefPrint = (brief, questions) =>
  JSON.stringify([brief.fields, brief.checklist, questions.filter(isAskableOrNotSure).map((q) => q.text)]);
const isAskableOrNotSure = (q) => isOpenQuestion(q) && q.selected !== false;

/** Adds client answers as new client messages, so their words can be quoted too. */
function withAnswerMessages(conversation, answers) {
  const added = answers.map((a, i) => ({
    id: `a${conversation.messages.length + i + 1}`,
    sender: conversation.clientName,
    time: a.question ? `answer to "${a.question.slice(0, 44)}"` : 'added later',
    text: a.answer,
    is_client: true,
  }));
  return { ...conversation, messages: [...conversation.messages, ...added] };
}

function isUsableFinding(f) {
  return !f.dismissed && f.decision_state !== 'current_practice';
}

function buildBriefFromFindings(findings) {
  const confirmed = (findings || []).filter(
    (f) => isUsableFinding(f) && f.label === 'confirmed'
  );
  const fields = {};
  BRIEF_FIELDS.forEach((field) => {
    const values = confirmed
      .filter((f) => field.types.includes(f.type))
      .map((f) => f.text);
    fields[field.label] = values.length > 0 ? values.join('; ') : null;
  });

  const checklist = (findings || [])
    .filter(
      (f) =>
        isUsableFinding(f) &&
        ['deliverable', 'feature', 'pages'].includes(f.type) &&
        f.label !== 'missing'
    )
    .map((f, idx) => ({
      id: `chk-${f.id || idx}`,
      item: f.text,
      confirmed: f.label === 'confirmed',
    }));

  return { fields, checklist };
}

function getBriefFieldSources(findings) {
  const out = {};
  BRIEF_FIELDS.forEach((field) => {
    out[field.label] = (findings || [])
      .filter(
        (f) =>
          isUsableFinding(f) &&
          f.label === 'confirmed' &&
          field.types.includes(f.type) &&
          f.source_quote
      )
      .map((f) => f.source_quote);
  });
  return out;
}

/** Brief fields that rest on something the builder typed, not on the client's words. */
function getBuilderAddedFields(findings) {
  return new Set(
    BRIEF_FIELDS.filter((field) =>
      (findings || []).some(
        (f) =>
          isUsableFinding(f) && f.label === 'confirmed' && field.types.includes(f.type) &&
          !f.source_quote && !f.answer_to
      )
    ).map((field) => field.label)
  );
}

function buildCombinedText(original, answers) {
  const lines = (answers || [])
    .filter((a) => a && a.answer && a.answer.trim() !== '')
    .map((a) => `Q: ${a.question}\nA: ${a.answer.trim()}`);
  if (lines.length === 0) return original;
  return `${original}\n\nClient answers:\n${lines.join('\n')}`;
}

// ============================================================================
// PRD Compilation & Export Formatters (Strictly ₹)
// ============================================================================

function compilePrdFromFindings({ stream, role, sourceText, findings, questions }) {
  const active = (findings || []).filter((f) => !f.dismissed);
  const confirmed = active.filter(
    (f) => f.label === 'confirmed' && f.decision_state !== 'current_practice'
  );
  const currentPractices = active.filter(
    (f) => f.decision_state === 'current_practice'
  );
  const unclear = active.filter((f) => f.label === 'unclear');
  const missing = active.filter((f) => f.label === 'missing');

  const deliverables = confirmed.filter(
    (f) => f.type === 'deliverable' || f.type === 'feature' || f.type === 'pages'
  );
  const budgetAndTimeline = active.filter(
    (f) => f.type === 'budget' || f.type === 'deadline' || f.type === 'hosting'
  );
  const contentAndConstraints = active.filter(
    (f) =>
      (f.type === 'content_owner' || f.type === 'constraint') &&
      f.decision_state !== 'current_practice'
  );
  const doneItems = active.filter((f) => f.type === 'done_when');

  const formatBullets = (list, fallback) =>
    list.length > 0
      ? list
          .map((item) => {
            const quoteNote = item.source_quote ? ` [Source: "${item.source_quote}"]` : '';
            return `- ${item.text}${quoteNote}`;
          })
          .join('\n')
      : fallback;

  return {
    projectTitle: `${stream || 'General'} Project Brief`,
    overview:
      confirmed.length > 0
        ? `Scoped ${stream || 'General'} engagement prepared for ${
            role === 'freelancer' ? 'client alignment & quotation' : 'freelancer handover'
          }. Grounded strictly in verified statements from the original request with zero invented assumptions.`
        : `Draft ${stream || 'General'} brief compiled from initial request. Resolve open items before final commitment.`,
    confirmedScope: formatBullets(
      deliverables,
      '- To be confirmed — clarify deliverables and core features with stakeholders.'
    ),
    currentVsTarget:
      currentPractices.length > 0
        ? [
            'Current Practices (Context — not automatically requested features):',
            ...currentPractices.map((c) => `- ${c.text}`),
          ].join('\n')
        : '- No existing workflow practices explicitly stated in the request.',
    constraintsAndBudget: formatBullets(
      [...budgetAndTimeline, ...contentAndConstraints],
      '- To be confirmed — budget (₹), exact deadline, content ownership, and hosting/domain.'
    ),
    openDecisions: formatBullets(
      [...unclear, ...missing],
      '- All core scoping decisions are currently confirmed.'
    ),
    definitionOfDone:
      doneItems.length > 0
        ? doneItems.map((d) => `- ${d.text}`).join('\n')
        : '- To be confirmed — define handover checklist and live sign-off criteria before kickoff.',
    openQuestionsCount: (questions || []).filter((q) => !q.answered).length,
    sourceExcerpt: (sourceText || '').trim(),
  };
}

function buildMarkdownExport({
  prd,
  brief,
  stream,
  findings,
  questions,
  approvalStatus = 'draft',
  approvalNote = '',
  briefVersion = 1,
}) {
  const active = (findings || []).filter((f) => !f.dismissed);
  const selectedQs = (questions || []).filter(
    (q) => q.selected !== false && !q.answered && q.text && q.text.trim() !== ''
  );
  const tbc = 'To be confirmed';
  const resolvedBrief = brief || buildBriefFromFindings(active);
  const fieldLines = Object.entries(resolvedBrief.fields || {}).map(
    ([k, v]) => `- **${k}:** ${v && v.trim() !== '' ? v : tbc}`
  );
  const checklistLines =
    resolvedBrief.checklist && resolvedBrief.checklist.length > 0
      ? resolvedBrief.checklist.map(
          (c) => `- [ ] ${c.item || tbc}${c.confirmed ? '' : ` (${tbc})`}`
        )
      : [`- [ ] Deliverables (${tbc})`];

  const statusLabel =
    approvalStatus === 'approved'
      ? `Approved (v${briefVersion})`
      : approvalStatus === 'changes_requested'
      ? `Changes Requested (v${briefVersion})`
      : `Draft (v${briefVersion})`;

  return [
    `# ${prd.projectTitle}`,
    '',
    `**Stream:** ${stream || 'General'} | **Currency:** INR (₹) | **Status:** ${statusLabel} | **Traceable Findings:** ${active.length}`,
    ...(approvalNote ? [`**Approval Note:** ${approvalNote}`] : []),
    '',
    '## Confirmed-Only Brief Details',
    ...fieldLines,
    '',
    '## Deliverables Checklist',
    ...checklistLines,
    '',
    '## 1. Overview',
    prd.overview,
    '',
    '## 2. Confirmed Deliverables & Core Features',
    prd.confirmedScope,
    '',
    '## 3. Current Workflow vs. Requested Scope',
    prd.currentVsTarget,
    '',
    '## 4. Budget (₹), Timeline & Constraints',
    prd.constraintsAndBudget,
    '',
    '## 5. Open Decisions & Risks (Unclear / Missing)',
    prd.openDecisions,
    '',
    '## 6. Definition of Done',
    prd.definitionOfDone,
    '',
    ...(selectedQs.length > 0
      ? [
          '## 7. Prioritized Questions for the Client',
          ...selectedQs.map((q, idx) => `${idx + 1}. ${q.text.trim()}`),
          '',
        ]
      : []),
    '---',
    '*Prepared with BriefReady — every confirmed item is traced directly to the source request. Unresolved items are marked "To be confirmed".*',
  ].join('\n');
}

function buildWhatsAppSummary({ prd, stream, findings, questions }) {
  const active = (findings || []).filter((f) => !f.dismissed);
  const confirmed = active.filter(
    (f) => f.label === 'confirmed' && f.decision_state !== 'current_practice'
  );
  const practices = active.filter(
    (f) => f.decision_state === 'current_practice'
  );
  const openQs = (questions || [])
    .filter((q) => q.selected !== false && !q.answered && q.text && q.text.trim() !== '')
    .slice(0, 6);

  return [
    `*${prd.projectTitle}* (${stream || 'General'})`,
    '',
    'Hi! Sharing a quick summary of what I understood from your request so we stay aligned before quoting:',
    '',
    '*Confirmed so far:*',
    ...(confirmed.length > 0
      ? confirmed.map((c) => `• ${c.text}`)
      : ['• Still confirming core deliverables & budget (₹).']),
    ...(practices.length > 0
      ? [
          '',
          '*Noted as current practice (not assumed as a new feature):*',
          ...practices.map((p) => `• ${p.source_quote || p.text}`),
        ]
      : []),
    ...(openQs.length > 0
      ? [
          '',
          '*Quick questions to lock scope & exact ₹ quote:*',
          ...openQs.map((q, idx) => `${idx + 1}. ${q.text.trim()}`),
        ]
      : []),
    '',
    'Let me know if anything above needs an edit!',
  ].join('\n');
}

function buildFollowUpQuestionsExport(questions) {
  const selectedQs = (questions || []).filter(
    (q) => q.selected !== false && !q.answered && q.text && q.text.trim() !== ''
  );
  if (selectedQs.length === 0) {
    return 'All selected scoping questions have been answered.';
  }
  return [
    'Hi! To lock down an accurate timeline and ₹ quote with zero guesswork, could you clarify these quick points?',
    '',
    ...selectedQs.map((q, idx) => `${idx + 1}. ${q.text.trim()}`),
  ].join('\n');
}

// ============================================================================
// Source Text Quote & Wavy Vague-Term Segmenter (Improvement 1 & 2)
// ============================================================================

function findVagueRanges(sourceText) {
  if (!sourceText) return [];
  const ranges = [];
  const patterns = [...VAGUE_TERMS, ...RELATIVE_DATES];
  patterns.forEach((term) => {
    const regex = vaguePattern(term, 'gi');
    let match = regex.exec(sourceText);
    while (match) {
      ranges.push({
        start: match.index,
        end: match.index + match[0].length,
        term: match[0],
      });
      match = regex.exec(sourceText);
    }
  });
  return ranges;
}

function buildHighlightedSegments(sourceText, findings) {
  if (!sourceText) return [];

  const quoteMatches = [];
  (findings || []).forEach((f) => {
    if (!f.source_quote || f.dismissed) return;
    const idx = sourceText.indexOf(f.source_quote);
    if (idx === -1) return;
    quoteMatches.push({
      start: idx,
      end: idx + f.source_quote.length,
      finding: f,
    });
  });

  const vagueRanges = findVagueRanges(sourceText);

  const cutSet = new Set([0, sourceText.length]);
  quoteMatches.forEach((m) => {
    if (m.start >= 0 && m.end <= sourceText.length && m.start < m.end) {
      cutSet.add(m.start);
      cutSet.add(m.end);
    }
  });
  vagueRanges.forEach((v) => {
    if (v.start >= 0 && v.end <= sourceText.length && v.start < v.end) {
      cutSet.add(v.start);
      cutSet.add(v.end);
    }
  });

  const points = [...cutSet].sort((a, b) => a - b);
  const segments = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const s = points[i];
    const e = points[i + 1];
    const text = sourceText.slice(s, e);
    const coveringQuotes = quoteMatches.filter((m) => m.start <= s && m.end >= e);
    const isVague = vagueRanges.some((v) => v.start <= s && v.end >= e);

    if (coveringQuotes.length > 0) {
      // Prefer the shortest/most specific quote if nested
      coveringQuotes.sort((a, b) => a.end - a.start - (b.end - b.start));
      const primary = coveringQuotes[0];
      segments.push({
        type: 'quote',
        text,
        finding: primary.finding,
        isVague,
        key: `q-${primary.finding.id}-${s}`,
      });
    } else if (isVague) {
      segments.push({
        type: 'vague',
        text,
        isVague: true,
        key: `v-${s}`,
      });
    } else {
      segments.push({
        type: 'text',
        text,
        isVague: false,
        key: `t-${s}`,
      });
    }
  }

  return segments;
}

// ============================================================================
// Bright Slate + Electric Cobalt Motion Primitives
// ============================================================================

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function WordRevealHeadline({ text, className = '' }) {
  const words = (text || '').split(' ');
  return (
    <h1 className={`word-reveal-group ${className}`}>
      {words.map((word, idx) => (
        <span key={idx} className="word-reveal mr-[0.26em] last:mr-0">
          {word}
        </span>
      ))}
    </h1>
  );
}

function RotatingHeroKeyword() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % HERO_ROTATING_KEYWORDS.length);
    }, 2900);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      key={index}
      className="keyword-rotate-in cobalt-shimmer-text font-semibold"
    >
      {HERO_ROTATING_KEYWORDS[index]}
    </span>
  );
}

const FUTURE_FEATURES = [
  'More Indian languages',
  'Team workspaces',
  'Email and WhatsApp reply alerts',
  'Estimates from past projects',
];

function FutureFeaturesScroller() {
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const dragStateRef = useRef({ active: false, startX: 0, scrollLeft: 0 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || prefersReducedMotion()) return undefined;

    let rafId = 0;
    let carry = 0;

    const tick = () => {
      if (!pausedRef.current && !dragStateRef.current.active && el) {
        carry += 0.48;
        if (carry >= 1) {
          const step = Math.floor(carry);
          carry -= step;
          el.scrollLeft += step;
          const half = el.scrollWidth / 2;
          if (half > 0 && el.scrollLeft >= half) {
            el.scrollLeft -= half;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  function scrollByAmount(delta) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  function handleWheel(e) {
    const el = trackRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  }

  function handleMouseDown(e) {
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
    setIsDragging(true);
  }

  function handleMouseMove(e) {
    if (!dragStateRef.current.active) return;
    const el = trackRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const delta = x - dragStateRef.current.startX;
    el.scrollLeft = dragStateRef.current.scrollLeft - delta * 1.3;
  }

  function stopDrag() {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      setIsDragging(false);
    }
  }

  const loopItems = [...FUTURE_FEATURES, ...FUTURE_FEATURES];

  return (
    <section
      aria-label="Upcoming future features"
      className="relative z-20 w-full border-b border-sky-300/25 glossy-bar"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        stopDrag();
        pausedRef.current = false;
      }}
    >
      <div className="w-full px-4 sm:px-8 lg:px-10 py-2.5 flex items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1.5 shrink-0 pr-2.5 border-r border-sky-300/25">
          <Sparkles className="w-3.5 h-3.5 text-sky-300" />
          <span className="text-[11px] font-semibold tracking-wide text-sky-100 whitespace-nowrap">
            Future Features
          </span>
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(-240)}
          aria-label="Scroll future features left"
          className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg crystal-btn shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={trackRef}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDrag}
          onTouchStart={() => {
            pausedRef.current = true;
          }}
          onTouchEnd={() => {
            pausedRef.current = false;
          }}
          className={`flex-1 min-w-0 overflow-x-auto future-scroll-track future-scroll-mask select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div className="flex items-center gap-2.5 w-max px-4 py-1">
            {loopItems.map((title, idx) => (
              <div
                key={`${title}-${idx}`}
                className="glossy-feature-tile px-4 py-1.5 rounded-xl whitespace-nowrap shrink-0"
              >
                <span className="relative z-10 text-xs font-semibold tracking-tight">
                  {title}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(240)}
          aria-label="Scroll future features right"
          className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg crystal-btn shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

const REVIEWS_STORAGE_KEY = 'briefready_reviews_v1';

const RATING_LABELS = {
  1: 'Needs work',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Loved it',
};

function UserReviewSection({ compact = false, defaultRole = '' }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewerName, setReviewerName] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [reviews, setReviews] = useState(() => {
    try {
      const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const activeRating = hoverRating || rating;

  function handleSubmitReview(e) {
    e.preventDefault();
    const cleanText = suggestion.trim();
    if (!cleanText && rating === 0) return;

    const entry = {
      id: `rev-${Date.now()}`,
      rating: rating || 5,
      name: reviewerName.trim() || (defaultRole === 'freelancer' ? 'Freelancer' : defaultRole === 'client' ? 'Client' : 'Guest'),
      text: cleanText || `Rated ${rating || 5} out of 5 stars.`,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
    };

    const next = [entry, ...reviews].slice(0, 12);
    setReviews(next);
    try {
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }

    setRating(0);
    setHoverRating(0);
    setReviewerName('');
    setSuggestion('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 4000);
  }

  return (
    <section
      aria-label="User review and suggestions"
      className={
        compact
          ? 'pt-4 mt-2 border-t border-sky-300/25 space-y-3'
          : 'w-full max-w-3xl mx-auto mt-8 pt-6 border-t border-sky-300/20'
      }
    >
      <div
        className={
          compact
            ? 'p-4 rounded-2xl glossy-surface border border-sky-300/30 space-y-3'
            : 'p-4 sm:p-6 rounded-2xl card-elevated border border-sky-300/30 space-y-4'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={
                compact
                  ? 'font-display text-sm font-bold text-white'
                  : 'font-display text-lg font-bold text-white'
              }
            >
              How was BriefReady? Share a review or suggestion
            </h2>
            <p className="text-xs text-sky-100/75 mt-0.5">
              Tell us what helped most or suggest a feature you want next.
            </p>
          </div>
          {activeRating > 0 && (
            <span className="font-mono-tabular text-xs font-semibold text-sky-200 whitespace-nowrap">
              {activeRating} / 5 · {RATING_LABELS[activeRating]}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmitReview} className="space-y-3">
          {/* Interactive 5-Star Rating */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Rate your experience from 1 to 5 stars">
            {[1, 2, 3, 4, 5].map((starVal) => {
              const filled = starVal <= activeRating;
              return (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setRating(starVal)}
                  onMouseEnter={() => setHoverRating(starVal)}
                  onMouseLeave={() => setHoverRating(0)}
                  aria-label={`Rate ${starVal} out of 5 stars — ${RATING_LABELS[starVal]}`}
                  aria-pressed={rating === starVal}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    filled
                      ? 'btn-cosmic-active scale-[1.03]'
                      : 'crystal-btn text-sky-200/70 hover:text-white'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 ${filled ? 'fill-[#7DD3FC] text-[#7DD3FC]' : ''}`}
                  />
                </button>
              );
            })}
            <span className="text-xs text-sky-100/80 ml-1.5">
              {rating > 0 ? RATING_LABELS[rating] : 'Tap a star to rate'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Your name or role (optional)"
              aria-label="Your name or role"
              maxLength={60}
              className="sm:col-span-1 px-3.5 py-2.5 text-xs rounded-xl bg-[#053349]/75 backdrop-blur-sm border border-sky-300/35 text-white placeholder:text-sky-200/50 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
            />
            <textarea
              rows={compact ? 2 : 2}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="Share your review, feedback, or feature suggestion…"
              aria-label="Review or feature suggestion"
              maxLength={500}
              className="sm:col-span-2 px-3.5 py-2.5 text-xs rounded-xl bg-[#053349]/75 backdrop-blur-sm border border-sky-300/35 text-white placeholder:text-sky-200/50 resize-none focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {submittedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5EEAD4]">
                <Check className="w-3.5 h-3.5" />
                <span>Thank you! Your review &amp; suggestion was saved.</span>
              </span>
            ) : (
              <span className="text-[11px] text-sky-100/75">
                Your suggestions help shape upcoming BriefReady tools.
              </span>
            )}
            <button
              type="submit"
              disabled={rating === 0 && !suggestion.trim()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                rating > 0 || suggestion.trim()
                  ? 'glossy-btn active:scale-[0.98] cursor-pointer'
                  : 'bg-[#063b54]/50 text-sky-200/45 border border-sky-300/20 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Review</span>
            </button>
          </div>
        </form>

        {/* Recent Saved Suggestions */}
        {!compact && reviews.length > 0 && (
          <div className="pt-3.5 border-t border-sky-300/25 space-y-2.5">
            <div className="text-[11px] font-semibold text-sky-100/75">
              Recent feedback ({reviews.length})
            </div>
            <div className="space-y-2">
              {reviews.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="py-2 px-3 rounded-xl bg-[#063b54]/60 border border-sky-300/25 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-sky-200/80">
                    <span className="font-semibold text-white">{item.name}</span>
                    <span className="font-mono-tabular">
                      {item.rating}/5 · {item.createdAt}
                    </span>
                  </div>
                  <p className="text-sky-50 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function BotTypewriterMessage({ text, animate = false, className = 'text-white/95' }) {
  const fullText = text || '';
  const shouldAnimate = Boolean(animate) && !prefersReducedMotion();
  const [visibleLen, setVisibleLen] = useState(() =>
    shouldAnimate ? 0 : fullText.length
  );

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleLen(fullText.length);
      return undefined;
    }
    setVisibleLen(0);
    let current = 0;
    const step = fullText.length > 220 ? 4 : 2;
    const interval = window.setInterval(() => {
      current = Math.min(fullText.length, current + step);
      setVisibleLen(current);
      if (current >= fullText.length) {
        window.clearInterval(interval);
      }
    }, 15);
    return () => window.clearInterval(interval);
  }, [fullText, shouldAnimate]);

  const isTyping = shouldAnimate && visibleLen < fullText.length;
  const shownText = fullText.slice(0, visibleLen);
  const paragraphs = shownText.split('\n');

  return (
    <div className={`space-y-2.5 text-[15px] leading-[1.68] ${className}`}>
      {paragraphs.map((para, idx) => {
        if (!para && idx < paragraphs.length - 1) return null;
        const isLast = idx === paragraphs.length - 1;
        return (
          <p key={idx}>
            {para}
            {isTyping && isLast && (
              <span className="typewriter-caret" aria-hidden="true" />
            )}
          </p>
        );
      })}
    </div>
  );
}

function FadeUpSection({ children, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined' || prefersReducedMotion()
  );

  useEffect(() => {
    if (visible || !ref.current || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const fallbackTimer = window.setTimeout(() => {
      setVisible(true);
    }, 260);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          window.clearTimeout(fallbackTimer);
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(ref.current);
    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`fade-up-observe ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

function AiCadenceIndicator({ label }) {
  return (
    <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl chat-question-card text-xs font-medium text-white/95">
      <div className="flex items-center gap-1" aria-hidden="true">
        <span className="ai-bar" />
        <span className="ai-bar ai-bar-2" />
        <span className="ai-bar ai-bar-3" />
      </div>
      <span>{label}</span>
    </div>
  );
}

// ============================================================================
// Initial Session Factory
// ============================================================================

function createDefaultTracker() {
  return {
    projectTitle: '',
    clientName: '',
    freelancerName: '',
    targetDate: '',
    budgetLabel: '',
    milestones: [
      {
        id: 'ms-1',
        title: 'Scope & Brief Confirmation',
        owner: 'Both',
        status: 'in_progress',
        percent: 50,
        dueDate: '',
        amountInr: '',
        note: 'Confirming deliverables, timeline, and budget in ₹.',
        clientApproved: false,
      },
      {
        id: 'ms-2',
        title: 'Design & Wireframe Preview',
        owner: 'Freelancer',
        status: 'pending',
        percent: 0,
        dueDate: '',
        amountInr: '',
        note: '',
        clientApproved: false,
      },
      {
        id: 'ms-3',
        title: 'Core Build & Implementation',
        owner: 'Freelancer',
        status: 'pending',
        percent: 0,
        dueDate: '',
        amountInr: '',
        note: '',
        clientApproved: false,
      },
      {
        id: 'ms-4',
        title: 'Client Review & Final Handover',
        owner: 'Both',
        status: 'pending',
        percent: 0,
        dueDate: '',
        amountInr: '',
        note: '',
        clientApproved: false,
      },
    ],
    updates: [],
  };
}

function createFreshSession() {
  return {
    projectId: null, // set after saving to Supabase
    projectName: '',
    briefId: null, // the last saved version, used by the client link
    savedVersion: 0,
    savedPrint: '',
    conversation: null, // imported chat: { kind, clientName, leftOut, messages }
    conflicts: [],
    approvalSource: null, // 'client' (from the portal) | 'builder'
    approvalBriefId: null,
    approved: null, // agreed version: { briefId, version, items }
    selectedRole: null,
    roleConfirmed: false,
    entryMode: null,
    stream: 'General',
    sourceText: '',
    messages: [],
    findings: [],
    questions: [],
    brief: null,
    prd: null,
    briefVersion: 1,
    approvalStatus: 'draft', // 'draft' | 'approved' | 'changes_requested'
    approvalNote: '',
    history: [],
    tracker: createDefaultTracker(),
    scratchStepIndex: -1,
    scratchAnswers: {},
    rejectedUnverifiedCount: 0,
    lastUpdatedAt: Date.now(),
  };
}

function makeHistoryEntry(action, detail) {
  return {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    action,
    detail,
  };
}

// ============================================================================
// Main Unified BriefReady Application
// ============================================================================

export default function App() {
  const [session, setSession] = useState(() => createFreshSession());
  const [savedResumeCandidate, setSavedResumeCandidate] = useState(null);

  // Workspace UI state ('chat' | 'tracker')
  const [workspaceView, setWorkspaceView] = useState('chat');
  const [composerText, setComposerText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPolishingPrd, setIsPolishingPrd] = useState(false);
  const [apiNotice, setApiNotice] = useState(null);
  const [showStreamPicker, setShowStreamPicker] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [chatFocus, setChatFocus] = useState(null); // { message_id } to scroll to in the imported chat

  // Project Progress Tracker UI state
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [newMilestoneDraft, setNewMilestoneDraft] = useState({
    title: '',
    owner: 'Freelancer',
    dueDate: '',
    amountInr: '',
  });
  const [progressUpdateText, setProgressUpdateText] = useState('');
  const [sharedProgressBanner, setSharedProgressBanner] = useState(false);

  // Scratch guided path ("Other" + multi-select) state
  const [scratchOtherActive, setScratchOtherActive] = useState(false);
  const [scratchOtherValue, setScratchOtherValue] = useState('');
  const [scratchMultiSelections, setScratchMultiSelections] = useState([]);

  // Slide-over Brief & PRD Drawer state ('findings' | 'brief' | 'prd')
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('findings');
  const [findingFilter, setFindingFilter] = useState('all');
  const [hoveredFindingId, setHoveredFindingId] = useState(null);
  const [selectedFindingId, setSelectedFindingId] = useState(null);

  // Inline Finding Editing & Custom Finding creation
  const [editingFindingId, setEditingFindingId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    text: '',
    label: 'confirmed',
    type: 'feature',
    decision_state: 'requested',
  });
  const [addingCustomFinding, setAddingCustomFinding] = useState(false);
  const [customDraft, setCustomDraft] = useState({
    text: '',
    label: 'confirmed',
    type: 'feature',
    decision_state: 'requested',
  });

  // Inline answering & batch Client Answers re-analysis (M5 / S3)
  const [activeChatQuestionIdx, setActiveChatQuestionIdx] = useState(null);
  const [answeringQuestionIdx, setAnsweringQuestionIdx] = useState(null);
  const [questionAnswerInput, setQuestionAnswerInput] = useState('');
  const [clientAnswersDraft, setClientAnswersDraft] = useState({});
  const [approvalNoteDraft, setApprovalNoteDraft] = useState('');
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);

  // Copy feedback toast + screen-reader aria-live announcer
  const [copiedAction, setCopiedAction] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Voice dictation state (Web Speech API)
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState(null);

  const latestSession = useRef(session);
  const busyRef = useRef(false);
  const clientReplyHandler = useRef(null);
  const chatEndRef = useRef(null);
  const composerRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceBaseTextRef = useRef('');
  const quoteRefs = useRef({});
  const findingRefs = useRef({});

  function announce(msg) {
    setLiveAnnouncement(msg);
    window.setTimeout(() => {
      setLiveAnnouncement((prev) => (prev === msg ? '' : prev));
    }, 3000);
  }

  // Trigger a transient sparkle-glow burst on button clicks & selections
  useEffect(() => {
    const timers = new WeakMap();
    function handlePointerDown(event) {
      const target =
        event.target instanceof Element
          ? event.target.closest(
              '.glossy-btn, .crystal-btn, .glossy-feature-tile, button[aria-pressed], button.card-elevated'
            )
          : null;
      if (!target || (target instanceof HTMLButtonElement && target.disabled)) {
        return;
      }
      const prevTimer = timers.get(target);
      if (prevTimer) {
        window.clearTimeout(prevTimer);
      }
      target.removeAttribute('data-sparkle');
      // Force style flush so rapid repeated clicks retrigger the burst smoothly
      void target.getBoundingClientRect();
      target.setAttribute('data-sparkle', 'true');
      const timerId = window.setTimeout(() => {
        target.removeAttribute('data-sparkle');
        timers.delete(target);
      }, 520);
      timers.set(target, timerId);
    }

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  // --------------------------------------------------------------------------
  // Hydrate from URL Hash (#brief=...) or detect resumable localStorage session
  // --------------------------------------------------------------------------
  useEffect(() => {
    const fromHash = decodeBriefFromHash(window.location.hash);
    if (fromHash && (fromHash.sourceText || fromHash._hashMode === 'progress' || fromHash.tracker)) {
      const openTrackerDirect =
        fromHash._hashMode === 'progress' || fromHash.openView === 'tracker';
      const restoredTracker =
        fromHash.tracker && Array.isArray(fromHash.tracker.milestones)
          ? {
              ...createDefaultTracker(),
              ...fromHash.tracker,
              milestones: fromHash.tracker.milestones,
              updates: Array.isArray(fromHash.tracker.updates)
                ? fromHash.tracker.updates
                : [],
            }
          : createDefaultTracker();

      const hydrated = {
        ...createFreshSession(),
        conversation: fromHash.conversation || null,
        conflicts: Array.isArray(fromHash.conflicts) ? fromHash.conflicts : [],
        selectedRole: fromHash.role || 'freelancer',
        roleConfirmed: true,
        entryMode: fromHash.entryMode || 'paste',
        stream: fromHash.stream || (fromHash.sourceText ? detectStream(fromHash.sourceText) : 'General'),
        sourceText: fromHash.sourceText || '',
        findings: Array.isArray(fromHash.findings) ? fromHash.findings : [],
        questions: Array.isArray(fromHash.questions)
          ? fromHash.questions.map((q) => ({ ...q, selected: q.selected !== false }))
          : [],
        brief: fromHash.brief || null,
        prd: fromHash.prd || null,
        briefVersion: fromHash.briefVersion || 1,
        approvalStatus: fromHash.approvalStatus || 'draft',
        approvalNote: fromHash.approvalNote || '',
        tracker: restoredTracker,
        history: [
          makeHistoryEntry(
            openTrackerDirect ? 'Shared progress loaded' : 'Shared brief loaded',
            openTrackerDirect
              ? 'Opened shared Client & Freelancer progress tracker link'
              : `Loaded v${fromHash.briefVersion || 1} from share link`
          ),
        ],
        messages: fromHash.sourceText
          ? [
              {
                id: `msg-shared-${Date.now()}`,
                sender: 'bot',
                kind: 'shared-loaded',
                animate: false,
                text: `Loaded shared ${fromHash.stream || 'General'} project brief from link.\nYou can review every quote-traced finding, edit the confirmed brief or PRD, track project progress, or continue answering open questions right here.`,
              },
              {
                id: `msg-shared-card-${Date.now() + 1}`,
                sender: 'bot',
                kind: 'analysis-card',
                animate: false,
                text: '',
              },
            ]
          : [
              {
                id: `msg-shared-progress-${Date.now()}`,
                sender: 'bot',
                kind: fromHash.role === 'client' ? 'client-entry' : 'freelancer-entry',
                animate: false,
                text:
                  'Loaded shared project progress link. You can update milestones in the Tracker or chat here to draft or refine the project brief.',
              },
            ],
      };
      setSession(hydrated);
      setApprovalNoteDraft(hydrated.approvalNote || '');
      if (openTrackerDirect) {
        setWorkspaceView('tracker');
        setDrawerOpen(false);
        setSharedProgressBanner(true);
      } else {
        setWorkspaceView('chat');
        setDrawerOpen(true);
      }
      return;
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.roleConfirmed && Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          const cleanRestored = {
            ...createFreshSession(),
            ...parsed,
            conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts : [],
            findings: Array.isArray(parsed.findings) ? parsed.findings : [],
            questions: Array.isArray(parsed.questions)
              ? parsed.questions.map((q) => ({ ...q, selected: q.selected !== false }))
              : [],
            brief:
              parsed.brief && typeof parsed.brief === 'object' && parsed.brief.fields
                ? {
                    ...parsed.brief,
                    fields: { ...parsed.brief.fields },
                    checklist: Array.isArray(parsed.brief.checklist)
                      ? parsed.brief.checklist
                      : [],
                  }
                : null,
            prd: parsed.prd && typeof parsed.prd === 'object' ? parsed.prd : null,
            history: Array.isArray(parsed.history) ? parsed.history : [],
            tracker:
              parsed.tracker && Array.isArray(parsed.tracker.milestones)
                ? {
                    ...createDefaultTracker(),
                    ...parsed.tracker,
                    milestones: parsed.tracker.milestones,
                    updates: Array.isArray(parsed.tracker.updates)
                      ? parsed.tracker.updates
                      : [],
                  }
                : createDefaultTracker(),
            messages: parsed.messages.map((m) => ({ ...m, animate: false })),
          };
          setSavedResumeCandidate(cleanRestored);
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  // Persist active confirmed sessions to localStorage (strip transient animate flag)
  useEffect(() => {
    if (!session.roleConfirmed) return;
    try {
      const serializable = {
        ...session,
        messages: session.messages.map((m) => ({ ...m, animate: false })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  // Always holds the newest session, for work that finishes later (analysis, client replies).
  latestSession.current = session;
  busyRef.current = isAnalyzing || isSaving;

  // Look for client replies every 15 seconds and whenever this window gets focus.
  useEffect(() => {
    const projectId = session.projectId;
    if (!projectId) return undefined;
    let checking = false;
    async function checkReplies() {
      if (checking || busyRef.current || document.hidden) return;
      checking = true;
      try {
        const replies = await takeClientReplies(projectId);
        if (replies.length && latestSession.current.projectId === projectId) {
          await clientReplyHandler.current(replies);
        }
      } catch {
        // Offline for a moment: the next check tries again
      } finally {
        checking = false;
      }
    }
    checkReplies();
    const timer = window.setInterval(checkReplies, 15000);
    window.addEventListener('focus', checkReplies);
    document.addEventListener('visibilitychange', checkReplies);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkReplies);
      document.removeEventListener('visibilitychange', checkReplies);
    };
  }, [session.projectId]);

  // Auto-scroll chat gently when new messages arrive
  useEffect(() => {
    if (session.roleConfirmed && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [session.messages.length, session.roleConfirmed]);

  // Keyboard Escape closes slide-over drawer or mobile menu
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, mobileMenuOpen]);

  // Derived active/dismissed findings, Confirmed-only Brief, and compiled PRD
  const safeFindings = useMemo(
    () => (Array.isArray(session.findings) ? session.findings : []),
    [session.findings]
  );

  const safeQuestions = useMemo(
    () => (Array.isArray(session.questions) ? session.questions : []),
    [session.questions]
  );

  const activeFindings = useMemo(
    () => safeFindings.filter((f) => f && !f.dismissed),
    [safeFindings]
  );

  const removedCount = safeFindings.length - activeFindings.length;

  const effectiveBrief = useMemo(() => {
    const computed = buildBriefFromFindings(safeFindings);
    if (session.brief && typeof session.brief === 'object') {
      return {
        ...computed,
        ...session.brief,
        fields: {
          ...computed.fields,
          ...(session.brief.fields && typeof session.brief.fields === 'object'
            ? session.brief.fields
            : {}),
        },
        checklist: Array.isArray(session.brief.checklist)
          ? session.brief.checklist
          : computed.checklist,
      };
    }
    return computed;
  }, [session.brief, safeFindings]);

  const briefSources = useMemo(
    () => getBriefFieldSources(safeFindings),
    [safeFindings]
  );

  const builderAddedFields = useMemo(() => getBuilderAddedFields(safeFindings), [safeFindings]);

  const hasNewChanges = useMemo(
    () => Boolean(session.briefId) && session.savedPrint !== briefPrint(effectiveBrief, safeQuestions),
    [session.briefId, session.savedPrint, effectiveBrief, safeQuestions]
  );

  // A decision belongs to the version it was made on, so the next save starts as a draft.
  const sessionToSave = useMemo(
    () =>
      session.approvalBriefId
        ? { ...session, approvalStatus: 'draft', approvalSource: null, approvalBriefId: null, approvalNote: '' }
        : session,
    [session]
  );

  const unsettledDecisions = useMemo(() => {
    return activeFindings.filter((f) => f.label === 'missing');
  }, [activeFindings]);

  const effectivePrd = useMemo(() => {
    const computed = compilePrdFromFindings({
      stream: session.stream,
      role: session.selectedRole,
      sourceText: session.sourceText,
      findings: safeFindings,
      questions: safeQuestions,
    });
    if (session.prd && typeof session.prd === 'object') {
      return {
        ...computed,
        ...session.prd,
      };
    }
    return computed;
  }, [
    session.prd,
    session.stream,
    session.selectedRole,
    session.sourceText,
    safeFindings,
    safeQuestions,
  ]);

  const counts = useMemo(() => {
    const active = activeFindings;
    return {
      total: active.length,
      confirmed: active.filter(
        (f) => f.label === 'confirmed' && f.decision_state !== 'current_practice'
      ).length,
      unclear: active.filter((f) => f.label === 'unclear').length,
      missing: active.filter((f) => f.label === 'missing').length,
      currentPractice: active.filter(
        (f) => f.decision_state === 'current_practice'
      ).length,
      unacceptedAi: active.filter(
        (f) => f.origin === 'ai' && f.accepted === false
      ).length,
      openQuestions: safeQuestions.filter((q) => q && !q.answered).length,
    };
  }, [activeFindings, safeQuestions]);

  const activeHighlightId = hoveredFindingId || selectedFindingId;

  const sourceSegments = useMemo(
    () => buildHighlightedSegments(session.sourceText, session.findings),
    [session.sourceText, session.findings]
  );

  const filteredFindings = useMemo(() => {
    if (findingFilter === 'all') return activeFindings;
    if (findingFilter === 'current_practice') {
      return activeFindings.filter(
        (f) => f.decision_state === 'current_practice'
      );
    }
    return activeFindings.filter((f) => f.label === findingFilter);
  }, [activeFindings, findingFilter]);

  const composerTooLong = composerText.length > MAX_REQUEST_CHARS;

  // --------------------------------------------------------------------------
  // Clipboard, Download .md, Print PDF & Share Utilities
  // --------------------------------------------------------------------------
  function copyText(text, actionKey) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedAction(actionKey);
    announce('Copied to clipboard');
    window.setTimeout(() => {
      setCopiedAction((prev) => (prev === actionKey ? null : prev));
    }, 2400);
  }

  function handleDownloadMarkdown() {
    const md = buildMarkdownExport({
      prd: effectivePrd,
      brief: effectiveBrief,
      stream: session.stream,
      findings: session.findings,
      questions: session.questions,
      approvalStatus: session.approvalStatus,
      approvalNote: session.approvalNote,
      briefVersion: session.briefVersion,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brief.md';
    a.click();
    URL.revokeObjectURL(url);
    announce('Downloaded brief.md');
  }

  function handlePrintPdf() {
    announce('Opening print dialog to save as PDF');
    window.print();
  }

  const effectiveTracker = useMemo(() => {
    const base =
      session.tracker && Array.isArray(session.tracker.milestones)
        ? session.tracker
        : createDefaultTracker();
    return {
      ...createDefaultTracker(),
      ...base,
      milestones: base.milestones || [],
      updates: Array.isArray(base.updates) ? base.updates : [],
    };
  }, [session.tracker]);

  const trackerStats = useMemo(() => {
    const list = effectiveTracker.milestones;
    const totalCount = list.length;
    if (totalCount === 0) {
      return {
        overallPercent: 0,
        doneCount: 0,
        inProgressCount: 0,
        inReviewCount: 0,
        pendingCount: 0,
        clientVerifiedCount: 0,
        totalCount: 0,
      };
    }
    const sumPercent = list.reduce(
      (acc, m) => acc + (Number.isFinite(Number(m.percent)) ? Math.max(0, Math.min(100, Number(m.percent))) : 0),
      0
    );
    const doneCount = list.filter((m) => m.status === 'done' || Number(m.percent) === 100).length;
    const inReviewCount = list.filter((m) => m.status === 'in_review').length;
    const inProgressCount = list.filter((m) => m.status === 'in_progress').length;
    const pendingCount = list.filter((m) => m.status === 'pending').length;
    const clientVerifiedCount = list.filter((m) => Boolean(m.clientApproved)).length;
    return {
      overallPercent: Math.round(sumPercent / totalCount),
      doneCount,
      inProgressCount,
      inReviewCount,
      pendingCount,
      clientVerifiedCount,
      totalCount,
    };
  }, [effectiveTracker]);

  function updateTrackerMeta(field, value) {
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      return {
        ...prev,
        tracker: {
          ...current,
          [field]: value,
        },
        lastUpdatedAt: Date.now(),
      };
    });
  }

  function handleUpdateMilestone(id, patch) {
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      const nextMilestones = current.milestones.map((m) => {
        if (m.id !== id) return m;
        const merged = { ...m, ...patch };
        if (Object.prototype.hasOwnProperty.call(patch, 'status') && !Object.prototype.hasOwnProperty.call(patch, 'percent')) {
          if (patch.status === 'done') merged.percent = 100;
          else if (patch.status === 'pending') merged.percent = 0;
          else if (patch.status === 'in_review' && Number(merged.percent) < 80) merged.percent = 85;
          else if (patch.status === 'in_progress' && (Number(merged.percent) === 0 || Number(merged.percent) === 100)) {
            merged.percent = 50;
          }
        } else if (Object.prototype.hasOwnProperty.call(patch, 'percent') && !Object.prototype.hasOwnProperty.call(patch, 'status')) {
          const pct = Math.max(0, Math.min(100, Number(patch.percent) || 0));
          merged.percent = pct;
          if (pct === 100) merged.status = 'done';
          else if (pct === 0) merged.status = 'pending';
          else if (merged.status !== 'in_review') merged.status = 'in_progress';
        }
        return merged;
      });
      return {
        ...prev,
        tracker: {
          ...current,
          milestones: nextMilestones,
        },
        lastUpdatedAt: Date.now(),
      };
    });
  }

  function handleToggleClientVerified(id) {
    const author = session.selectedRole === 'client' ? 'Client' : 'Freelancer';
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      let toggledTitle = '';
      let nextApproved = false;
      const nextMilestones = current.milestones.map((m) => {
        if (m.id !== id) return m;
        toggledTitle = m.title;
        nextApproved = !m.clientApproved;
        return {
          ...m,
          clientApproved: nextApproved,
          status: nextApproved ? 'done' : m.status,
          percent: nextApproved ? 100 : m.percent,
        };
      });
      const logEntry = toggledTitle
        ? [
            {
              id: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              author,
              timestamp: Date.now(),
              text: nextApproved
                ? `Marked "${toggledTitle}" as verified & complete (100%).`
                : `Reopened client verification on "${toggledTitle}".`,
            },
          ]
        : [];
      return {
        ...prev,
        tracker: {
          ...current,
          milestones: nextMilestones,
          updates: [...logEntry, ...(current.updates || [])].slice(0, 30),
        },
        lastUpdatedAt: Date.now(),
      };
    });
  }

  function handleAddMilestone(e) {
    e.preventDefault();
    const title = newMilestoneDraft.title.trim();
    if (!title) return;
    const newItem = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      owner: newMilestoneDraft.owner || 'Freelancer',
      status: 'pending',
      percent: 0,
      dueDate: newMilestoneDraft.dueDate.trim(),
      amountInr: newMilestoneDraft.amountInr.trim(),
      note: '',
      clientApproved: false,
    };
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      return {
        ...prev,
        tracker: {
          ...current,
          milestones: [...current.milestones, newItem],
        },
        lastUpdatedAt: Date.now(),
      };
    });
    setNewMilestoneDraft({ title: '', owner: 'Freelancer', dueDate: '', amountInr: '' });
    setShowAddMilestone(false);
    announce(`Added milestone ${title}`);
  }

  function handleDeleteMilestone(id) {
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      return {
        ...prev,
        tracker: {
          ...current,
          milestones: current.milestones.filter((m) => m.id !== id),
        },
        lastUpdatedAt: Date.now(),
      };
    });
  }

  function handleSyncMilestonesFromBrief() {
    const checklistItems = Array.isArray(effectiveBrief?.checklist)
      ? effectiveBrief.checklist.filter((c) => c && c.item && c.item.trim())
      : [];
    const briefTitle =
      effectiveBrief?.projectType && effectiveBrief.projectType !== 'To be confirmed'
        ? effectiveBrief.projectType
        : '';
    const briefDeadline =
      effectiveBrief?.deadline && effectiveBrief.deadline !== 'To be confirmed'
        ? effectiveBrief.deadline
        : '';
    const briefBudget =
      effectiveBrief?.budget && effectiveBrief.budget !== 'To be confirmed'
        ? effectiveBrief.budget
        : '';

    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      const existingTitles = new Set(
        current.milestones.map((m) => m.title.toLowerCase().trim())
      );
      const imported = checklistItems
        .filter((c) => !existingTitles.has(c.item.toLowerCase().trim()))
        .map((c, idx) => ({
          id: `ms-brief-${Date.now()}-${idx}`,
          title: c.item.trim(),
          owner: 'Freelancer',
          status: 'pending',
          percent: 0,
          dueDate: briefDeadline,
          amountInr: '',
          note: c.confirmed ? 'Synced from confirmed brief deliverable.' : 'Synced from brief checklist.',
          clientApproved: false,
        }));

      const nextMilestones = [...current.milestones, ...imported];
      const nextUpdates =
        imported.length > 0
          ? [
              {
                id: `upd-sync-${Date.now()}`,
                author: prev.selectedRole === 'client' ? 'Client' : 'Freelancer',
                timestamp: Date.now(),
                text: `Synced ${imported.length} deliverable${imported.length === 1 ? '' : 's'} from the project brief into the tracker.`,
              },
              ...(current.updates || []),
            ].slice(0, 30)
          : current.updates || [];

      return {
        ...prev,
        tracker: {
          ...current,
          projectTitle: current.projectTitle || briefTitle,
          targetDate: current.targetDate || briefDeadline,
          budgetLabel: current.budgetLabel || briefBudget,
          milestones: nextMilestones,
          updates: nextUpdates,
        },
        lastUpdatedAt: Date.now(),
      };
    });
    announce('Synced deliverables and project details from brief');
  }

  function handlePostProgressUpdate(e) {
    e.preventDefault();
    const text = progressUpdateText.trim();
    if (!text) return;
    const author = session.selectedRole === 'client' ? 'Client' : 'Freelancer';
    setSession((prev) => {
      const current =
        prev.tracker && Array.isArray(prev.tracker.milestones)
          ? prev.tracker
          : createDefaultTracker();
      return {
        ...prev,
        tracker: {
          ...current,
          updates: [
            {
              id: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              author,
              timestamp: Date.now(),
              text,
            },
            ...(current.updates || []),
          ].slice(0, 30),
        },
        lastUpdatedAt: Date.now(),
      };
    });
    setProgressUpdateText('');
    announce('Posted progress update');
  }

  function handleShareProgressLink() {
    const payload = {
      role: session.selectedRole,
      entryMode: session.entryMode,
      stream: session.stream,
      sourceText: session.sourceText,
      conversation: session.conversation,
      conflicts: session.conflicts,
      findings: session.findings,
      questions: session.questions,
      brief: session.sourceText ? effectiveBrief : null,
      prd: session.sourceText ? effectivePrd : null,
      briefVersion: session.briefVersion,
      approvalStatus: session.approvalStatus,
      approvalNote: session.approvalNote,
      tracker: effectiveTracker,
      openView: 'tracker',
    };
    const hash = encodeBriefToHash(payload, 'progress');
    window.history.replaceState(null, '', hash);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    copyText(fullUrl, 'progress-share');
  }

  function handleCopyProgressSummary() {
    const title = effectiveTracker.projectTitle || `${session.stream} Project`;
    const statusLabels = {
      pending: 'Not Started',
      in_progress: 'In Progress',
      in_review: 'Ready for Review',
      done: 'Done',
    };
    const lines = [
      `BriefReady Project Progress — ${title}`,
      `Overall Completion: ${trackerStats.overallPercent}% (${trackerStats.doneCount}/${trackerStats.totalCount} milestones done · ${trackerStats.clientVerifiedCount} client verified)`,
      effectiveTracker.clientName || effectiveTracker.freelancerName
        ? `Client: ${effectiveTracker.clientName || 'TBD'} | Freelancer: ${effectiveTracker.freelancerName || 'TBD'}`
        : null,
      effectiveTracker.budgetLabel || effectiveTracker.targetDate
        ? `Budget: ${effectiveTracker.budgetLabel || 'TBD'} | Target Date: ${effectiveTracker.targetDate || 'TBD'}`
        : null,
      '',
      'Milestones:',
      ...effectiveTracker.milestones.map(
        (m, idx) =>
          `${idx + 1}. ${m.title} — ${m.percent}% (${statusLabels[m.status] || m.status}, Owner: ${m.owner}${m.clientApproved ? ', Client Verified' : ''})${m.note ? ` | Note: ${m.note}` : ''}`
      ),
    ].filter((line) => line !== null);
    copyText(lines.join('\n'), 'progress-summary');
  }

  function handleShareLink() {
    const payload = {
      role: session.selectedRole,
      entryMode: session.entryMode,
      stream: session.stream,
      sourceText: session.sourceText,
      conversation: session.conversation,
      conflicts: session.conflicts,
      findings: session.findings,
      questions: session.questions,
      brief: effectiveBrief,
      prd: effectivePrd,
      briefVersion: session.briefVersion,
      approvalStatus: session.approvalStatus,
      approvalNote: session.approvalNote,
      tracker: effectiveTracker,
    };
    const hash = encodeBriefToHash(payload, 'brief');
    window.history.replaceState(null, '', hash);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    copyText(fullUrl, 'share');
  }

  // --------------------------------------------------------------------------
  // Role Confirmation Gate Actions
  // --------------------------------------------------------------------------
  function handleConfirmRole() {
    if (!session.selectedRole) return;
    const role = session.selectedRole;

    const welcomeMessage =
      role === 'client'
        ? {
            id: `msg-welcome-${Date.now()}`,
            sender: 'bot',
            kind: 'client-entry',
            animate: true,
            text:
              "Welcome to BriefReady. I'll help you turn your idea into a clear, assumption-free project brief priced in ₹.\nHow would you like to start?",
          }
        : {
            id: `msg-welcome-${Date.now()}`,
            sender: 'bot',
            kind: 'freelancer-entry',
            animate: true,
            text:
              "Welcome to BriefReady. Paste a client's WhatsApp, email, or rough message—I'll separate confirmed scope from existing practices, flag vague buzzwords, and draft prioritized follow-up questions in ₹.",
          };

    setSavedResumeCandidate(null);
    setApiNotice(null);
    setSession((prev) => ({
      ...prev,
      roleConfirmed: true,
      messages: [welcomeMessage],
      lastUpdatedAt: Date.now(),
    }));
  }

  function handleResumeSavedSession() {
    if (!savedResumeCandidate) return;
    setSession(savedResumeCandidate);
    setSavedResumeCandidate(null);
  }

  function handleResetToRoleGate() {
    window.history.replaceState(null, '', window.location.pathname);
    setDrawerOpen(false);
    setWorkspaceView('chat');
    setSharedProgressBanner(false);
    setMobileMenuOpen(false);
    setApiNotice(null);
    setShowStreamPicker(false);
    setComposerText('');
    setActiveChatQuestionIdx(null);
    // The work stays on this device and can be opened again with "Resume Saved Brief".
    setSavedResumeCandidate(session.sourceText ? session : null);
    setSession(createFreshSession());
  }

  // --------------------------------------------------------------------------
  // Branching Entry Flows (Client & Freelancer)
  // --------------------------------------------------------------------------
  function handleSelectClientMode(mode) {
    if (mode === 'improve') {
      setSession((prev) => ({
        ...prev,
        entryMode: 'improve',
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: 'Improve my existing idea' },
          {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'await-idea',
            animate: true,
            text:
              "Paste or type your rough project idea below—even if it's messy or informal. I'll auto-detect your project stream, verify every detail word-for-word, and highlight what still needs clarity.",
          },
        ],
      }));
      window.setTimeout(() => composerRef.current?.focus(), 120);
    } else {
      setSession((prev) => ({
        ...prev,
        entryMode: 'scratch',
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: 'Build an idea from scratch' },
          {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'select-stream-scratch',
            animate: true,
            text:
              "Let's shape your brief one simple question at a time—no jargon and no forced guesses.\nFirst, which project stream fits best?",
          },
        ],
      }));
    }
  }

  function handleSelectFreelancerMode(mode) {
    if (mode === 'paste') {
      setSession((prev) => ({
        ...prev,
        entryMode: 'paste',
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: 'Paste a Client Request' },
          {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'await-client-request',
            animate: true,
            text:
              'Paste the client message verbatim below (or load the bakery WhatsApp sample to test instant traceability). Every confirmed requirement and vague word will link back to its exact quote.',
          },
        ],
      }));
      window.setTimeout(() => composerRef.current?.focus(), 120);
    } else {
      setSession((prev) => ({
        ...prev,
        entryMode: 'stream',
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: 'Scope by Stream' },
          {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'select-stream-freelancer',
            animate: true,
            text:
              'Choose the project stream first so I tailor the missing-decision checklist and follow-up questions before you paste or enter client notes.',
          },
        ],
      }));
    }
  }

  function handlePickStreamForScratch(chosenStream) {
    const firstKey = SCRATCH_STEP_ORDER[0];
    setScratchOtherActive(false);
    setScratchOtherValue('');
    setScratchMultiSelections([]);
    setSession((prev) => ({
      ...prev,
      stream: chosenStream,
      scratchStepIndex: 0,
      scratchAnswers: {},
      messages: [
        ...prev.messages,
        { id: `u-${Date.now()}`, sender: 'user', text: chosenStream },
        {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          kind: 'scratch-question',
          stepKey: firstKey,
          animate: true,
          text: SCRATCH_QUESTIONS[firstKey].prompt,
        },
      ],
    }));
  }

  function handlePickStreamForFreelancer(chosenStream) {
    setSession((prev) => ({
      ...prev,
      stream: chosenStream,
      messages: [
        ...prev.messages,
        { id: `u-${Date.now()}`, sender: 'user', text: chosenStream },
        {
          id: `b-${Date.now() + 1}`,
          sender: 'bot',
          kind: 'await-client-request',
          animate: true,
          text: `Locked stream to ${chosenStream}. Now paste the client's message or rough notes below, or load the sample request to inspect how BriefReady audits scope.`,
        },
      ],
    }));
    window.setTimeout(() => composerRef.current?.focus(), 120);
  }

  function handleScratchBack() {
    const idx = session.scratchStepIndex;
    if (idx <= 0) return;
    const prevIdx = idx - 1;
    const prevKey = SCRATCH_STEP_ORDER[prevIdx];
    const prevSaved = session.scratchAnswers[prevKey] || '';
    setScratchOtherActive(false);
    setScratchOtherValue('');
    if (SCRATCH_QUESTIONS[prevKey]?.multi && prevSaved && prevSaved !== "I'm not sure yet") {
      setScratchMultiSelections(prevSaved.split(', ').filter(Boolean));
    } else {
      setScratchMultiSelections([]);
    }
    setSession((prev) => ({
      ...prev,
      scratchStepIndex: prevIdx,
      messages: [
        ...prev.messages,
        {
          id: `b-back-${Date.now()}`,
          sender: 'bot',
          kind: 'scratch-question',
          stepKey: prevKey,
          animate: false,
          text: SCRATCH_QUESTIONS[prevKey].prompt,
        },
      ],
    }));
    announce(`Returned to question ${prevIdx + 1} of ${SCRATCH_STEP_ORDER.length}`);
  }

  function handleToggleScratchMultiOption(opt) {
    if (opt === "I'm not sure yet") {
      setScratchMultiSelections(["I'm not sure yet"]);
      setScratchOtherActive(false);
      setScratchOtherValue('');
      return;
    }
    setScratchMultiSelections((prev) => {
      const cleaned = prev.filter((item) => item !== "I'm not sure yet");
      return cleaned.includes(opt)
        ? cleaned.filter((item) => item !== opt)
        : [...cleaned, opt];
    });
  }

  function handleSubmitScratchMulti() {
    const parts = scratchMultiSelections.filter(Boolean);
    if (scratchOtherActive && scratchOtherValue.trim()) {
      parts.push(scratchOtherValue.trim());
    }
    if (parts.length === 0) return;
    handleAnswerScratchStep(parts.join(', '));
  }

  function handleAnswerScratchStep(answerLabel) {
    const idx = session.scratchStepIndex;
    if (idx < 0 || idx >= SCRATCH_STEP_ORDER.length) return;
    const stepKey = SCRATCH_STEP_ORDER[idx];
    const updatedAnswers = {
      ...session.scratchAnswers,
      [stepKey]: answerLabel,
    };

    setScratchOtherActive(false);
    setScratchOtherValue('');
    setScratchMultiSelections([]);

    const nextIdx = idx + 1;
    if (nextIdx < SCRATCH_STEP_ORDER.length) {
      const nextKey = SCRATCH_STEP_ORDER[nextIdx];
      setSession((prev) => ({
        ...prev,
        scratchStepIndex: nextIdx,
        scratchAnswers: updatedAnswers,
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: answerLabel },
          {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'scratch-question',
            stepKey: nextKey,
            animate: true,
            text: SCRATCH_QUESTIONS[nextKey].prompt,
          },
        ],
      }));
      announce(`Question ${nextIdx + 1} of ${SCRATCH_STEP_ORDER.length}`);
    } else {
      const parts = [];
      parts.push(`Project Stream: ${session.stream}.`);
      if (updatedAnswers.goal && updatedAnswers.goal !== "I'm not sure yet") {
        parts.push(`Goal: ${updatedAnswers.goal}.`);
      }
      if (
        updatedAnswers.deliverables &&
        updatedAnswers.deliverables !== "I'm not sure yet"
      ) {
        parts.push(`Core deliverables needed: ${updatedAnswers.deliverables}.`);
      }
      if (updatedAnswers.budget && updatedAnswers.budget !== "I'm not sure yet") {
        parts.push(`Budget is ${updatedAnswers.budget}.`);
      }
      if (
        updatedAnswers.timeline &&
        updatedAnswers.timeline !== "I'm not sure yet"
      ) {
        parts.push(`Target timeline: ${updatedAnswers.timeline}.`);
      }
      if (
        updatedAnswers.contentOwner &&
        updatedAnswers.contentOwner !== "I'm not sure yet"
      ) {
        parts.push(`Content readiness: ${updatedAnswers.contentOwner}.`);
      }
      if (
        updatedAnswers.currentPractice &&
        updatedAnswers.currentPractice !== "I'm not sure yet" &&
        !updatedAnswers.currentPractice.startsWith('Brand new')
      ) {
        parts.push(`${updatedAnswers.currentPractice}.`);
      }

      const synthesizedSource = parts.join(' ');
      setSession((prev) => ({
        ...prev,
        scratchStepIndex: -1,
        scratchAnswers: updatedAnswers,
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: answerLabel },
        ],
      }));

      runFullAnalysis(synthesizedSource, session.stream, { skipUserEcho: true });
    }
  }

  // --------------------------------------------------------------------------
  // Core Analysis Pipeline: Deterministic Pre-Scan -> Gemini Flash -> Quote Validator
  // --------------------------------------------------------------------------
  async function runFullAnalysis(rawInput, explicitStream = null, options = {}) {
    const conversation = options.conversation || null;
    const messages = conversation ? conversation.messages : null;
    const cleanInput = (messages ? messages.map((m) => m.text).join('\n') : rawInput || '').trim();
    if (!cleanInput || isAnalyzing) return;
    // Only the client's own messages can state a requirement.
    const scanText = messages
      ? messages.filter((m) => m.is_client).map((m) => m.text).join('\n')
      : cleanInput;

    const before = latestSession.current;
    const detected =
      explicitStream ||
      (before.entryMode === 'stream' && before.stream !== 'General'
        ? before.stream
        : detectStream(cleanInput));

    setApiNotice(null);
    setShowStreamPicker(false);
    setActiveChatQuestionIdx(null);
    setChatFocus(null);

    const ruleResult = runDeterministicPreScan(scanText, detected);
    const ruleFindings = ruleResult.findings.map((f) => ({
      ...f,
      ...(messages
        ? { message_id: messages.find((m) => m.is_client && f.source_quote && m.text.includes(f.source_quote))?.id ?? null }
        : {}),
    })).filter((f) => !messages || !f.source_quote || f.message_id);

    // A re-analysis keeps what the user typed, edited or accepted, and does not bring back what they removed.
    const kept = options.isReanalysis
      ? before.findings.filter((f) => !f.dismissed && (f.origin === 'user' || f.edited ||
          (f.origin === 'ai' && f.accepted && f.label === 'confirmed')))
      : [];
    const sameAs = (a, b) =>
      a.type === b.type && a.source_quote && b.source_quote && a.message_id === b.message_id &&
      (a.source_quote.includes(b.source_quote) || b.source_quote.includes(a.source_quote));
    const removed = options.isReanalysis ? before.findings.filter((f) => f.dismissed) : [];
    const chosenBefore = options.isReanalysis ? before.conflicts || [] : [];
    const askedBefore = options.isReanalysis
      ? before.questions.filter((q) => isOpenQuestion(q) && q.notSure)
      : [];

    const finish = (findings, aiConflicts, questions) => {
      const conflicts = messages
        ? mergeConflicts(aiConflicts, detectConflicts(messages)).map((c) => ({
            ...c,
            chosen: chosenBefore.find(
              (o) => o.type === c.type && o.latest.quote === c.latest.quote && o.earlier.quote === c.earlier.quote
            )?.chosen ?? null,
          }))
        : [];
      const mentioned = [...kept, ...findings.filter((f) => f.origin === 'ai')]
        .map((f) => `${f.text} ${f.source_quote || ''}`.toLowerCase());
      let next = [
        ...kept,
        ...findings.filter(
          (f) =>
            ![...kept, ...removed].some((k) => sameAs(k, f)) &&
            // The rule scan's single words add nothing when another finding already covers them
            !(f.origin === 'rule' && f.label === 'confirmed' && ['feature', 'deliverable'].includes(f.type) &&
              mentioned.some((t) => t.includes(f.source_quote.toLowerCase()))) &&
            !(f.label === 'missing' && kept.some((k) => k.type === f.type && k.label === 'confirmed'))
        ),
      ];
      next = applyConflicts(next, conflicts);
      conflicts.forEach((c) => {
        if (c.chosen) next = resolveConflict(next, c, c.chosen);
      });
      return {
        findings: next.map((f) => ({ ...f, dismissed: false })),
        conflicts,
        questions: [
          ...questions.filter((q) => {
            const topic = inferAnswerType('', q.text);
            const settled =
              options.isReanalysis && !['feature', 'pages'].includes(topic) &&
              next.some((f) => f.label === 'confirmed' && f.type === topic);
            return !settled && !askedBefore.some((o) => o.text === q.text || inferAnswerType('', o.text) === topic);
          }),
          ...askedBefore,
        ].map((q, i) => ({ ...q, priority: i + 1, selected: q.selected !== false })),
      };
    };

    const first = finish(ruleFindings, [], ruleResult.questions);
    setIsAnalyzing(true);
    setSession((prev) => ({
      ...prev,
      ...first,
      stream: detected,
      sourceText: cleanInput,
      conversation,
      brief: null,
      prd: null,
      rejectedUnverifiedCount: 0,
      history: [
        makeHistoryEntry(
          options.isReanalysis
            ? 'Re-analysed with client answers'
            : conversation
            ? 'Imported and analysed a conversation'
            : 'Analysed project request',
          conversation
            ? `${detected} stream · ${messages.length} messages`
            : `${detected} stream · ${cleanInput.length} characters`
        ),
        ...(prev.history || []),
      ].slice(0, 40),
      messages: [
        ...prev.messages,
        ...(options.skipUserEcho
          ? []
          : [{
              id: `u-${Date.now()}`,
              sender: 'user',
              text: conversation
                ? `Imported ${messages.length} messages. Client: ${conversation.clientName}.`
                : cleanInput,
            }]),
      ],
      lastUpdatedAt: Date.now(),
    }));

    const { ok, data } = await callFunction('analyze', {
      sourceText: cleanInput,
      stream: detected,
      role: before.selectedRole,
      ...(messages ? { messages } : {}),
    });

    let result = first;
    if (ok) {
      const { merged, rejectedQuoteCount } = validateAndMergeFindings(
        cleanInput, ruleFindings, data.findings, messages
      );
      const aiQuestions = (Array.isArray(data.questions) ? data.questions : [])
        .filter((q) => q && typeof q.text === 'string' && q.text.trim())
        .slice(0, 6)
        .map((q) => ({ text: q.text.trim() }));
      result = finish(merged, data.conflicts, aiQuestions.length ? aiQuestions : ruleResult.questions);
      setSession((prev) => ({
        ...prev,
        ...result,
        rejectedUnverifiedCount: rejectedQuoteCount,
        lastUpdatedAt: Date.now(),
      }));
    } else {
      setApiNotice(
        data.error ||
          'The AI is unavailable right now. Rule-based findings and manual editing remain active.'
      );
    }
    appendAnalysisResultMessages(`card-${Date.now()}`, result.findings, result.questions, result.conflicts);
    setIsAnalyzing(false);
  }

  function appendAnalysisResultMessages(cardId, findings, questions, conflicts = []) {
    const firstOpen = questions.findIndex(isAskable);
    const hasQuestions = firstOpen >= 0;
    const confirmedHighlights = findings
      .filter((f) => f.label === 'confirmed' && f.decision_state !== 'current_practice')
      .slice(0, 3)
      .map((f) => `• ${f.text}`);
    const openConflicts = conflicts.filter((c) => !c.chosen);

    const summaryHeader = [
      confirmedHighlights.length > 0
        ? `Here is what I noted:\n${confirmedHighlights.join('\n')}`
        : 'Got it! Here is what I picked up.',
      ...openConflicts.map(
        (c) =>
          `The client changed their mind about the ${(TYPE_DISPLAY[c.type] || 'detail').toLowerCase()}: "${c.earlier.quote}" first, then "${c.latest.quote}". Choose one in Findings.`
      ),
    ].join('\n\n');

    if (hasQuestions) {
      setActiveChatQuestionIdx(firstOpen);
      setSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `b-followup-${Date.now() + 2}`,
            sender: 'bot',
            kind: 'follow-up',
            animate: true,
            text: `${summaryHeader}\n\nNext question to lock your scope:\n${questions[firstOpen].text}`,
          },
        ],
      }));
    } else {
      setActiveChatQuestionIdx(null);
      setSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: cardId,
            sender: 'bot',
            kind: 'final-brief',
            animate: true,
            text: `${summaryHeader}\n\nHere is your project brief so far. Tell me below if you want to add or change anything.`,
          },
        ],
      }));
    }
  }

  function handleSelectChatQuestion(realIdx) {
    setActiveChatQuestionIdx(realIdx);
    const chosen = session.questions[realIdx];
    if (chosen) {
      announce(`Replying to question: ${chosen.text}`);
    }
    window.setTimeout(() => {
      composerRef.current?.focus();
    }, 60);
  }

  function handleShowCompleteBriefInChat() {
    setActiveChatQuestionIdx(null);
    const remaining = session.questions.filter(isOpenQuestion);
    const promptLine =
      remaining.length > 0
        ? `Here is your complete project brief so far. A few items are still marked "To be confirmed" — just reply below anytime if you'd like to fill in any of them or add extra details.`
        : `Here is your complete project brief. Let me know below if there's anything else you'd like to add or adjust.`;
    setSession((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: `b-final-${Date.now()}`,
          sender: 'bot',
          kind: 'final-brief',
          animate: true,
          text: promptLine,
        },
      ],
    }));
  }

  function handleChangeStream(newStream) {
    setShowStreamPicker(false);
    setSession((prev) => {
      const updatedFindings = prev.findings.map((f) =>
        f.origin === 'rule' && f.label === 'missing' && (f.type === 'deliverable' || f.type === 'pages')
          ? {
              ...f,
              text: `Pages / structure not specified for ${newStream} (exact sections, screens, or deliverables count).`,
            }
          : f
      );
      return {
        ...prev,
        stream: newStream,
        findings: updatedFindings,
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry('Changed stream', `Switched project stream to ${newStream}`),
          ...(prev.history || []),
        ].slice(0, 40),
        messages: [
          ...prev.messages,
          {
            id: `b-stream-chg-${Date.now()}`,
            sender: 'bot',
            animate: true,
            text: `Updated project stream to ${newStream}. Your brief checklist and PRD header now reflect ${newStream}.`,
          },
        ],
      };
    });
  }

  // Clean up speech recognition if component unmounts
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  function stopVoiceInput() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }

  function handleToggleVoiceInput() {
    if (isListening) {
      stopVoiceInput();
      announce('Stopped voice input');
      return;
    }

    const SpeechRecognitionCtor =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognitionCtor) {
      setVoiceNotice(
        'Voice input is not supported in this browser. Try Chrome or Edge, or type directly below.'
      );
      return;
    }

    setVoiceNotice(null);
    voiceBaseTextRef.current = composerText.trim();

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        announce('Listening for voice input');
      };

      recognition.onresult = (event) => {
        let finalSegment = '';
        let interimSegment = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const transcript = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalSegment += transcript;
          } else {
            interimSegment += transcript;
          }
        }
        const spoken = `${finalSegment}${interimSegment}`.trim();
        const combined = voiceBaseTextRef.current
          ? `${voiceBaseTextRef.current} ${spoken}`.trim()
          : spoken;
        setComposerText(combined);
      };

      recognition.onerror = (event) => {
        const err = event?.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setVoiceNotice(
            'Microphone permission was blocked. Allow microphone access in your browser to speak.'
          );
        } else if (err !== 'no-speech' && err !== 'aborted') {
          setVoiceNotice('Could not capture voice audio. Please try again or type directly.');
        }
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceNotice('Unable to start microphone right now. Please check browser permissions.');
    }
  }

  // --------------------------------------------------------------------------
  // Chat Composer Submit (Initial Request OR Follow-Up Clarification)
  // --------------------------------------------------------------------------
  function handleComposerSubmit(e) {
    e.preventDefault();
    if (isListening) {
      stopVoiceInput();
    }
    const text = composerText.trim();
    if (!text || isAnalyzing || composerText.length > MAX_REQUEST_CHARS) return;
    setComposerText('');
    setVoiceNotice(null);

    if (!session.sourceText) {
      // A pasted chat or email thread goes through the import window, so each message keeps its sender.
      if (parseChat(text).messages.length > 1) {
        setImportText(text);
        setImportOpen(true);
      } else {
        runFullAnalysis(text);
      }
      return;
    }

    const targetIdx = isOpenQuestion(session.questions[activeChatQuestionIdx])
      ? activeChatQuestionIdx
      : session.questions.findIndex(isAskable);
    if (targetIdx >= 0) {
      recordAnswer(targetIdx, text);
      return;
    }

    // No question is open: this is new client text, so it is analysed like the rest (fault F3).
    setSession((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        { id: `u-${Date.now()}`, sender: 'user', text },
        ...(isNonAnswer(text)
          ? [{
              id: `b-noted-${Date.now() + 1}`,
              sender: 'bot',
              animate: true,
              text: 'Okay. I did not change the brief, because this does not add a detail.',
            }]
          : []),
      ],
    }));
    if (!isNonAnswer(text)) {
      reanalyseWith([{ question: '', answer: text }]);
    }
  }

  /** Saves one answer. Vague or "not sure" replies stay Unclear and the question stays open. */
  function recordAnswer(qIdx, answer) {
    const question = session.questions[qIdx];
    const type = inferAnswerType(answer, question?.text || '');
    const { finding, settled } = buildAnswerFinding(answer, question?.text || '', type);

    const nextQuestions = session.questions.map((q, idx) =>
      idx !== qIdx ? q : settled
        ? { ...q, answered: true, notSure: false, answerText: answer }
        : { ...q, notSure: true, answerText: answer }
    );
    const nextIdx = nextQuestions.findIndex(isAskable);
    const stillOpen = nextQuestions.filter((q) => isOpenQuestion(q) && q.selected !== false).length;
    setActiveChatQuestionIdx(nextIdx >= 0 ? nextIdx : null);

    const noted = settled
      ? 'Got it, thanks!'
      : 'Noted. That is not a clear decision yet, so I kept the question open for the client.';
    const reply = nextIdx >= 0
      ? { kind: 'follow-up', text: `${noted}\n\nNext question:\n${nextQuestions[nextIdx].text}` }
      : {
          kind: 'final-brief',
          text: stillOpen > 0
            ? `${noted}\n\nHere is your brief so far. ${stillOpen} question${stillOpen === 1 ? ' is' : 's are'} still open. Copy ${stillOpen === 1 ? 'it' : 'them'} from Findings or send a client link.`
            : `${noted} That covers every question. Here is your project brief.`,
        };

    setSession((prev) => ({
      ...prev,
      findings: [
        finding,
        ...prev.findings
          .filter((f) => !(f.origin === 'user' && f.answer_to && f.answer_to === finding.answer_to))
          .map((f) =>
            settled && f.label === 'missing' && f.type === type && !f.dismissed
              ? { ...f, dismissed: true }
              : f
          ),
      ],
      questions: nextQuestions,
      brief: null,
      prd: null,
      history: [
        makeHistoryEntry(
          settled ? 'Answered question' : 'Question still open',
          `${question?.text?.slice(0, 42) || 'Question'} -> ${answer.slice(0, 40)}`
        ),
        ...(prev.history || []),
      ].slice(0, 40),
      messages: [
        ...prev.messages,
        { id: `u-${Date.now()}`, sender: 'user', text: answer },
        { id: `b-${Date.now() + 1}`, sender: 'bot', animate: true, ...reply },
      ],
      lastUpdatedAt: Date.now(),
    }));
  }

  /** Adds client answers to the request and runs the analysis again. The original text stays as it was. */
  async function reanalyseWith(answers) {
    const current = latestSession.current;
    const texts = new Set(answers.map((a) => a.question));
    setSession((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (texts.has(q.text) ? { ...q, answered: true } : q)),
    }));
    latestSession.current = {
      ...current,
      questions: current.questions.map((q) => (texts.has(q.text) ? { ...q, answered: true } : q)),
    };
    if (current.conversation) {
      await runFullAnalysis('', current.stream, {
        skipUserEcho: true,
        isReanalysis: true,
        conversation: withAnswerMessages(current.conversation, answers),
      });
    } else {
      await runFullAnalysis(
        buildCombinedText(
          current.sourceText,
          answers.map((a) => ({ ...a, question: a.question || 'Extra message' }))
        ),
        current.stream,
        { skipUserEcho: true, isReanalysis: true }
      );
    }
  }

  // --------------------------------------------------------------------------
  // Drawer Finding CRUD, Soft-Dismiss Undo, Quick Relabel & Quote Highlighting
  // --------------------------------------------------------------------------
  function handleFocusFindingFromQuote(findingId) {
    setSelectedFindingId(findingId);
    setFindingFilter('all');
    window.setTimeout(() => {
      const el = findingRefs.current[findingId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  }

  function handleSelectFinding(findingId) {
    setSelectedFindingId((prev) => (prev === findingId ? null : findingId));
    const picked = session.findings.find((f) => f.id === findingId);
    if (session.conversation && picked?.message_id) {
      setChatFocus({ message_id: picked.message_id });
      return;
    }
    const qEl = quoteRefs.current[findingId];
    if (qEl) {
      qEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function handleAcceptFinding(findingId) {
    setSession((prev) => {
      const target = prev.findings.find((f) => f.id === findingId);
      const nextAccepted = target ? !target.accepted : true;
      return {
        ...prev,
        findings: prev.findings.map((f) =>
          f.id === findingId ? { ...f, accepted: nextAccepted } : f
        ),
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry(
            nextAccepted ? 'Accepted AI suggestion' : 'Marked as AI suggestion',
            target ? target.text.slice(0, 64) : 'Updated finding'
          ),
          ...(prev.history || []),
        ].slice(0, 40),
      };
    });
  }

  function handleQuickLabelChange(findingId, newLabel) {
    const item = session.findings.find((f) => f.id === findingId);
    if (newLabel === 'confirmed' && item && !item.source_quote && !item.answer_to) {
      // A missing decision has no client words to confirm, so ask for the decision itself.
      handleStartEditFinding({
        ...item,
        label: 'confirmed',
        text: item.label === 'missing' ? '' : item.text,
        decision_state: 'requested',
      });
      return;
    }
    setSession((prev) => {
      const target = prev.findings.find((f) => f.id === findingId);
      return {
        ...prev,
        findings: prev.findings.map((f) =>
          f.id === findingId
            ? { ...f, label: newLabel, edited: true, accepted: true }
            : f
        ),
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry(
            `Relabelled to ${FINDING_LABELS[newLabel]?.text || newLabel}`,
            target ? target.text.slice(0, 64) : 'Finding relabelled'
          ),
          ...(prev.history || []),
        ].slice(0, 40),
      };
    });
  }

  function handleStartEditFinding(finding) {
    setEditingFindingId(finding.id);
    setEditDraft({
      text: finding.text,
      label: finding.label,
      type: finding.type,
      decision_state: finding.decision_state,
    });
  }

  function handleSaveEditFinding(findingId) {
    if (!editDraft.text.trim()) return;
    setSession((prev) => ({
      ...prev,
      findings: prev.findings.map((f) =>
        f.id === findingId
          ? {
              ...f,
              text: editDraft.text.trim(),
              label: editDraft.label,
              type: editDraft.type,
              decision_state: editDraft.decision_state,
              // Without a client quote this is the builder's own statement, and the screen says so.
              origin: !f.source_quote && editDraft.label === 'confirmed' ? 'user' : f.origin,
              edited: true,
              accepted: true,
            }
          : f
      ),
      brief: null,
      prd: null,
      history: [
        makeHistoryEntry('Edited finding', editDraft.text.trim().slice(0, 64)),
        ...(prev.history || []),
      ].slice(0, 40),
    }));
    setEditingFindingId(null);
  }

  function handleDeleteFinding(findingId) {
    setSession((prev) => {
      const target = prev.findings.find((f) => f.id === findingId);
      return {
        ...prev,
        findings: prev.findings.map((f) =>
          f.id === findingId ? { ...f, dismissed: true } : f
        ),
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry('Removed finding', target ? target.text.slice(0, 64) : 'Item hidden'),
          ...(prev.history || []),
        ].slice(0, 40),
      };
    });
    if (selectedFindingId === findingId) setSelectedFindingId(null);
    announce('Finding removed. Use Undo removals to restore.');
  }

  function handleUndoRemovals() {
    setSession((prev) => ({
      ...prev,
      findings: prev.findings.map((f) => ({ ...f, dismissed: false })),
      brief: null,
      prd: null,
      history: [
        makeHistoryEntry('Restored removed findings', `Restored ${removedCount} finding(s)`),
        ...(prev.history || []),
      ].slice(0, 40),
    }));
    announce('Restored removed findings');
  }

  function handleAddCustomFinding(e) {
    e.preventDefault();
    if (!customDraft.text.trim()) return;
    const item = {
      id: `user-${Date.now()}`,
      label: customDraft.label,
      type: customDraft.type,
      text: customDraft.text.trim(),
      source_quote: null,
      decision_state: customDraft.decision_state,
      origin: 'user',
      accepted: true,
      dismissed: false,
    };
    setSession((prev) => ({
      ...prev,
      findings: [item, ...prev.findings],
      brief: null,
      prd: null,
      history: [
        makeHistoryEntry('Added custom finding', item.text.slice(0, 64)),
        ...(prev.history || []),
      ].slice(0, 40),
    }));
    setCustomDraft({
      text: '',
      label: 'confirmed',
      type: 'feature',
      decision_state: 'requested',
    });
    setAddingCustomFinding(false);
  }

  // --------------------------------------------------------------------------
  // Interactive Questions Manager & Full Client-Answers Re-Analysis (M4, M5, S3)
  // --------------------------------------------------------------------------
  function handleToggleQuestionSelected(idx) {
    setSession((prev) => ({
      ...prev,
      questions: prev.questions.map((q, j) =>
        j === idx ? { ...q, selected: q.selected === false } : q
      ),
    }));
  }

  function handleEditQuestionText(idx, nextText) {
    setSession((prev) => ({
      ...prev,
      questions: prev.questions.map((q, j) =>
        j === idx ? { ...q, text: nextText } : q
      ),
    }));
  }

  function handleMoveQuestion(idx, by) {
    setSession((prev) => {
      const target = idx + by;
      if (target < 0 || target >= prev.questions.length) return prev;
      const next = [...prev.questions];
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        questions: next.map((q, i) => ({ ...q, priority: i + 1 })),
      };
    });
  }

  function handleDeleteQuestion(idx) {
    setSession((prev) => ({
      ...prev,
      questions: prev.questions
        .filter((_, j) => j !== idx)
        .map((q, i) => ({ ...q, priority: i + 1 })),
    }));
  }

  function handleAddQuestion() {
    setSession((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          priority: prev.questions.length + 1,
          text: '',
          selected: true,
          answered: false,
        },
      ],
    }));
  }

  function handleAnswerQuestionInDrawer(qIdx) {
    const answer = questionAnswerInput.trim();
    if (!answer || isAnalyzing) return;
    recordAnswer(qIdx, answer);
    setAnsweringQuestionIdx(null);
    setQuestionAnswerInput('');
    announce('Answer saved');
  }

  async function handleReanalyzeWithClientAnswers() {
    const selectedQs = session.questions.filter(
      (q) => q.selected !== false && q.text && q.text.trim() !== ''
    );
    const paired = selectedQs
      .map((q) => ({
        question: q.text.trim(),
        answer: (clientAnswersDraft[q.text] || '').trim(),
      }))
      .filter((item) => item.answer !== '');

    if (paired.length === 0 || isAnalyzing) return;

    setClientAnswersDraft({});
    await reanalyseWith(paired);
    announce('Findings updated from client answers');
  }

  // --------------------------------------------------------------------------
  // Confirmed-Only 9-Field Brief & Deliverables Checklist Handlers (M2, M7)
  // --------------------------------------------------------------------------
  function handleBriefFieldChange(fieldName, value) {
    setSession((prev) => ({
      ...prev,
      brief: {
        ...effectiveBrief,
        fields: {
          ...effectiveBrief.fields,
          [fieldName]: value.trim() === '' ? null : value,
        },
      },
      history: [
        makeHistoryEntry('Edited brief field', `${fieldName}: ${value.trim() ? value.trim().slice(0, 44) : 'To be confirmed'}`),
        ...(prev.history || []),
      ].slice(0, 40),
    }));
  }

  function handleChecklistItemChange(index, nextText) {
    setSession((prev) => ({
      ...prev,
      brief: {
        ...effectiveBrief,
        checklist: effectiveBrief.checklist.map((item, idx) =>
          idx === index ? { ...item, item: nextText } : item
        ),
      },
    }));
  }

  function handleToggleChecklistConfirmed(index) {
    setSession((prev) => ({
      ...prev,
      brief: {
        ...effectiveBrief,
        checklist: effectiveBrief.checklist.map((item, idx) =>
          idx === index ? { ...item, confirmed: !item.confirmed } : item
        ),
      },
    }));
  }

  function handleAddChecklistItem() {
    setSession((prev) => ({
      ...prev,
      brief: {
        ...effectiveBrief,
        checklist: [
          ...effectiveBrief.checklist,
          { id: `chk-custom-${Date.now()}`, item: '', confirmed: false },
        ],
      },
    }));
  }

  function handleRemoveChecklistItem(index) {
    setSession((prev) => ({
      ...prev,
      brief: {
        ...effectiveBrief,
        checklist: effectiveBrief.checklist.filter((_, idx) => idx !== index),
      },
    }));
  }

  // --------------------------------------------------------------------------
  // Client Approval Status & Version Tracking (C2, C3)
  // --------------------------------------------------------------------------
  function handleSetApprovalStatus(status) {
    const cleanNote = approvalNoteDraft.trim();
    const version = session.briefVersion || 1;
    // If nothing changed since the last save, the decision is about that saved version.
    const savedId = session.briefId && !hasNewChanges ? session.briefId : null;
    const label =
      status === 'approved'
        ? `Recorded approval of brief v${version}`
        : status === 'changes_requested'
        ? `Recorded a change request on v${version}`
        : `Reset brief v${version} to draft`;
    setSession((prev) => ({
      ...prev,
      approvalStatus: status,
      approvalSource: status === 'draft' ? null : 'builder',
      approvalBriefId: status === 'draft' ? null : savedId,
      approvalNote: cleanNote,
      approved:
        status === 'approved'
          ? { briefId: savedId, version, items: agreedLines(effectiveBrief) }
          : status === 'draft' ? null : prev.approved,
      history: [makeHistoryEntry(label, cleanNote || 'Status updated'), ...(prev.history || [])].slice(0, 40),
    }));
    announce(label);
  }

  // --------------------------------------------------------------------------
  // Conflicts in an imported conversation (Round 3, improvement 1)
  // --------------------------------------------------------------------------
  function handleChooseConflict(conflictId, side) {
    const conflict = session.conflicts.find((c) => c.id === conflictId);
    if (!conflict) return;
    const name = TYPE_DISPLAY[conflict.type] || 'Detail';
    setSession((prev) => ({
      ...prev,
      conflicts: prev.conflicts.map((c) => (c.id === conflictId ? { ...c, chosen: side } : c)),
      findings: resolveConflict(prev.findings, conflict, side),
      brief: null,
      prd: null,
      history: [
        makeHistoryEntry(
          side ? 'Settled a conflict' : 'Reopened a conflict',
          side ? `${name}: "${conflict[side].quote}"` : name
        ),
        ...(prev.history || []),
      ].slice(0, 40),
    }));
    announce(side ? `${name} set to ${conflict[side].quote}` : `${name} is open again`);
  }

  function handleImportAnalyse(conversation) {
    setImportOpen(false);
    setSession((prev) => ({ ...prev, entryMode: prev.entryMode || 'paste' }));
    setDrawerTab('findings');
    runFullAnalysis('', null, { conversation });
  }

  // --------------------------------------------------------------------------
  // Saved projects, demo, and replies from the client portal
  // --------------------------------------------------------------------------
  function handleProjectSaved({ projectId, projectName, version, briefId }) {
    setSession((prev) => {
      if (!projectId) {
        return { ...prev, projectId: null, projectName: '', briefId: null, savedVersion: 0, approvalBriefId: null };
      }
      const status = sessionToSave.approvalStatus;
      return {
        ...prev,
        projectId,
        projectName,
        briefId,
        savedVersion: version,
        briefVersion: version,
        savedPrint: briefPrint(effectiveBrief, safeQuestions),
        approvalStatus: status,
        approvalSource: sessionToSave.approvalSource,
        approvalNote: sessionToSave.approvalNote,
        approvalBriefId: status === 'draft' ? null : briefId,
        approved: status === 'approved' ? { ...prev.approved, briefId, version } : prev.approved,
        history: [
          makeHistoryEntry('Saved project', `"${projectName}" saved as version ${version}`),
          ...(prev.history || []),
        ].slice(0, 40),
      };
    });
    if (projectId) announce(`Project saved as version ${version}`);
  }

  /** One-click save from the client link panel. Opens the sign-in window if needed. */
  async function handleQuickSave() {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (!(await getCurrentUser())) {
        setAccountOpen(true);
        return;
      }
      handleProjectSaved(
        await saveProject({
          session: sessionToSave,
          brief: effectiveBrief,
          prd: effectivePrd,
          quotes: briefSources,
          name: session.projectName || effectiveTracker.projectTitle || session.sourceText.replace(/\s+/g, ' ').slice(0, 48),
        })
      );
    } catch (e) {
      setApiNotice(e.message || 'Could not save. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleOpenSavedProject(loaded) {
    const restored = {
      ...createFreshSession(),
      ...loaded,
      roleConfirmed: true,
      findings: Array.isArray(loaded.findings) ? loaded.findings : [],
      questions: Array.isArray(loaded.questions) ? loaded.questions : [],
      conflicts: Array.isArray(loaded.conflicts) ? loaded.conflicts : [],
      tracker:
        loaded.tracker && Array.isArray(loaded.tracker.milestones)
          ? loaded.tracker
          : createDefaultTracker(),
      history: [
        makeHistoryEntry('Opened saved project', `"${loaded.projectName}" (version ${loaded.savedVersion})`),
        ...(Array.isArray(loaded.history) ? loaded.history : []),
      ].slice(0, 40),
    };
    // The snapshot was taken just before this version got its number, so fill in what it belongs to.
    if (restored.approvalStatus !== 'draft') restored.approvalBriefId = loaded.briefId;
    if (restored.approvalStatus === 'approved') {
      restored.approved = { ...restored.approved, briefId: loaded.briefId, version: loaded.savedVersion };
    }
    const computed = buildBriefFromFindings(restored.findings);
    restored.savedPrint = briefPrint(
      restored.brief?.fields
        ? { ...computed, ...restored.brief, fields: { ...computed.fields, ...restored.brief.fields } }
        : computed,
      restored.questions
    );
    setSession(restored);
    setApprovalNoteDraft(restored.approvalNote || '');
    setSavedResumeCandidate(null);
    setActiveChatQuestionIdx(null);
    setWorkspaceView('chat');
    setDrawerTab('findings');
    setDrawerOpen(Boolean(restored.sourceText));
    announce(`Opened project ${loaded.projectName}`);
  }

  function handleStartDemo(canSave) {
    const conflicts = mergeConflicts([], detectConflicts(SAMPLE_CONVERSATION.messages));
    setSavedResumeCandidate(null);
    setWorkspaceView('chat');
    setDrawerTab('findings');
    setDrawerOpen(window.innerWidth >= 768);
    setSession({
      ...createFreshSession(),
      selectedRole: 'freelancer',
      roleConfirmed: true,
      entryMode: 'paste',
      stream: 'Web/App Dev',
      projectName: SAMPLE_NAME,
      conversation: SAMPLE_CONVERSATION,
      sourceText: SAMPLE_CONVERSATION.messages.map((m) => m.text).join('\n'),
      findings: applyConflicts(SAMPLE_FINDINGS, conflicts),
      conflicts,
      questions: SAMPLE_QUESTIONS,
      messages: [{ id: `b-demo-${Date.now()}`, sender: 'bot', kind: 'demo', animate: false, text: SAMPLE_GUIDE }],
      history: [makeHistoryEntry('Opened the demo', 'Sample project')],
    });
    if (!canSave) {
      setApiNotice('The demo login is not available right now. You can explore everything except saving and client links.');
    }
  }

  /** Answers and decisions from the portal reach the workspace here (I2.5). */
  async function handleClientReplies(rows) {
    const current = latestSession.current;
    const decision = rows.filter((r) => r.kind === 'decision').at(-1);
    const answers = rows.filter((r) => r.kind === 'answer').map((r) => ({ question: r.question, answer: r.answer }));
    const unsure = new Set(rows.filter((r) => r.kind === 'not_sure').map((r) => r.question));

    let approved = null;
    if (decision?.decision === 'approved') {
      const version = await loadBriefVersion(decision.brief_id).catch(() => null);
      approved = {
        briefId: decision.brief_id,
        version: version?.version ?? current.briefVersion,
        items: version?.content?.brief ? agreedLines(version.content.brief) : agreedLines(effectiveBrief),
      };
    }
    const lines = [
      decision
        ? decision.decision === 'approved'
          ? `The client approved version ${approved.version}.`
          : `The client asked for changes: "${decision.comment}"`
        : 'The client replied.',
      ...answers.map((a) => `• ${a.question}\n  "${a.answer}"`),
      ...[...unsure].map((q) => `• ${q}\n  Not sure yet, so it stays open.`),
      ...(answers.length ? ['I am updating the findings with these answers. Save a new version when you are ready.'] : []),
    ];
    const aboutThisVersion = decision && decision.brief_id === current.briefId;
    setSession((prev) => ({
      ...prev,
      ...(aboutThisVersion
        ? {
            approvalStatus: decision.decision,
            approvalSource: 'client',
            approvalBriefId: decision.brief_id,
            approvalNote: decision.comment || '',
          }
        : {}),
      approved: approved || prev.approved,
      questions: prev.questions.map((q) => (unsure.has(q.text) ? { ...q, notSure: true } : q)),
      history: [
        makeHistoryEntry(decision ? 'Client decision received' : 'Client answers received', lines[0]),
        ...(prev.history || []),
      ].slice(0, 40),
      messages: [
        ...prev.messages,
        { id: `b-client-${Date.now()}`, sender: 'bot', kind: 'client-reply', animate: false, text: lines.join('\n') },
      ],
      lastUpdatedAt: Date.now(),
    }));
    announce(lines[0]);
    if (answers.length) {
      latestSession.current = {
        ...current,
        questions: current.questions.map((q) => (unsure.has(q.text) ? { ...q, notSure: true } : q)),
      };
      await reanalyseWith(answers);
    }
  }
  clientReplyHandler.current = handleClientReplies;

  // --------------------------------------------------------------------------
  // PRD Inline Editing & Gemini Polish
  // --------------------------------------------------------------------------
  function handlePrdFieldChange(field, value) {
    setSession((prev) => ({
      ...prev,
      prd: {
        ...effectivePrd,
        [field]: value,
      },
    }));
  }

  async function handlePolishPrdWithGemini() {
    const active = activeFindings;
    if (active.length === 0 || isPolishingPrd) return;

    setIsPolishingPrd(true);
    setApiNotice(null);

    try {
      const { ok, data } = await callFunction('refine-prd', {
        stream: session.stream,
        role: session.selectedRole,
        sourceText: session.sourceText,
        acceptedFindings: active,
        openQuestions: session.questions.filter(isOpenQuestion),
      });
      if (!ok || !data.prd) {
        setApiNotice(
          data.error ||
            'Could not polish the PRD with AI right now. Direct inline editing remains available.'
        );
        return;
      }

      setSession((prev) => ({
        ...prev,
        prd: {
          ...effectivePrd,
          ...data.prd,
        },
        history: [
          makeHistoryEntry('Polished PRD with Gemini', 'Refined prose strictly from active findings'),
          ...(prev.history || []),
        ].slice(0, 40),
      }));
    } catch {
      setApiNotice(
        'Could not connect to Gemini PRD polish endpoint. Direct inline editing remains available.'
      );
    } finally {
      setIsPolishingPrd(false);
    }
  }

  // ==========================================================================
  // VIEW 1: DEDICATED ROLE CONFIRMATION GATE (Cosmic Blue Glass Theme)
  // ==========================================================================
  if (!session.roleConfirmed) {
    return (
      <div className="min-h-screen min-h-dvh slate-ambient-bg text-[#F0F9FF] flex flex-col">
        <AmbientStarfield />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#063b54] focus:text-white focus:border focus:border-sky-300/50 focus:text-xs focus:font-semibold focus:shadow-lg"
        >
          Skip to content
        </a>
        <div aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </div>

        <AccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          session={sessionToSave}
          brief={effectiveBrief}
          prd={effectivePrd}
          quotes={briefSources}
          onSaved={handleProjectSaved}
          onOpenProject={handleOpenSavedProject}
        />

        {/* Cosmic-Blue Frosted Glass Top Bar (Edge-to-Edge) */}
        <header className="w-full border-b border-sky-300/25 glossy-bar">
          <div className="w-full px-4 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-6">
            <div className="inline-flex items-center gap-2.5 shrink-0">
              <BrandMark size="md" />
              <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
                BriefReady
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="ml-auto mr-2 min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold crystal-btn rounded-xl cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>My Projects</span>
            </button>
            {savedResumeCandidate && (
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={handleResumeSavedSession}
                  className="px-4 py-2 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Resume Saved Brief</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Future Features Strip */}
        <FutureFeaturesScroller />

        {/* Spacious Responsive Role Gate Canvas */}
        <main
          id="main-content"
          className="flex-1 flex items-center justify-center px-3.5 sm:px-8 lg:px-12 py-6 sm:py-10 lg:py-12"
        >
          <div className="w-full max-w-[1280px] mx-auto">
            <div className="mb-5 sm:mb-6 lg:mb-8 p-5 sm:p-9 lg:p-11 rounded-2xl sm:rounded-3xl card-elevated border border-sky-300/30">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-6 mb-5 sm:mb-6 section-fade-up">
                <div className="logo-hero-wrap shrink-0 self-start sm:self-auto">
                  <span aria-hidden="true" className="logo-hero-aura" />
                  <div className="logo-hero-medallion w-24 h-18 sm:w-32 sm:h-24 rounded-2xl p-1.5 flex items-center justify-center">
                    <img
                      src={BRIEFREADY_LOGO_SRC}
                      alt="BriefReady — Prepare. Check. Deliver."
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain logo-blend-img"
                    />
                  </div>
                </div>
                <div>
                  <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                    BriefReady
                  </div>
                  <p className="text-xs sm:text-sm font-semibold tracking-wide text-sky-200 mt-0.5">
                    Prepare · Check · Deliver
                  </p>
                  <p className="text-xs sm:text-sm text-sky-100/75 mt-0.5">
                    Confirm your role to unlock the scoping workspace
                  </p>
                </div>
              </div>

              <WordRevealHeadline
                text="Who are you?"
                className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-white text-balance leading-[1.12]"
              />

              <p className="mt-3 sm:mt-4 text-[15px] sm:text-[17px] leading-[1.65] sm:leading-[1.68] text-sky-100/85 max-w-4xl stagger-fade-1">
                Turn informal client chats and rough ideas into{' '}
                <RotatingHeroKeyword /> priced in Indian Rupees (₹)—with every requirement
                verified word-for-word against the original request.
              </p>
            </div>

            <div className="mb-5 sm:mb-6">
              <DemoButton onStart={handleStartDemo} />
            </div>

            {/* Two Cosmic-Blue Frosted Glass Role Selection Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 lg:gap-7 stagger-fade-2">
              <button
                type="button"
                onClick={() =>
                  setSession((prev) => ({
                    ...prev,
                    selectedRole: prev.selectedRole === 'client' ? null : 'client',
                  }))
                }
                aria-pressed={session.selectedRole === 'client'}
                className={`group text-left p-5 sm:p-8 lg:p-10 md:min-h-[245px] flex flex-col justify-between rounded-2xl border card-elevated card-elevated-hover cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/50 ${
                  session.selectedRole === 'client'
                    ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/65'
                    : 'border-sky-300/30 hover:border-sky-300/65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all border ${
                        session.selectedRole === 'client'
                          ? 'btn-cosmic-active'
                          : 'bg-[#063b54]/70 border-sky-300/35 text-sky-100 group-hover:bg-sky-500/20 group-hover:text-white'
                      }`}
                    >
                      <User className="w-5 h-5" />
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                        session.selectedRole === 'client'
                          ? 'bg-[#063b54] border-[#38BDF8] text-white shadow-[0_0_12px_rgba(56,189,248,0.65)]'
                          : 'border-sky-300/45 bg-[#063b54]/65'
                      }`}
                    >
                      {session.selectedRole === 'client' && (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </div>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    I&apos;m a User (Client)
                  </h2>
                  <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-sky-100/80">
                    Sharpen an existing rough idea or build a clear, freelancer-ready project brief
                    step-by-step with ₹ budget ranges.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-sky-300/25 flex items-center justify-between gap-2 text-xs sm:text-[13px] font-semibold text-sky-100">
                  <span>Improve rough idea · Build from scratch</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSession((prev) => ({
                    ...prev,
                    selectedRole: prev.selectedRole === 'freelancer' ? null : 'freelancer',
                  }))
                }
                aria-pressed={session.selectedRole === 'freelancer'}
                className={`group text-left p-5 sm:p-8 lg:p-10 md:min-h-[245px] flex flex-col justify-between rounded-2xl border card-elevated card-elevated-hover cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/50 ${
                  session.selectedRole === 'freelancer'
                    ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/65'
                    : 'border-sky-300/30 hover:border-sky-300/65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all border ${
                        session.selectedRole === 'freelancer'
                          ? 'btn-cosmic-active'
                          : 'bg-[#063b54]/70 border-sky-300/35 text-sky-100 group-hover:bg-sky-500/20 group-hover:text-white'
                      }`}
                    >
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                        session.selectedRole === 'freelancer'
                          ? 'bg-[#063b54] border-[#38BDF8] text-white shadow-[0_0_12px_rgba(56,189,248,0.65)]'
                          : 'border-sky-300/45 bg-[#063b54]/65'
                      }`}
                    >
                      {session.selectedRole === 'freelancer' && (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </div>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    I&apos;m a Freelancer
                  </h2>
                  <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-sky-100/80">
                    Paste messy WhatsApp or email client requests, flag vague terms and current
                    practices, and copy crisp follow-up questions.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-sky-300/25 flex items-center justify-between gap-2 text-xs sm:text-[13px] font-semibold text-sky-100">
                  <span>Paste client request · Sample bakery audit</span>
                </div>
              </button>
            </div>

            {/* Explicit Confirmation Action Bar */}
            <div className="mt-5 sm:mt-6 lg:mt-8 p-4 sm:px-8 sm:py-6 rounded-2xl card-elevated border border-sky-300/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 sm:gap-4 stagger-fade-3">
              <p className="text-xs sm:text-sm text-sky-100/85">
                {session.selectedRole
                  ? `Selected: ${
                      session.selectedRole === 'client'
                        ? 'User (Client)'
                        : 'Freelancer'
                    }. Confirm to open your tailored scoping chat.`
                  : 'Select either role above to unlock the chat workspace.'}
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  disabled={!session.selectedRole}
                  onClick={handleConfirmRole}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                    session.selectedRole
                      ? 'glossy-btn active:scale-[0.98] cursor-pointer'
                      : 'bg-[#063b54]/50 text-sky-200/45 border border-sky-300/20 cursor-not-allowed'
                  }`}
                >
                  <span>
                    {session.selectedRole === 'client'
                      ? 'Confirm & Enter as Client'
                      : session.selectedRole === 'freelancer'
                      ? 'Confirm & Enter as Freelancer'
                      : 'Confirm & Continue'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 2: FULL-WIDTH CHAT WORKSPACE + SLIDE-OVER BRIEF/PRD DRAWER
  // ==========================================================================
  const currentScratchStepKey =
    session.scratchStepIndex >= 0
      ? SCRATCH_STEP_ORDER[session.scratchStepIndex]
      : null;

  const currentScratchQuestion = currentScratchStepKey
    ? SCRATCH_QUESTIONS[currentScratchStepKey]
    : null;

  const currentScratchOptions = currentScratchQuestion
    ? currentScratchQuestion.options ||
      currentScratchQuestion.optionsByStream?.[session.stream] ||
      currentScratchQuestion.optionsByStream?.General ||
      []
    : [];

  const isMultiScratchStep = Boolean(currentScratchQuestion?.multi);

  const selectedQuestionsList = session.questions.filter(
    (q) => q.selected !== false && q.text && q.text.trim() !== ''
  );

  const hasClientAnswersToRun = selectedQuestionsList.some(
    (q) => (clientAnswersDraft[q.text] || '').trim() !== ''
  );

  return (
    <div className="workspace-viewport slate-ambient-bg text-[#F0F9FF] flex flex-col">
      <AmbientStarfield />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#063b54] focus:text-white focus:border focus:border-sky-300/50 focus:text-xs focus:font-semibold focus:shadow-lg print:hidden"
      >
        Skip to content
      </a>
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <AccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          session={sessionToSave}
          brief={effectiveBrief}
          prd={effectivePrd}
          quotes={briefSources}
          onSaved={handleProjectSaved}
          onOpenProject={handleOpenSavedProject}
        />
        <ImportChat
          open={importOpen}
          initialText={importText}
          onClose={() => setImportOpen(false)}
          onAnalyse={handleImportAnalyse}
          onUseAsText={(text) => {
            setImportOpen(false);
            setComposerText(text.trim());
            composerRef.current?.focus();
          }}
        />

      {/* Cosmic-Blue Frosted Glass Top Bar (Edge-to-Edge across mobile & laptop) */}
      <header className="shrink-0 z-20 w-full border-b border-sky-300/25 glossy-bar print:hidden">
        <div className="w-full px-3 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-3 lg:gap-6">
          {/* Zone 1: Brand Wordmark + Mobile/Tablet Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 -ml-1 rounded-xl crystal-btn active:scale-[0.96] transition-all cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleResetToRoleGate}
              aria-label="BriefReady, back to the start screen"
              className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-base sm:text-xl font-bold tracking-tight text-white hover:text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandMark size="md" />
              <span className="hidden min-[430px]:inline">BriefReady</span>
            </button>
          </div>

          {/* Zone 2: Laptop/Desktop Single-Line Nav Links with Luminous Sky-Blue Accents */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium text-sky-100/80">
            <button
              type="button"
              onClick={handleResetToRoleGate}
              className="relative py-2 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch Role
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceView('chat');
                setDrawerTab('findings');
                setDrawerOpen(true);
              }}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceView === 'chat' && drawerOpen && drawerTab === 'findings'
                  ? 'text-white font-semibold'
                  : 'hover:text-white'
              }`}
            >
              <span>Findings</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)] transition-all duration-200 ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'findings'
                    ? 'opacity-100 scale-x-100'
                    : 'opacity-0 scale-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceView('chat');
                setDrawerTab('brief');
                setDrawerOpen(true);
              }}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceView === 'chat' && drawerOpen && drawerTab === 'brief'
                  ? 'text-white font-semibold'
                  : 'hover:text-white'
              }`}
            >
              <span>Draft Brief</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)] transition-all duration-200 ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'brief'
                    ? 'opacity-100 scale-x-100'
                    : 'opacity-0 scale-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceView('chat');
                setDrawerTab('prd');
                setDrawerOpen(true);
              }}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceView === 'chat' && drawerOpen && drawerTab === 'prd'
                  ? 'text-white font-semibold'
                  : 'hover:text-white'
              }`}
            >
              <span>Final PRD</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)] transition-all duration-200 ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'prd'
                    ? 'opacity-100 scale-x-100'
                    : 'opacity-0 scale-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setWorkspaceView((prev) => (prev === 'tracker' ? 'chat' : 'tracker'));
              }}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceView === 'tracker'
                  ? 'text-white font-semibold'
                  : 'hover:text-white'
              }`}
            >
              <span>
                Tracker{' '}
                <span className="font-mono-tabular text-xs opacity-85">
                  ({trackerStats.overallPercent}%)
                </span>
              </span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)] transition-all duration-200 ${
                  workspaceView === 'tracker'
                    ? 'opacity-100 scale-x-100'
                    : 'opacity-0 scale-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleShareProgressLink}
              className={`relative py-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                copiedAction === 'progress-share'
                  ? 'text-[#5EEAD4] font-semibold'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>
                {copiedAction === 'progress-share' ? 'Progress Copied' : 'Share Progress'}
              </span>
            </button>
          </nav>

          {/* Zone 3: Primary Cosmic-Blue Glass Action Button */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={session.projectId ? `Saved project ${session.projectName}. Open My Projects` : 'Save project or open My Projects'}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs font-semibold crystal-btn rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {session.projectId ? (hasNewChanges ? 'Save changes' : `Saved v${session.savedVersion}`) : 'Save'}
              </span>
            </button>
            {workspaceView === 'tracker' ? (
              <button
                type="button"
                onClick={() => setWorkspaceView('chat')}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Back to Chat</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setWorkspaceView('chat');
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {counts.total > 0 ? `Open Brief (${counts.total})` : 'Open Brief'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Side-by-Side Split Workspace (Chat + Brief & PRD) OR Project Progress Tracker Section */}
      <div className="workspace-shell flex-1 min-h-0 flex overflow-hidden print:hidden">
        {workspaceView === 'tracker' ? (
          <main
            id="main-content"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll"
          >
            <div className="max-w-[1240px] mx-auto px-3.5 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-5 sm:space-y-6">
              {/* Shared Progress Loaded Banner */}
              {sharedProgressBanner && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-teal-950/65 border border-teal-400/50 text-xs text-teal-100">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#5EEAD4]" />
                    <span>
                      Opened shared project progress link. Both client and freelancer can update milestones here and click <strong>Share Progress Link</strong> to send back the latest status.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSharedProgressBanner(false)}
                    className="text-teal-200 hover:text-white cursor-pointer shrink-0"
                    aria-label="Dismiss banner"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Tracker Top Header inside Cosmic-Blue Glass Card */}
              <div className="card-elevated border border-sky-300/30 rounded-2xl p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-sky-200/80 mb-1">
                    <span className="font-semibold text-white">
                      {session.selectedRole === 'client' ? 'Client View' : 'Freelancer View'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Shared Project Progress Tracker</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.stream}</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    {effectiveTracker.projectTitle || 'Project Work Tracker'}
                  </h1>
                  <p className="text-sm text-sky-100/80 mt-1">
                    Track milestone completion in real time so both client and freelancer stay aligned on how much work is done.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {session.sourceText && (
                    <button
                      type="button"
                      onClick={handleSyncMilestonesFromBrief}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold glossy-btn rounded-xl transition-all whitespace-nowrap cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>Sync from Brief</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyProgressSummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold glossy-btn rounded-xl transition-all whitespace-nowrap cursor-pointer"
                  >
                    {copiedAction === 'progress-summary' ? (
                      <Check className="w-3.5 h-3.5 text-[#5EEAD4]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedAction === 'progress-summary' ? 'Summary Copied' : 'Copy Summary'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareProgressLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                  >
                    {copiedAction === 'progress-share' ? (
                      <Check className="w-3.5 h-3.5 text-[#5EEAD4]" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedAction === 'progress-share'
                        ? 'Progress Link Copied'
                        : 'Share Progress Link'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Overall Completion & Project Metadata Card */}
              <div className="card-elevated border border-sky-300/30 rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-sky-200/80">
                      Overall Work Completed
                    </span>
                    <div className="flex items-baseline gap-3">
                      <span className="font-display font-mono-tabular text-4xl sm:text-5xl font-bold text-white">
                        {trackerStats.overallPercent}%
                      </span>
                      <span className="text-xs text-sky-100/75">
                        {trackerStats.doneCount} of {trackerStats.totalCount} milestones done ·{' '}
                        {trackerStats.clientVerifiedCount} client verified
                      </span>
                    </div>
                  </div>

                  {/* Clean 4-Metric Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#063b54]/65 border border-sky-300/25">
                      <div className="text-[11px] text-sky-200/75">Done</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#5EEAD4]">
                        {trackerStats.doneCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#063b54]/65 border border-sky-300/25">
                      <div className="text-[11px] text-sky-200/75">In Progress</div>
                      <div className="font-mono-tabular text-lg font-bold text-sky-300">
                        {trackerStats.inProgressCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#063b54]/65 border border-sky-300/25">
                      <div className="text-[11px] text-sky-200/75">In Review</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#FCD34D]">
                        {trackerStats.inReviewCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#063b54]/65 border border-sky-300/25">
                      <div className="text-[11px] text-sky-200/75">Verified</div>
                      <div className="font-mono-tabular text-lg font-bold text-white">
                        {trackerStats.clientVerifiedCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cosmic Sky-Blue Glass Progress Bar */}
                <div
                  className="w-full h-3.5 rounded-full bg-[#053147]/80 border border-sky-300/35 overflow-hidden p-0.5"
                  role="progressbar"
                  aria-valuenow={trackerStats.overallPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Overall project completion percentage"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#22D3EE] to-[#2DD4BF] shadow-[0_0_14px_rgba(56,189,248,0.65)] transition-all duration-300"
                    style={{ width: `${trackerStats.overallPercent}%` }}
                  />
                </div>

                {/* Editable Shared Project Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-sky-300/25">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                      Project Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.projectTitle}
                      onChange={(e) => updateTrackerMeta('projectTitle', e.target.value)}
                      placeholder="e.g. Bakery Website Launch"
                      className="w-full px-3 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                      Client Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.clientName}
                      onChange={(e) => updateTrackerMeta('clientName', e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="w-full px-3 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                      Freelancer Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.freelancerName}
                      onChange={(e) => updateTrackerMeta('freelancerName', e.target.value)}
                      placeholder="e.g. Aarav Patel"
                      className="w-full px-3 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                      Target Delivery
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.targetDate}
                      onChange={(e) => updateTrackerMeta('targetDate', e.target.value)}
                      placeholder="e.g. 25 May 2026"
                      className="w-full px-3 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                      Budget (₹)
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.budgetLabel}
                      onChange={(e) => updateTrackerMeta('budgetLabel', e.target.value)}
                      placeholder="e.g. ₹25,000"
                      className="w-full px-3 py-2 text-xs font-mono-tabular text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </label>
                </div>
              </div>

              {/* Milestones & Deliverables Section */}
              <div className="card-elevated border border-sky-300/30 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Milestones &amp; Work Breakdown
                    </h2>
                    <p className="text-xs text-sky-100/75">
                      Update completion sliders and notes as work progresses; clients can verify finished deliverables.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddMilestone((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                      showAddMilestone
                        ? 'glossy-btn btn-cosmic-active'
                        : 'glossy-btn'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Milestone</span>
                  </button>
                </div>

                {showAddMilestone && (
                  <form
                    onSubmit={handleAddMilestone}
                    className="p-3.5 sm:p-4 rounded-xl bg-[#063b54]/70 border border-sky-300/30 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
                  >
                    <label className="sm:col-span-2 lg:col-span-5 block">
                      <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                        Milestone / Deliverable Title
                      </span>
                      <input
                        type="text"
                        required
                        value={newMilestoneDraft.title}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, title: e.target.value }))
                        }
                        placeholder="e.g. Responsive Landing Page & Contact Form"
                        className="w-full px-3 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/80 border border-sky-300/35 rounded-lg focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                    <label className="lg:col-span-2 block">
                      <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                        Owner
                      </span>
                      <select
                        value={newMilestoneDraft.owner}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, owner: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 text-xs text-white bg-[#053349]/80 border border-sky-300/35 rounded-lg focus:outline-none focus:border-[#38BDF8]"
                      >
                        <option value="Freelancer">Freelancer</option>
                        <option value="Client">Client</option>
                        <option value="Both">Both</option>
                      </select>
                    </label>
                    <label className="lg:col-span-2 block">
                      <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                        Due Date
                      </span>
                      <input
                        type="text"
                        value={newMilestoneDraft.dueDate}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, dueDate: e.target.value }))
                        }
                        placeholder="e.g. 18 May"
                        className="w-full px-2.5 py-2 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/80 border border-sky-300/35 rounded-lg focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                    <label className="lg:col-span-2 block">
                      <span className="block text-[11px] font-medium text-sky-200/80 mb-1">
                        Value (₹)
                      </span>
                      <input
                        type="text"
                        value={newMilestoneDraft.amountInr}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, amountInr: e.target.value }))
                        }
                        placeholder="₹5,000"
                        className="w-full px-2.5 py-2 text-xs font-mono-tabular text-white placeholder:text-sky-200/45 bg-[#053349]/80 border border-sky-300/35 rounded-lg focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                    <div className="sm:col-span-2 lg:col-span-1 flex items-center justify-end gap-1.5">
                      <button
                        type="submit"
                        className="w-full px-3 py-2 text-xs font-semibold glossy-btn rounded-lg cursor-pointer"
                      >
                        <span>Add</span>
                      </button>
                    </div>
                  </form>
                )}

                {effectiveTracker.milestones.length === 0 ? (
                  <div className="py-10 text-center text-sm text-sky-100/75">
                    No milestones added yet. Click <strong>Add Milestone</strong> or sync deliverables from your brief.
                  </div>
                ) : (
                  <div className="divide-y divide-sky-300/20">
                    {effectiveTracker.milestones.map((ms, idx) => (
                      <div key={ms.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[220px] space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tabular text-xs font-semibold text-sky-200/80">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <input
                                type="text"
                                value={ms.title}
                                onChange={(e) =>
                                  handleUpdateMilestone(ms.id, { title: e.target.value })
                                }
                                aria-label={`Milestone ${idx + 1} title`}
                                className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-white focus:outline-none focus:bg-[#053349]/80 focus:px-2 py-0.5 rounded-lg"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pl-0 sm:pl-6 text-xs text-sky-200/75">
                              <label className="inline-flex items-center gap-1">
                                <span>Owner:</span>
                                <select
                                  value={ms.owner}
                                  onChange={(e) =>
                                    handleUpdateMilestone(ms.id, { owner: e.target.value })
                                  }
                                  className="bg-transparent font-medium text-sky-100 focus:outline-none cursor-pointer"
                                >
                                  <option value="Freelancer">Freelancer</option>
                                  <option value="Client">Client</option>
                                  <option value="Both">Both</option>
                                </select>
                              </label>
                              <span aria-hidden="true">·</span>
                              <label className="inline-flex items-center gap-1">
                                <span>Due:</span>
                                <input
                                  type="text"
                                  value={ms.dueDate || ''}
                                  onChange={(e) =>
                                    handleUpdateMilestone(ms.id, { dueDate: e.target.value })
                                  }
                                  placeholder="Set date"
                                  className="w-24 bg-transparent text-sky-100 placeholder:text-sky-200/45 focus:outline-none focus:bg-[#053349]/80 rounded px-1"
                                />
                              </label>
                              <span aria-hidden="true">·</span>
                              <label className="inline-flex items-center gap-1">
                                <span>Share:</span>
                                <input
                                  type="text"
                                  value={ms.amountInr || ''}
                                  onChange={(e) =>
                                    handleUpdateMilestone(ms.id, { amountInr: e.target.value })
                                  }
                                  placeholder="₹ amount"
                                  className="w-24 font-mono-tabular bg-transparent text-sky-100 placeholder:text-sky-200/45 focus:outline-none focus:bg-[#053349]/80 rounded px-1"
                                />
                              </label>
                            </div>
                          </div>

                          {/* Right Controls: Status + Client Verify + Delete */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              value={ms.status}
                              onChange={(e) =>
                                handleUpdateMilestone(ms.id, { status: e.target.value })
                              }
                              aria-label={`Milestone ${idx + 1} status`}
                              className={`px-2.5 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none cursor-pointer ${
                                ms.status === 'done'
                                  ? 'bg-teal-950/75 border-teal-400/55 text-[#5EEAD4]'
                                  : ms.status === 'in_review'
                                  ? 'bg-amber-950/75 border-amber-400/55 text-[#FCD34D]'
                                  : ms.status === 'in_progress'
                                  ? 'bg-[#084c66]/85 border-sky-400/60 text-sky-100'
                                  : 'bg-[#063b54]/75 border-sky-300/35 text-sky-200/85'
                              }`}
                            >
                              <option value="pending">Not Started</option>
                              <option value="in_progress">In Progress</option>
                              <option value="in_review">Ready for Review</option>
                              <option value="done">Done</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleToggleClientVerified(ms.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap cursor-pointer ${
                                ms.clientApproved
                                  ? 'crystal-btn btn-cosmic-active'
                                  : 'crystal-btn'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{ms.clientApproved ? 'Client Verified' : 'Verify Done'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(ms.id)}
                              aria-label={`Delete milestone ${ms.title}`}
                              className="p-1.5 text-sky-200/70 hover:text-[#FCA5A5] rounded-lg hover:bg-rose-500/20 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Interactive Slider + Progress Note */}
                        <div className="pl-0 sm:pl-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                          <div className="md:col-span-5 flex items-center gap-3">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={Number(ms.percent) || 0}
                              onChange={(e) =>
                                handleUpdateMilestone(ms.id, {
                                  percent: Number(e.target.value),
                                })
                              }
                              aria-label={`${ms.title} completion percent`}
                              className="flex-1 accent-[#38BDF8] cursor-pointer"
                            />
                            <span className="font-mono-tabular text-xs font-bold text-white w-10 text-right">
                              {Number(ms.percent) || 0}%
                            </span>
                          </div>
                          <div className="md:col-span-7">
                            <input
                              type="text"
                              value={ms.note || ''}
                              onChange={(e) =>
                                handleUpdateMilestone(ms.id, { note: e.target.value })
                              }
                              placeholder="Add work status note or preview link for the other side…"
                              className="w-full px-3 py-1.5 text-xs text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Shared Client & Freelancer Updates Log */}
              <div className="card-elevated border border-sky-300/30 rounded-2xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Progress Updates Log
                  </h2>
                  <p className="text-xs text-sky-100/75">
                    Leave quick status notes so both client and freelancer see the latest work done before sharing the link.
                  </p>
                </div>

                <form onSubmit={handlePostProgressUpdate} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={progressUpdateText}
                    onChange={(e) => setProgressUpdateText(e.target.value)}
                    placeholder={`Post an update as ${
                      session.selectedRole === 'client' ? 'Client' : 'Freelancer'
                    } (e.g. Finished homepage responsive layout, ready for review)…`}
                    className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-sky-200/45 bg-[#053349]/75 border border-sky-300/35 rounded-xl focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25"
                  />
                  <button
                    type="submit"
                    disabled={!progressUpdateText.trim()}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      progressUpdateText.trim()
                        ? 'glossy-btn cursor-pointer'
                        : 'bg-[#063b54]/50 text-sky-200/45 border border-sky-300/20 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post Update</span>
                  </button>
                </form>

                {effectiveTracker.updates.length === 0 ? (
                  <p className="text-xs text-sky-100/75 py-2">
                    No updates logged yet. Post your first milestone check-in above.
                  </p>
                ) : (
                  <ul className="divide-y divide-sky-300/20">
                    {effectiveTracker.updates.map((upd) => (
                      <li key={upd.id} className="py-3 first:pt-1 last:pb-0">
                        <div className="flex items-center gap-2 text-[11px] text-sky-200/75 mb-0.5">
                          <span className="font-semibold text-white">{upd.author}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Clock className="w-3 h-3" />
                            {new Date(upd.timestamp).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-sm text-sky-50 leading-relaxed">{upd.text}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </main>
        ) : (
          <>
        {/* LEFT PANE: Chat Transcript + Static Bottom Composer */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col h-full overflow-hidden">
          {/* Context Sub-Strip */}
          <div className="shrink-0 border-b border-sky-300/25 glossy-bar">
        <div className="w-full px-3.5 sm:px-6 lg:px-10 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs text-sky-100/80">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">
              {session.selectedRole === 'client' ? 'Client Workspace' : 'Freelancer Workspace'}
            </span>
            <span aria-hidden="true" className="text-sky-300/50">·</span>
            <span>Stream: {session.stream}</span>
            {session.sourceText && (
              <>
                <span aria-hidden="true" className="text-sky-300/50">·</span>
                <button
                  type="button"
                  onClick={() => setShowStreamPicker((v) => !v)}
                  className="font-semibold text-sky-200 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  Change stream
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleResetToRoleGate}
              className="hidden sm:inline-flex items-center gap-1.5 text-sky-100/85 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>New Session</span>
            </button>
          </div>
        </div>

        {/* Inline Stream Switcher Bar */}
        {showStreamPicker && (
          <div className="border-t border-sky-300/25 bg-[#063b54]/75 backdrop-blur-[4px]">
            <div className="w-full px-3.5 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-sky-100/80 mr-1">
                Switch stream:
              </span>
              {STREAMS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleChangeStream(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all whitespace-nowrap cursor-pointer ${
                    session.stream === st
                      ? 'crystal-btn btn-cosmic-active'
                      : 'crystal-btn'
                  }`}
                >
                  <span>{st}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Honest Non-Blocking API Degradation Notice */}
      {apiNotice && (
        <div
          role="alert"
          className="shrink-0 border-b border-amber-400/45 bg-amber-950/75 backdrop-blur-[4px] print:hidden"
        >
          <div className="w-full px-3.5 sm:px-6 lg:px-10 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-100">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#FCD34D]" />
              <span className="break-words">{apiNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiNotice(null)}
              className="text-amber-200 hover:text-white cursor-pointer shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Framed Chat Background Block (distinguishes chat stage from website background) */}
      <div className="flex-1 min-h-0 flex flex-col px-2 sm:px-5 lg:px-8 py-2 sm:py-4 overflow-hidden">
        <div
          className={`${
            drawerOpen ? 'max-w-3xl' : 'max-w-5xl'
          } w-full mx-auto flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl chat-stage-block overflow-hidden transition-all`}
        >
          {/* Centered Scrollable Chat Transcript */}
          <main
            id="main-content"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll"
          >
            <div
              className={`${
                drawerOpen ? 'max-w-2xl' : 'max-w-4xl'
              } mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 pb-8 sm:pb-10 space-y-4 sm:space-y-6 transition-all`}
            >
          {session.messages.map((msg) => {
            const isUser = msg.sender === 'user';

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end section-fade-up">
                  <div className="max-w-[90%] sm:max-w-[78%] chat-reply-bubble px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl rounded-br-md text-sm sm:text-[15px] leading-[1.6] sm:leading-[1.62] whitespace-pre-wrap break-words">
                    {msg.text}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className="chat-question-card rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4 section-fade-up break-words"
              >
                <div className="flex items-center gap-2 text-xs text-sky-200/80">
                  <BrandMark size="sm" />
                  <span className="font-display font-bold text-white">
                    BriefReady
                  </span>
                  {msg.stream && (
                    <>
                      <span aria-hidden="true" className="text-sky-300/60">·</span>
                      <span className="font-semibold text-sky-200">{msg.stream}</span>
                    </>
                  )}
                </div>

                {msg.text && (
                  <BotTypewriterMessage
                    text={msg.text}
                    animate={msg.animate}
                    className="text-white/95"
                  />
                )}

                {/* Interactive Branching Controls: Client Entry */}
                {msg.kind === 'client-entry' && !session.entryMode && (
                  <div className="pt-1 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectClientMode('improve')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Improve my existing idea</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectClientMode('scratch')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Build an idea from scratch</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportText('');
                        setImportOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Import a chat</span>
                    </button>
                  </div>
                )}

                {/* Interactive Branching Controls: Freelancer Entry */}
                {msg.kind === 'freelancer-entry' && !session.entryMode && (
                  <div className="pt-1 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectFreelancerMode('paste')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Paste a Client Request</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectFreelancerMode('stream')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Scope by Stream</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportText('');
                        setImportOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Import WhatsApp chat or emails</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession((prev) => ({ ...prev, entryMode: 'paste' }));
                        runFullAnalysis(SAMPLE_FREELANCER_REQUEST);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Load Sample Request</span>
                    </button>
                  </div>
                )}

                {/* One-click Sample Request Loader when awaiting Freelancer input */}
                {msg.kind === 'await-client-request' && !session.sourceText && (
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => runFullAnalysis(SAMPLE_FREELANCER_REQUEST)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Load Sample Request (Bakery · ₹25,000 · WhatsApp)</span>
                    </button>
                  </div>
                )}

                {/* Optional quick Client rough idea sample */}
                {msg.kind === 'await-idea' && !session.sourceText && (
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => runFullAnalysis(SAMPLE_CLIENT_IDEA)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                    >
                      <span>Try Example Idea (Home-Chef Tiffin · ₹20,000)</span>
                    </button>
                  </div>
                )}

                {/* Stream Selection Cards (Scratch Client or Freelancer Scope by Stream) */}
                {(msg.kind === 'select-stream-scratch' ||
                  msg.kind === 'select-stream-freelancer') &&
                  session.scratchStepIndex === -1 &&
                  !session.sourceText && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {STREAMS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            msg.kind === 'select-stream-scratch'
                              ? handlePickStreamForScratch(st)
                              : handlePickStreamForFreelancer(st)
                          }
                          className="px-4 py-3 text-left text-sm font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                        >
                          <span>{st}</span>
                        </button>
                      ))}
                    </div>
                  )}

                {/* Guided Scratch Stepper Options (Back button + multi-select on deliverables + Other + Not sure) */}
                {msg.kind === 'scratch-question' &&
                  msg.stepKey === currentScratchStepKey &&
                  msg.id === session.messages[session.messages.length - 1]?.id && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-3">
                        <div
                          aria-live="polite"
                          className="text-xs font-mono-tabular text-sky-200/85"
                        >
                          Question {session.scratchStepIndex + 1} of{' '}
                          {SCRATCH_STEP_ORDER.length}
                          {isMultiScratchStep ? ' · Select one or more' : ''}
                        </div>
                        {session.scratchStepIndex > 0 && (
                          <button
                            type="button"
                            onClick={handleScratchBack}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-200 hover:text-white cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                          </button>
                        )}
                      </div>

                      {isMultiScratchStep ? (
                        <>
                          <div className="flex flex-wrap gap-2.5">
                            {currentScratchOptions.map((opt) => {
                              const picked = scratchMultiSelections.includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  aria-pressed={picked}
                                  onClick={() => handleToggleScratchMultiOption(opt)}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-left rounded-xl border transition-all cursor-pointer ${
                                    picked
                                      ? 'crystal-btn btn-cosmic-active'
                                      : 'crystal-btn'
                                  }`}
                                >
                                  <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                                  <span>{opt}</span>
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              aria-pressed={scratchOtherActive}
                              onClick={() => {
                                setScratchMultiSelections((prev) =>
                                  prev.filter((item) => item !== "I'm not sure yet")
                                );
                                setScratchOtherActive((v) => !v);
                              }}
                              className={`px-4 py-2.5 text-sm font-semibold rounded-xl border transition-all cursor-pointer ${
                                scratchOtherActive
                                  ? 'crystal-btn btn-cosmic-active'
                                  : 'crystal-btn'
                              }`}
                            >
                              <span>Other</span>
                            </button>
                            <button
                              type="button"
                              aria-pressed={scratchMultiSelections.includes("I'm not sure yet")}
                              onClick={() =>
                                handleToggleScratchMultiOption("I'm not sure yet")
                              }
                              className={`px-4 py-2.5 text-sm rounded-xl border transition-all cursor-pointer ${
                                scratchMultiSelections.includes("I'm not sure yet")
                                  ? 'crystal-btn btn-cosmic-active font-medium'
                                  : 'crystal-btn border-dashed'
                              }`}
                            >
                              <span>I&apos;m not sure yet</span>
                            </button>
                          </div>

                          {scratchOtherActive && (
                            <input
                              type="text"
                              autoFocus
                              value={scratchOtherValue}
                              onChange={(e) => setScratchOtherValue(e.target.value)}
                              placeholder="Type any extra deliverable or feature…"
                              className="w-full max-w-lg px-4 py-2.5 text-sm bg-[#053349]/85 border border-[#38BDF8]/65 ring-4 ring-[#38BDF8]/20 rounded-xl text-white placeholder:text-sky-200/50 focus:outline-none"
                            />
                          )}

                          <div className="pt-1 flex items-center gap-3">
                            <button
                              type="button"
                              disabled={
                                scratchMultiSelections.length === 0 &&
                                !(scratchOtherActive && scratchOtherValue.trim())
                              }
                              onClick={handleSubmitScratchMulti}
                              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <span>Continue</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            {scratchMultiSelections.length > 0 && (
                              <span className="text-xs text-sky-200">
                                {scratchMultiSelections.length} selected
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-2.5">
                            {currentScratchOptions.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleAnswerScratchStep(opt)}
                                className="px-4 py-2.5 text-sm font-medium text-left crystal-btn rounded-xl transition-all cursor-pointer"
                              >
                                <span>{opt}</span>
                              </button>
                            ))}
                            <button
                              type="button"
                              aria-pressed={scratchOtherActive}
                              onClick={() => setScratchOtherActive(true)}
                              className={`px-4 py-2.5 text-sm font-semibold rounded-xl border transition-all cursor-pointer ${
                                scratchOtherActive
                                  ? 'crystal-btn btn-cosmic-active'
                                  : 'crystal-btn'
                              }`}
                            >
                              <span>Other</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAnswerScratchStep("I'm not sure yet")
                              }
                              className="px-4 py-2.5 text-sm crystal-btn border-dashed rounded-xl transition-all cursor-pointer"
                            >
                              <span>I&apos;m not sure yet</span>
                            </button>
                          </div>

                          {scratchOtherActive && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (scratchOtherValue.trim()) {
                                  handleAnswerScratchStep(scratchOtherValue.trim());
                                }
                              }}
                              className="flex flex-col sm:flex-row gap-2 max-w-lg pt-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={scratchOtherValue}
                                onChange={(e) => setScratchOtherValue(e.target.value)}
                                placeholder={
                                  currentScratchStepKey === 'budget'
                                    ? 'Type your custom ₹ budget (e.g. ₹40,000)'
                                    : 'Type your short answer…'
                                }
                                className="flex-1 px-4 py-2.5 text-sm bg-[#053349]/85 border border-[#38BDF8]/65 ring-4 ring-[#38BDF8]/20 rounded-xl text-white placeholder:text-sky-200/50 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2.5 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                              >
                                <span>Continue</span>
                              </button>
                            </form>
                          )}
                        </>
                      )}
                    </div>
                  )}

                {/* Inline Stream Override Trigger */}
                {msg.kind === 'stream-detected' && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => setShowStreamPicker(true)}
                      className="text-xs font-semibold text-sky-200 underline underline-offset-2 hover:text-white cursor-pointer"
                    >
                      Wrong stream? Change stream
                    </button>
                  </div>
                )}

                {/* Final Complete Project Brief presented at the end of Q&A */}
                {(msg.kind === 'final-brief' || msg.kind === 'analysis-card') &&
                  activeFindings.length > 0 && (
                    <FadeUpSection className="glossy-surface border border-sky-300/30 rounded-xl p-5 space-y-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-sky-300/25 pb-3.5">
                        <div>
                          <h3 className="font-display text-lg font-bold text-white">
                            {effectivePrd.projectTitle || 'Complete Project Brief'}
                          </h3>
                          <p className="text-xs text-sky-200/80 mt-0.5">
                            {session.stream} · Version v{session.briefVersion || 1} · Currency: INR (₹)
                          </p>
                        </div>
                        <span className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#063b54]/80 text-sky-100 border border-sky-300/35">
                          {session.approvalStatus === 'approved'
                            ? 'Approved'
                            : session.approvalStatus === 'changes_requested'
                            ? 'Changes Requested'
                            : 'Ready for Review'}
                        </span>
                      </div>

                      {/* Complete 9-Field Structured Brief */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {BRIEF_FIELDS.map((field) => {
                          const val = effectiveBrief.fields[field.label];
                          const isEmpty = !val;
                          return (
                            <div
                              key={field.label}
                              className={`p-3 rounded-xl border ${
                                isEmpty
                                  ? 'bg-amber-950/45 border-amber-400/50'
                                  : 'bg-[#063b54]/65 border-sky-300/25'
                              }`}
                            >
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-200/75">
                                {field.label}
                              </div>
                              <p
                                className={`mt-1 text-sm leading-snug ${
                                  isEmpty
                                    ? 'text-[#FCD34D] italic'
                                    : 'text-white font-medium'
                                }`}
                              >
                                {val || 'To be confirmed'}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Deliverables Checklist Summary */}
                      {effectiveBrief.checklist.length > 0 && (
                        <div className="pt-2 border-t border-sky-300/25 space-y-2">
                          <div className="text-xs font-bold text-white">
                            Deliverables Checklist
                          </div>
                          <ul className="space-y-1.5 text-sm text-sky-50">
                            {effectiveBrief.checklist.map((item, idx) => (
                              <li
                                key={item.id || idx}
                                className="flex items-start justify-between gap-3"
                              >
                                <span>• {item.item}</span>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${
                                    item.confirmed ? 'text-[#5EEAD4]' : 'text-[#FCD34D]'
                                  }`}
                                >
                                  {item.confirmed ? 'Confirmed' : 'To be confirmed'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Still-needed info prompt if any fields remain open */}
                      {BRIEF_FIELDS.some((f) => !effectiveBrief.fields[f.label]) && (
                        <div className="p-3.5 rounded-xl bg-[#063b54]/65 border border-sky-300/30 text-xs text-sky-100 leading-relaxed">
                          <span className="font-semibold text-white">Still needed (optional): </span>
                          {BRIEF_FIELDS.filter((f) => !effectiveBrief.fields[f.label])
                            .map((f) => f.label)
                            .join(', ')}
                          . Reply in the chat below to fill any of these in, or edit directly in Draft Brief.
                        </div>
                      )}

                      {/* Export & Edit Actions */}
                      <div className="pt-1 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerTab('brief');
                            setDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer"
                        >
                          <span>Edit Brief &amp; Approval</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerTab('prd');
                            setDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                        >
                          <span>Open Final PRD</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadMarkdown}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold crystal-btn rounded-xl cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download .md</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold crystal-btn rounded-xl cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Save as PDF</span>
                        </button>
                      </div>

                      {/* End-of-Brief Review & Suggestion Prompt */}
                      <UserReviewSection compact defaultRole={session.selectedRole || ''} />
                    </FadeUpSection>
                  )}

                {/* Clickable Follow-Up Question Chips — Stay in Chat & Reply Directly */}
                {msg.kind === 'follow-up' &&
                  session.questions.some(isAskable) &&
                  msg.id === session.messages[session.messages.length - 1]?.id && (
                    <div className="pt-1 space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {session.questions
                          .filter(isAskable)
                          .slice(0, 4)
                          .map((q, idx) => {
                            const realIdx = session.questions.indexOf(q);
                            const isPicked = activeChatQuestionIdx === realIdx;
                            return (
                              <button
                                key={realIdx}
                                type="button"
                                aria-pressed={isPicked}
                                onClick={() => handleSelectChatQuestion(realIdx)}
                                className={`text-xs text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                                  isPicked
                                    ? 'crystal-btn btn-cosmic-active font-medium'
                                    : 'crystal-btn'
                                }`}
                              >
                                <span
                                  className={`font-mono-tabular font-semibold mr-1.5 ${
                                    isPicked ? 'text-sky-200' : 'text-sky-300'
                                  }`}
                                >
                                  0{idx + 1}.
                                </span>
                                <span>{q.text}</span>
                              </button>
                            );
                          })}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-200/85">
                        <span>
                          Pick any question above or reply directly below to continue.
                        </span>
                        <button
                          type="button"
                          onClick={handleShowCompleteBriefInChat}
                          className="font-semibold text-white hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                        >
                          Skip remaining &amp; show complete brief
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            );
          })}

          {isAnalyzing && (
            <div className="section-fade-up">
              <AiCadenceIndicator label="Reviewing your request…" />
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </main>

      {/* Pinned Cosmic-Blue Glass Composer with Selected Question Indicator + character limit */}
      <div className="shrink-0 z-10 border-t border-sky-300/25 glossy-dock">
        <form
          onSubmit={handleComposerSubmit}
          className={`${
            drawerOpen ? 'max-w-2xl' : 'max-w-4xl'
          } mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3 pb-2 sm:pb-2.5 space-y-1.5`}
        >
          {activeChatQuestionIdx !== null &&
            session.questions[activeChatQuestionIdx] &&
            !session.questions[activeChatQuestionIdx].answered && (
              <div className="chat-replying-bar flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs">
                <span className="truncate">
                  <span className="font-semibold text-sky-200">Replying to: </span>
                  {session.questions[activeChatQuestionIdx].text}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveChatQuestionIdx(null)}
                  aria-label="Clear selected question"
                  className="text-sky-200 hover:text-white shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

          {isListening && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-950/75 border border-rose-400/55 text-xs text-rose-100">
              <span className="inline-flex items-center gap-2 font-medium">
                <Mic className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span>Listening — speak your request or reply now…</span>
              </span>
              <button
                type="button"
                onClick={stopVoiceInput}
                className="font-semibold text-rose-200 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Stop
              </button>
            </div>
          )}

          {voiceNotice && !isListening && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-950/75 border border-amber-400/55 text-xs text-amber-100">
              <span>{voiceNotice}</span>
              <button
                type="button"
                onClick={() => setVoiceNotice(null)}
                aria-label="Dismiss voice notice"
                className="text-amber-200 hover:text-white shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 sm:gap-3">
            <div
              className={`flex-1 min-w-0 glossy-surface border rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 transition-all ${
                composerTooLong
                  ? 'border-rose-400 ring-4 ring-rose-500/25'
                  : isListening
                  ? 'border-rose-400 ring-4 ring-rose-500/25'
                  : 'border-sky-300/35 focus-within:border-[#38BDF8] focus-within:ring-4 focus-within:ring-[#38BDF8]/25'
              }`}
            >
              <textarea
                ref={composerRef}
                rows={2}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleComposerSubmit(e);
                  }
                }}
                aria-label="Project request or clarification input"
                placeholder={
                  !session.sourceText
                    ? session.selectedRole === 'freelancer'
                      ? 'Paste a client request here (e.g. budget in ₹, goals, rough timeline)…'
                      : 'Describe your project idea in plain words (include rough ₹ budget if known)…'
                    : activeChatQuestionIdx !== null &&
                      session.questions[activeChatQuestionIdx] &&
                      !session.questions[activeChatQuestionIdx].answered
                    ? 'Type your reply to the question above…'
                    : 'Reply or add any detail to your brief (e.g. Launch by 15 May, budget ₹30,000)…'
                }
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-white placeholder:text-sky-200/50 focus:outline-none"
              />
            </div>
            {!session.sourceText && (
              <button
                type="button"
                onClick={() => {
                  setImportText('');
                  setImportOpen(true);
                }}
                disabled={isAnalyzing}
                aria-label="Import a WhatsApp chat or email thread"
                title="Import a WhatsApp chat or email thread"
                className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl glossy-btn shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isAnalyzing}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop voice input' : 'Speak into chat'}
              className={`inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border transition-all shrink-0 ${
                isAnalyzing
                  ? 'bg-[#063b54]/50 text-sky-200/40 border-sky-300/20 cursor-not-allowed'
                  : isListening
                  ? 'bg-rose-600/85 text-white border-rose-400 shadow-[0_8px_20px_-6px_rgba(244,63,94,0.55)] active:scale-[0.97] cursor-pointer'
                  : 'glossy-btn active:scale-[0.97] cursor-pointer'
              }`}
            >
              {isListening ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <button
              type="submit"
              disabled={!composerText.trim() || isAnalyzing || composerTooLong}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-5 py-2.5 sm:py-3.5 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                composerText.trim() && !isAnalyzing && !composerTooLong
                  ? 'glossy-btn active:scale-[0.98] cursor-pointer'
                  : 'bg-[#063b54]/50 text-sky-200/45 border border-sky-300/20 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{!session.sourceText ? 'Send' : 'Reply'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-1 text-[10px] sm:text-[11px] text-sky-200/75">
            <span className="leading-snug">
              Do not paste passwords or customers&apos; personal details. BriefReady does not verify statements or estimate effort/price.
            </span>
            <span
              className={`font-mono-tabular whitespace-nowrap shrink-0 ${
                composerTooLong ? 'text-[#FCA5A5] font-semibold' : 'text-sky-200/80'
              }`}
            >
              {composerText.length.toLocaleString('en-IN')} / {MAX_REQUEST_CHARS.toLocaleString('en-IN')} characters
              {composerTooLong ? ' — trim to continue' : ''}
            </span>
          </div>
        </form>
      </div>
        </div>
      </div>
        </div>

      {/* ==================================================================== */}
      {/* RIGHT PANE: SIDE-BY-SIDE BRIEF & PRD (md+) / OVERLAY SHEET (mobile)  */}
      {/* ==================================================================== */}
      {drawerOpen && (
        <div
          className="fixed inset-x-0 bottom-0 top-14 z-40 flex justify-end md:static md:inset-auto md:z-auto md:w-[50%] lg:w-[48%] md:max-w-2xl xl:max-w-3xl md:h-full md:min-h-0 md:shrink-0"
          role="region"
          aria-label="BriefReady Traceable Findings, Draft Brief, and Final PRD"
        >
          {/* Mobile Backdrop Only */}
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#042a3e]/35 backdrop-blur-[2px] drawer-backdrop-in md:hidden"
          />

          {/* Side-by-Side Cosmic-Blue Frosted Glass Panel */}
          <aside className="relative z-50 md:z-auto w-full md:max-w-none h-full min-h-0 overflow-hidden glossy-drawer border-l border-sky-300/30 flex flex-col drawer-slide-in">
            {/* Drawer Header */}
            <div className="shrink-0 px-3.5 sm:px-6 py-3 sm:py-4 border-b border-sky-300/25 glossy-bar flex items-start sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
                <h2 className="font-display text-base sm:text-xl font-bold text-white truncate">
                  Brief &amp; PRD
                </h2>
                <div className="flex items-center gap-1 p-1 bg-[#053147]/70 border border-sky-300/25 rounded-xl overflow-x-auto future-scroll-track max-w-full shrink-0">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('findings')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'findings'
                        ? 'glossy-btn btn-cosmic-active'
                        : 'text-sky-100/80 hover:text-white hover:bg-sky-400/15'
                    }`}
                  >
                    <span>Findings ({counts.total})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('brief')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'brief'
                        ? 'glossy-btn btn-cosmic-active'
                        : 'text-sky-100/80 hover:text-white hover:bg-sky-400/15'
                    }`}
                  >
                    <span>Draft Brief</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('prd')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'prd'
                        ? 'glossy-btn btn-cosmic-active'
                        : 'text-sky-100/80 hover:text-white hover:bg-sky-400/15'
                    }`}
                  >
                    <span>Final PRD</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl crystal-btn transition-colors cursor-pointer shrink-0"
                aria-label="Close brief panel"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Empty State inside Drawer */}
            {!session.sourceText ? (
              <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#063b54]/75 border border-sky-300/35 flex items-center justify-center text-sky-200 mb-4">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  No project request analyzed yet
                </h3>
                <p className="mt-2 text-sm text-sky-100/75 max-w-md leading-relaxed">
                  Paste a client request, describe your idea in the chat, or load the sample bakery
                  request to see exact-quote highlighting, confirmed brief fields, and your editable PRD here.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    runFullAnalysis(
                      session.selectedRole === 'freelancer'
                        ? SAMPLE_FREELANCER_REQUEST
                        : SAMPLE_CLIENT_IDEA
                    );
                  }}
                  className="mt-6 px-5 py-2.5 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span>Load Sample Request</span>
                </button>
              </div>
            ) : drawerTab === 'findings' ? (
              /* ============================================================ */
              /* TAB 1: REVIEW FINDINGS, WAVY VAGUE MARKS, QUESTIONS & RE-RUN */
              /* ============================================================ */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll">
                {/* Pinned Original Request Source Box with Wavy Vague Underlines */}
                <div className="sticky top-0 z-10 bg-[#063b54]/85 backdrop-blur-[6px] border-b border-sky-300/25 px-4 sm:px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-white">
                      {session.conversation ? 'Imported conversation' : 'Original Request — Exact-Quote Source'}
                    </span>
                    <span className="text-xs text-sky-200/80">
                      Click any finding to highlight its exact phrase ·{' '}
                      <span className="underline decoration-[#F59E0B] decoration-wavy underline-offset-2 text-[#FCD34D] font-medium">
                        vague words
                      </span>
                    </span>
                  </div>

                  {session.conversation ? (
                    <ConversationSource
                      conversation={session.conversation}
                      findings={activeFindings}
                      activeId={activeHighlightId}
                      focus={chatFocus}
                      labels={FINDING_LABELS}
                      onPick={handleFocusFindingFromQuote}
                    />
                  ) : (
                  <div className="bg-[#053147]/80 border border-sky-300/30 rounded-xl p-3.5 text-sm leading-[1.78] text-sky-50 max-h-36 overflow-y-auto slate-scroll whitespace-pre-wrap">
                    {sourceSegments.length > 0 ? (
                      sourceSegments.map((seg) => {
                        if (seg.type === 'text') {
                          return <span key={seg.key}>{seg.text}</span>;
                        }
                        if (seg.type === 'vague') {
                          return (
                            <mark
                              key={seg.key}
                              title="Vague phrase — clarify what this means in practice"
                              className="px-0.5 rounded-xs bg-amber-500/25 text-amber-200 underline decoration-[#F59E0B] decoration-wavy underline-offset-2"
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        const isFocused = activeHighlightId === seg.finding.id;
                        const labelStyle =
                          FINDING_LABELS[seg.finding.label] ||
                          FINDING_LABELS.unclear;
                        const isPractice =
                          seg.finding.decision_state === 'current_practice';

                        const spanClass = isPractice
                          ? isFocused
                            ? 'bg-sky-400/30 text-white ring-2 ring-sky-300'
                            : 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-300/45'
                          : isFocused
                          ? labelStyle.activeHighlight
                          : labelStyle.highlight;

                        return (
                          <mark
                            key={seg.key}
                            ref={(el) => {
                              if (el) quoteRefs.current[seg.finding.id] = el;
                            }}
                            onMouseEnter={() => setHoveredFindingId(seg.finding.id)}
                            onMouseLeave={() => setHoveredFindingId(null)}
                            onClick={() => handleFocusFindingFromQuote(seg.finding.id)}
                            className={`px-1 py-0.5 rounded-xs transition-all cursor-pointer ${spanClass} ${
                              seg.isVague
                                ? 'underline decoration-[#F59E0B] decoration-wavy underline-offset-2'
                                : ''
                            }`}
                            title={`${labelStyle.text}: ${seg.finding.text}`}
                          >
                            {seg.text}
                          </mark>
                        );
                      })
                    ) : (
                      <span>{session.sourceText}</span>
                    )}
                  </div>
                  )}

                  {/* Legend + Counts */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200/80">
                    <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular">
                      <span className="text-[#5EEAD4] font-semibold">
                        {counts.confirmed} Confirmed
                      </span>
                      <span aria-hidden="true" className="text-sky-300/45">·</span>
                      <span className="text-[#FCD34D] font-semibold">
                        {counts.unclear} Unclear
                      </span>
                      <span aria-hidden="true" className="text-sky-300/45">·</span>
                      <span className="text-[#FCA5A5] font-semibold">
                        {counts.missing} Missing
                      </span>
                      <span aria-hidden="true" className="text-sky-300/45">·</span>
                      <span className="text-white font-semibold">
                        {counts.currentPractice} Current Practice
                      </span>
                    </div>
                    <span className="font-medium text-sky-200">{session.stream}</span>
                  </div>
                </div>

                {session.conversation && session.conflicts.length > 0 && (
                  <div className="px-4 sm:px-6 pt-4">
                    <ConflictCards
                      conflicts={session.conflicts}
                      conversation={session.conversation}
                      typeNames={TYPE_DISPLAY}
                      onChoose={handleChooseConflict}
                      onShow={(side) => setChatFocus({ message_id: side.message_id })}
                    />
                  </div>
                )}

                {/* Filter Bar + Undo Removals + Add Finding */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-sky-300/25 flex flex-wrap items-center justify-between gap-3 bg-[#063b54]/60">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#053147]/70 border border-sky-300/25 rounded-xl">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'confirmed', label: 'Confirmed' },
                      { id: 'unclear', label: 'Unclear' },
                      { id: 'missing', label: 'Missing' },
                      { id: 'current_practice', label: 'Current Practice' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFindingFilter(tab.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                          findingFilter === tab.id
                            ? 'glossy-btn btn-cosmic-active'
                            : 'text-sky-100/80 hover:text-white hover:bg-sky-400/15'
                        }`}
                      >
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {removedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleUndoRemovals}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold crystal-btn border-amber-400/45 rounded-xl transition-all cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5 text-[#FCD34D]" />
                        <span>Undo removals ({removedCount})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAddingCustomFinding((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                        addingCustomFinding ? 'crystal-btn btn-cosmic-active' : 'crystal-btn'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Finding</span>
                    </button>
                  </div>
                </div>

                {/* Inline Add Custom Finding Form */}
                {addingCustomFinding && (
                  <form
                    onSubmit={handleAddCustomFinding}
                    className="px-4 sm:px-6 py-4 bg-[#063b54]/70 border-b border-sky-300/25 space-y-3"
                  >
                    <div className="text-xs font-bold text-white">
                      Add Custom Finding
                    </div>
                    <input
                      type="text"
                      required
                      value={customDraft.text}
                      onChange={(e) =>
                        setCustomDraft((d) => ({ ...d, text: e.target.value }))
                      }
                      placeholder="e.g. Client will provide product photos and logo by 10 May, budget capped at ₹25,000"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#053349]/85 border border-sky-300/35 rounded-xl text-white placeholder:text-sky-200/45 focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/20 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={customDraft.label}
                        onChange={(e) =>
                          setCustomDraft((d) => ({ ...d, label: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white focus:border-[#38BDF8] focus:outline-none"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="unclear">Unclear</option>
                        <option value="missing">Missing</option>
                      </select>
                      <select
                        value={customDraft.type}
                        onChange={(e) =>
                          setCustomDraft((d) => ({ ...d, type: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white focus:border-[#38BDF8] focus:outline-none"
                      >
                        {Object.entries(TYPE_DISPLAY).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select
                        value={customDraft.decision_state}
                        onChange={(e) =>
                          setCustomDraft((d) => ({
                            ...d,
                            decision_state: e.target.value,
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white focus:border-[#38BDF8] focus:outline-none"
                      >
                        {Object.entries(DECISION_STATE_DISPLAY).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <div className="ml-auto flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingCustomFinding(false)}
                          className="px-3 py-1.5 text-xs font-medium text-sky-200/80 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 text-xs font-semibold glossy-btn rounded-lg cursor-pointer"
                        >
                          <span>Save Finding</span>
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Findings List */}
                <div className="p-4 sm:p-6 space-y-2.5">
                  {filteredFindings.length === 0 ? (
                    <div className="py-10 text-center text-sm text-sky-100/75">
                      No findings match this filter.
                    </div>
                  ) : (
                    filteredFindings.map((finding) => {
                      const meta =
                        FINDING_LABELS[finding.label] || FINDING_LABELS.unclear;
                      const isUnacceptedAi =
                        finding.origin === 'ai' && finding.accepted === false;
                      const isHighlighted = activeHighlightId === finding.id;
                      const isEditing = editingFindingId === finding.id;

                      return (
                        <div
                          key={finding.id}
                          ref={(el) => {
                            if (el) findingRefs.current[finding.id] = el;
                          }}
                          onMouseEnter={() => {
                            if (finding.source_quote) setHoveredFindingId(finding.id);
                          }}
                          onMouseLeave={() => setHoveredFindingId(null)}
                          onClick={() => {
                            if (!isEditing && finding.source_quote) {
                              handleSelectFinding(finding.id);
                            }
                          }}
                          className={`px-4 py-3.5 rounded-xl border transition-all ${
                            isHighlighted
                              ? 'bg-[#084c66]/85 border-[#38BDF8] ring-2 ring-[#38BDF8]/55'
                              : isUnacceptedAi
                              ? 'bg-teal-950/70 border-teal-300/50 hover:border-teal-200'
                              : 'glossy-surface border-sky-300/30 hover:border-sky-300/60'
                          } ${
                            finding.source_quote && !isEditing ? 'cursor-pointer' : ''
                          }`}
                        >
                          {isEditing ? (
                            <div
                              className="space-y-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <textarea
                                rows={2}
                                value={editDraft.text}
                                onChange={(e) =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    text: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 text-sm bg-[#053349]/85 border border-sky-300/40 rounded-xl text-white focus:border-[#38BDF8] focus:outline-none"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={editDraft.label}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({
                                      ...d,
                                      label: e.target.value,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white"
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="unclear">Unclear</option>
                                  <option value="missing">Missing</option>
                                </select>
                                <select
                                  value={editDraft.type}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({
                                      ...d,
                                      type: e.target.value,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white"
                                >
                                  {Object.entries(TYPE_DISPLAY).map(([k, v]) => (
                                    <option key={k} value={k}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={editDraft.decision_state}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({
                                      ...d,
                                      decision_state: e.target.value,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 text-xs bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white"
                                >
                                  {Object.entries(DECISION_STATE_DISPLAY).map(
                                    ([k, v]) => (
                                      <option key={k} value={k}>
                                        {v}
                                      </option>
                                    )
                                  )}
                                </select>
                                <div className="ml-auto flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingFindingId(null)}
                                    className="px-3 py-1.5 text-xs font-medium text-sky-200/80 hover:text-white cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditFinding(finding.id)}
                                    className="px-3.5 py-1.5 text-xs font-semibold glossy-btn rounded-lg cursor-pointer"
                                  >
                                    <span>Save</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className={`font-semibold ${meta.tone}`}>
                                    {meta.text}
                                  </span>
                                  <span aria-hidden="true" className="text-sky-300/45">
                                    ·
                                  </span>
                                  <span className="text-sky-200/80">
                                    {TYPE_DISPLAY[finding.type] || finding.type}
                                  </span>
                                  {finding.decision_state === 'current_practice' && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#063b54]/80 text-sky-100 border border-sky-300/35">
                                      Current practice, not a request
                                    </span>
                                  )}
                                  {isUnacceptedAi && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-teal-500/25 text-teal-100 border border-teal-300/40">
                                      AI suggestion
                                    </span>
                                  )}
                                  {finding.origin === 'user' && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-sky-500/20 text-sky-100 border border-sky-300/40">
                                      {finding.answer_to ? 'Typed answer' : 'Added by you, no client quote'}
                                    </span>
                                  )}
                                  {finding.edited && (
                                    <span className="text-[11px] text-sky-200/65 italic">
                                      (edited)
                                    </span>
                                  )}
                                </div>

                                {/* Inline Quick Controls */}
                                <div
                                  className="flex flex-wrap items-center gap-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {isUnacceptedAi && (
                                    <button
                                      type="button"
                                      onClick={() => handleAcceptFinding(finding.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg glossy-btn cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Accept</span>
                                    </button>
                                  )}
                                  <select
                                    aria-label="Change finding label"
                                    value={finding.label}
                                    onChange={(e) =>
                                      handleQuickLabelChange(finding.id, e.target.value)
                                    }
                                    className="px-2 py-1 text-[11px] font-medium bg-[#053349]/85 border border-sky-300/35 rounded-lg text-white focus:border-[#38BDF8] focus:outline-none cursor-pointer"
                                  >
                                    <option value="confirmed">Confirmed</option>
                                    <option value="unclear">Unclear</option>
                                    <option value="missing">Missing</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditFinding(finding)}
                                    className="p-1.5 text-sky-200/75 hover:text-white rounded-lg hover:bg-sky-400/15 transition-colors cursor-pointer"
                                    aria-label="Edit finding"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteFinding(finding.id)}
                                    className="p-1.5 text-sky-200/75 hover:text-[#FCA5A5] rounded-lg hover:bg-rose-500/20 transition-colors cursor-pointer"
                                    aria-label="Remove finding"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-sm leading-relaxed text-white">
                                {finding.text}
                              </p>

                              {finding.source_quote && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectFinding(finding.id);
                                  }}
                                  className="text-left text-xs text-sky-200/85 hover:text-white underline decoration-sky-300/50 underline-offset-2 font-mono-tabular cursor-pointer"
                                >
                                  Source: &ldquo;{finding.source_quote}&rdquo;
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {/* Decisions Not Settled (Quick Check) + Next Step CTA */}
                  <div className="pt-3 space-y-3">
                    {unsettledDecisions.length > 0 && (
                      <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-400/45 space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-[#FCD34D]">
                          Decisions not settled (quick check)
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-amber-100">
                          {unsettledDecisions.map((item) => (
                            <li key={item.id}>{item.text}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {removedCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleUndoRemovals}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FCD34D] hover:text-amber-100 underline underline-offset-2 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Undo removals ({removedCount})</span>
                        </button>
                      ) : (
                        <span className="text-xs text-sky-200/80">
                          Review &amp; relabel items above, then refine your confirmed brief.
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawerTab('brief')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span>Continue to Draft Brief</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Questions Manager (M4) */}
                <FadeUpSection className="px-4 sm:px-6 py-6 bg-[#063b54]/55 border-t border-sky-300/25 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">
                        Questions for the Client
                      </h3>
                      <p className="text-xs text-sky-100/75">
                        Tick, edit, reorder, or add questions — only ticked questions are copied or used for re-analysis.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add question</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            buildFollowUpQuestionsExport(session.questions),
                            'drawer-questions'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                          copiedAction === 'drawer-questions'
                            ? 'glossy-btn btn-cosmic-active'
                            : 'glossy-btn'
                        }`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {copiedAction === 'drawer-questions'
                            ? 'Selected Copied'
                            : 'Copy selected questions'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-sky-300/20 glossy-surface border border-sky-300/30 rounded-xl overflow-hidden">
                    {session.questions.length === 0 ? (
                      <div className="p-4 text-xs text-sky-100/75">
                        No questions yet. Click &ldquo;Add question&rdquo; to draft one.
                      </div>
                    ) : (
                      session.questions.map((q, idx) => {
                        const isSelected = q.selected !== false;
                        return (
                          <div key={idx} className="p-3.5 space-y-2.5">
                            <div className="flex flex-wrap sm:flex-nowrap items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleQuestionSelected(idx)}
                                aria-label={`Include question ${idx + 1}`}
                                className="mt-2 h-4 w-4 rounded border-sky-300/50 accent-[#38BDF8] cursor-pointer shrink-0"
                              />
                              <span className="font-mono-tabular text-xs font-semibold text-sky-200 pt-2 shrink-0">
                                {idx + 1}.
                              </span>
                              <div className="flex-1 min-w-[180px] space-y-1">
                                <input
                                  type="text"
                                  value={q.text}
                                  onChange={(e) =>
                                    handleEditQuestionText(idx, e.target.value)
                                  }
                                  placeholder="Write a clear question for the client…"
                                  aria-label={`Question ${idx + 1} wording`}
                                  className={`w-full px-3 py-1.5 text-sm bg-[#053349]/80 border border-sky-300/35 rounded-lg focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25 focus:outline-none ${
                                    q.answered
                                      ? 'line-through text-sky-200/50'
                                      : 'text-white'
                                  }`}
                                />
                                {!q.answered && q.notSure && (
                                  <p className="text-xs font-medium text-[#FCD34D]">
                                    Not decided yet{q.answerText ? ` (reply: "${q.answerText}")` : ''}. Still open for the client.
                                  </p>
                                )}
                                {q.answered && q.answerText && (
                                  <p className="text-xs font-medium text-[#5EEAD4] flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Answered: {q.answerText}</span>
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0 ml-auto pt-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveQuestion(idx, -1)}
                                  aria-label={`Move question ${idx + 1} up`}
                                  className="p-1.5 text-sky-200/75 hover:text-white rounded-lg hover:bg-sky-400/15 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === session.questions.length - 1}
                                  onClick={() => handleMoveQuestion(idx, 1)}
                                  aria-label={`Move question ${idx + 1} down`}
                                  className="p-1.5 text-sky-200/75 hover:text-white rounded-lg hover:bg-sky-400/15 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                {!q.answered && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAnsweringQuestionIdx(
                                        answeringQuestionIdx === idx ? null : idx
                                      );
                                      setQuestionAnswerInput('');
                                    }}
                                    className="px-2 py-1 text-xs font-semibold text-sky-200 hover:text-white cursor-pointer"
                                  >
                                    {answeringQuestionIdx === idx ? 'Close' : 'Answer'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQuestion(idx)}
                                  aria-label={`Delete question ${idx + 1}`}
                                  className="p-1.5 text-sky-200/75 hover:text-[#FCA5A5] rounded-lg hover:bg-rose-500/20 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {answeringQuestionIdx === idx && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleAnswerQuestionInDrawer(idx);
                                }}
                                className="flex flex-col sm:flex-row gap-2 pl-0 sm:pl-9"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={questionAnswerInput}
                                  onChange={(e) =>
                                    setQuestionAnswerInput(e.target.value)
                                  }
                                  placeholder="Quick single answer (use ₹ for amounts)…"
                                  className="flex-1 px-3.5 py-2 text-xs bg-[#053349]/85 border border-sky-300/40 ring-2 ring-[#38BDF8]/20 rounded-xl text-white placeholder:text-sky-200/50 focus:border-[#38BDF8] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="px-4 py-2 text-xs font-semibold glossy-btn rounded-xl cursor-pointer"
                                >
                                  <span>Confirm</span>
                                </button>
                              </form>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </FadeUpSection>

                {/* Client's Answers -> Full Re-Analysis Panel (M5, S3) */}
                {selectedQuestionsList.length > 0 && (
                  <FadeUpSection className="px-4 sm:px-6 py-6 bg-[#063b54]/50 border-t border-sky-300/25 space-y-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">
                        Client&apos;s Answers — Re-Analyse Full Brief
                      </h3>
                      <p className="text-xs text-sky-100/75 mt-0.5">
                        Paste replies below to combine with the unchanged original request and re-run hybrid rule + Gemini verification.
                      </p>
                    </div>

                    <div className="space-y-3">
                      {selectedQuestionsList.map((q, idx) => (
                        <div key={`${idx}-${q.text.slice(0, 24)}`} className="space-y-1">
                          <label className="block text-xs font-semibold text-white">
                            {idx + 1}. {q.text}
                          </label>
                          <textarea
                            rows={2}
                            value={clientAnswersDraft[q.text] || ''}
                            onChange={(e) =>
                              setClientAnswersDraft((prev) => ({
                                ...prev,
                                [q.text]: e.target.value,
                              }))
                            }
                            placeholder="Paste the client's answer here (leave blank if still unanswered)…"
                            className="w-full px-3.5 py-2 text-xs bg-[#053349]/80 border border-sky-300/35 rounded-xl text-white placeholder:text-sky-200/45 focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-sky-100/75">
                        Original request is preserved verbatim; answers append cleanly below it.
                      </span>
                      <button
                        type="button"
                        disabled={!hasClientAnswersToRun || isAnalyzing}
                        onClick={handleReanalyzeWithClientAnswers}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn rounded-xl active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {isAnalyzing
                            ? 'Updating findings…'
                            : 'Update findings with these answers'}
                        </span>
                      </button>
                    </div>
                  </FadeUpSection>
                )}
              </div>
            ) : drawerTab === 'brief' ? (
              /* ============================================================ */
              /* TAB 2: CONFIRMED-ONLY 9-FIELD BRIEF, CHECKLIST, APPROVAL     */
              /* ============================================================ */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll">
                {/* Export Toolbar */}
                <div className="sticky top-0 z-10 bg-[#063b54]/85 backdrop-blur-[6px] border-b border-sky-300/25 px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center gap-2 overflow-x-auto future-scroll-track sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        buildMarkdownExport({
                          prd: effectivePrd,
                          brief: effectiveBrief,
                          stream: session.stream,
                          findings: session.findings,
                          questions: session.questions,
                          approvalStatus: session.approvalStatus,
                          approvalNote: session.approvalNote,
                          briefVersion: session.briefVersion,
                        }),
                        'brief-copy'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'brief-copy'
                        ? 'glossy-btn btn-cosmic-active'
                        : 'glossy-btn'
                    }`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'brief-copy'
                        ? 'Copied Brief'
                        : 'Copy Brief & Questions'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Save as PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareLink}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                      copiedAction === 'share'
                        ? 'crystal-btn btn-cosmic-active'
                        : 'crystal-btn'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'share' ? 'Workspace Link Copied' : 'Copy Workspace Link'}
                    </span>
                  </button>
                </div>

                <div className="px-4 sm:px-6 py-6 space-y-6">
                  {/* Confirmed-Only 9-Field Brief Section */}
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">
                          Confirmed-Only Project Brief (9 Fields)
                        </h3>
                        <p className="text-xs text-sky-100/75 mt-0.5">
                          Only Confirmed findings populate this brief. Unclear, missing, and current-practice items stay marked{' '}
                          <span className="font-semibold text-[#FCD34D]">To be confirmed</span> until settled.
                        </p>
                      </div>
                      {session.brief && (
                        <button
                          type="button"
                          onClick={() =>
                            setSession((prev) => ({ ...prev, brief: null }))
                          }
                          className="text-xs font-semibold text-sky-200 hover:text-white underline underline-offset-2 cursor-pointer shrink-0"
                        >
                          Sync from Confirmed
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {BRIEF_FIELDS.map((field) => {
                        const rawVal = effectiveBrief.fields[field.label];
                        const isEmpty = rawVal === null || rawVal === '';
                        const quotes = briefSources[field.label] || [];

                        return (
                          <div
                            key={field.label}
                            className="p-3.5 rounded-xl glossy-surface border border-sky-300/30 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-xs font-bold text-white">
                                {field.label}
                              </label>
                              <span
                                className={`text-[11px] font-semibold ${
                                  isEmpty ? 'text-[#FCD34D]' : 'text-[#5EEAD4]'
                                }`}
                              >
                                {isEmpty ? 'To be confirmed' : 'Confirmed'}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={rawVal || ''}
                              placeholder="To be confirmed"
                              onChange={(e) =>
                                handleBriefFieldChange(field.label, e.target.value)
                              }
                              className={`w-full px-3 py-2 text-sm rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 ${
                                isEmpty
                                  ? 'border-amber-400/55 bg-amber-950/45 text-white placeholder:text-amber-200/80'
                                  : 'border-sky-300/35 bg-[#053349]/80 text-white focus:border-[#38BDF8]'
                              }`}
                            />
                            {!isEmpty && quotes.length > 0 && (
                              <p className="text-[11px] text-sky-200/75 font-mono-tabular">
                                From the client: &ldquo;{quotes.join('" · "')}&rdquo;
                              </p>
                            )}
                            {!isEmpty && (builderAddedFields.has(field.label) || session.brief) && quotes.length === 0 && (
                              <p className="text-[11px] text-[#FCD34D]">Added by you, no client quote</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Editable Deliverables Checklist */}
                  <section className="pt-5 border-t border-sky-300/25 space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          Deliverables Checklist
                        </h3>
                        <p className="text-xs text-sky-100/75">
                          Edit items inline, toggle Confirmed vs. To be confirmed, or add new deliverables.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddChecklistItem}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold crystal-btn rounded-xl cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add item</span>
                      </button>
                    </div>

                    {effectiveBrief.checklist.length === 0 ? (
                      <div className="p-4 rounded-xl bg-[#063b54]/60 border border-dashed border-sky-300/35 text-xs text-sky-100/75">
                        No deliverables confirmed yet. Click &ldquo;Add item&rdquo; or confirm deliverables in Findings.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {effectiveBrief.checklist.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-[#063b54]/65 border border-sky-300/30"
                          >
                            <input
                              type="text"
                              value={item.item}
                              onChange={(e) =>
                                handleChecklistItemChange(idx, e.target.value)
                              }
                              placeholder="Deliverable description…"
                              aria-label={`Deliverable ${idx + 1}`}
                              className="flex-1 min-w-[180px] px-2.5 py-1.5 text-sm text-white bg-transparent border border-transparent focus:border-[#38BDF8] focus:bg-[#053349]/80 rounded-lg focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleToggleChecklistConfirmed(idx)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                                item.confirmed
                                  ? 'crystal-btn btn-cosmic-active'
                                  : 'crystal-btn border-amber-400/50'
                              }`}
                            >
                              <span>{item.confirmed ? 'Confirmed' : 'To be confirmed'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveChecklistItem(idx)}
                              aria-label={`Remove deliverable ${idx + 1}`}
                              className="p-1.5 text-sky-200/70 hover:text-[#FCA5A5] rounded-lg hover:bg-rose-500/20 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Private client link (Round 3, improvement 2) */}
                  <ShareLinkPanel
                    briefId={session.briefId || null}
                    version={session.savedVersion || 1}
                    hasNewChanges={hasNewChanges}
                    onSave={handleQuickSave}
                    isSaving={isSaving}
                  />

                  {/* Client Approval & Version Status (C2, C3) */}
                  <section className="pt-5 border-t border-sky-300/25 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4.5 h-4.5 text-sky-300" />
                        <h3 className="font-display text-lg font-bold text-white">
                          Client Approval &amp; Sign-Off
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-[#063b54]/80 font-mono-tabular font-semibold text-sky-100 border border-sky-300/35">
                          v{session.briefVersion || 1}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-semibold border ${
                            session.approvalStatus === 'approved'
                              ? 'bg-teal-950/75 border-teal-400/50 text-[#5EEAD4]'
                              : session.approvalStatus === 'changes_requested'
                              ? 'bg-rose-950/75 border-rose-400/50 text-[#FCA5A5]'
                              : 'bg-amber-950/75 border-amber-400/50 text-[#FCD34D]'
                          }`}
                        >
                          {session.approvalStatus === 'approved'
                            ? 'Approved'
                            : session.approvalStatus === 'changes_requested'
                            ? 'Changes Requested'
                            : 'Draft'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl glossy-surface border border-sky-300/30 space-y-3">
                      <input
                        type="text"
                        value={approvalNoteDraft}
                        onChange={(e) => setApprovalNoteDraft(e.target.value)}
                        placeholder="Optional approval or change-request note (e.g. Approved ₹25,000 cap, ready for kickoff)…"
                        className="w-full px-3.5 py-2 text-xs bg-[#053349]/80 border border-sky-300/35 rounded-xl text-white placeholder:text-sky-200/45 focus:border-[#38BDF8] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetApprovalStatus('approved')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl glossy-btn transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#5EEAD4]" />
                          <span>Record approval</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetApprovalStatus('changes_requested')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl crystal-btn border-rose-400/45 transition-colors cursor-pointer"
                        >
                          <span>Record change request</span>
                        </button>
                        {session.approvalStatus !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleSetApprovalStatus('draft')}
                            className="px-3 py-2 text-xs font-medium text-sky-200/80 hover:text-white cursor-pointer"
                          >
                            Reset to Draft
                          </button>
                        )}
                      </div>
                      {session.approvalStatus !== 'draft' && (
                        <p className="text-xs text-sky-100/90">
                          {session.approvalSource === 'client'
                            ? 'Decided by the client on their private link.'
                            : 'Recorded by you. Use a client link above to get the decision from the client.'}
                        </p>
                      )}
                      {session.approvalNote && (
                        <p className="text-xs text-sky-200/80 pt-1 border-t border-sky-300/20">
                          Latest note: <span className="text-white font-medium">{session.approvalNote}</span>
                        </p>
                      )}
                    </div>
                  </section>

                  {/* Scope-change guard (Round 3, improvement 3) */}
                  <ScopeGuard
                    briefId={session.approved?.briefId || null}
                    approved={Boolean(session.approved)}
                    briefItems={session.approved?.items || []}
                    version={session.approved?.version || 1}
                  />

                  {/* Edit History Timeline (C3) */}
                  <section className="pt-5 border-t border-sky-300/25 space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowHistoryPanel((v) => !v)}
                      className="w-full flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-white">
                        <History className="w-4 h-4 text-sky-300" />
                        <span>Edit History ({(session.history || []).length})</span>
                      </span>
                      <span className="text-xs font-semibold text-sky-200 hover:text-white">
                        {showHistoryPanel ? 'Hide' : 'Show timeline'}
                      </span>
                    </button>

                    {showHistoryPanel && (
                      <div className="rounded-xl bg-[#063b54]/70 border border-sky-300/30 divide-y divide-sky-300/20 max-h-56 overflow-y-auto slate-scroll">
                        {(session.history || []).length === 0 ? (
                          <div className="p-3.5 text-xs text-sky-100/75">
                            No edits logged yet in this session.
                          </div>
                        ) : (
                          (session.history || []).map((entry) => (
                            <div
                              key={entry.id}
                              className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-white">
                                  {entry.action}
                                </div>
                                {entry.detail && (
                                  <div className="text-sky-100/75 truncate">
                                    {entry.detail}
                                  </div>
                                )}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-sky-200/65 shrink-0">
                                {new Date(entry.at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            ) : (
              /* ============================================================ */
              /* TAB 3: EDITABLE FINAL PRD & EXPORT HANDOFF SUITE             */
              /* ============================================================ */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll">
                {/* Export & Handoff Toolbar */}
                <div className="sticky top-0 z-10 bg-[#063b54]/85 backdrop-blur-[6px] border-b border-sky-300/25 px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center gap-2 overflow-x-auto future-scroll-track sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        buildMarkdownExport({
                          prd: effectivePrd,
                          brief: effectiveBrief,
                          stream: session.stream,
                          findings: session.findings,
                          questions: session.questions,
                          approvalStatus: session.approvalStatus,
                          approvalNote: session.approvalNote,
                          briefVersion: session.briefVersion,
                        }),
                        'markdown'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'markdown'
                        ? 'glossy-btn btn-cosmic-active'
                        : 'glossy-btn'
                    }`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'markdown'
                        ? 'Markdown Copied'
                        : 'Copy Markdown'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold crystal-btn rounded-xl transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Save as PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        buildWhatsAppSummary({
                          prd: effectivePrd,
                          stream: session.stream,
                          findings: session.findings,
                          questions: session.questions,
                        }),
                        'whatsapp'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'whatsapp'
                        ? 'crystal-btn btn-cosmic-active'
                        : 'crystal-btn'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'whatsapp'
                        ? 'WhatsApp Copied'
                        : 'WhatsApp Summary'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        buildFollowUpQuestionsExport(session.questions),
                        'prd-questions'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'prd-questions'
                        ? 'crystal-btn btn-cosmic-active'
                        : 'crystal-btn'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'prd-questions'
                        ? 'Questions Copied'
                        : 'Copy Questions'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareLink}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'share'
                        ? 'crystal-btn btn-cosmic-active'
                        : 'crystal-btn'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'share' ? 'Link Copied' : 'Share Link'}
                    </span>
                  </button>
                </div>

                {/* Editable PRD Document Canvas */}
                <div className="px-4 sm:px-6 py-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-sky-300/25">
                    <div className="flex-1 min-w-[220px]">
                      <label className="block text-xs font-medium text-sky-200/80 mb-1">
                        Document Title
                      </label>
                      <input
                        type="text"
                        value={effectivePrd.projectTitle}
                        onChange={(e) =>
                          handlePrdFieldChange('projectTitle', e.target.value)
                        }
                        className="w-full font-display text-2xl font-bold text-white bg-transparent border-b border-transparent hover:border-sky-300/50 focus:border-[#38BDF8] focus:outline-none pb-1"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handlePolishPrdWithGemini}
                        disabled={isPolishingPrd || counts.total === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold glossy-btn rounded-xl transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {isPolishingPrd ? 'Polishing…' : 'Polish Prose with Gemini'}
                        </span>
                      </button>
                      {session.prd && (
                        <button
                          type="button"
                          onClick={() =>
                            setSession((prev) => ({ ...prev, prd: null }))
                          }
                          className="px-2.5 py-1.5 text-xs font-medium text-sky-200/80 hover:text-white cursor-pointer"
                        >
                          Sync from Findings
                        </button>
                      )}
                    </div>
                  </div>

                  {isPolishingPrd && (
                    <AiCadenceIndicator label="Polishing PRD sections strictly from active findings…" />
                  )}

                  {/* Structured Editable PRD Sections */}
                  {[
                    { key: 'overview', label: '01. Overview & Objective', rows: 3 },
                    {
                      key: 'confirmedScope',
                      label: '02. Confirmed Deliverables & Core Features',
                      rows: 5,
                    },
                    {
                      key: 'currentVsTarget',
                      label: '03. Current Practices vs. Target Scope',
                      rows: 4,
                    },
                    {
                      key: 'constraintsAndBudget',
                      label: '04. Budget (₹), Timeline, Content Ownership & Hosting',
                      rows: 4,
                    },
                    {
                      key: 'openDecisions',
                      label: '05. Open Decisions & Risks (Unclear / Missing)',
                      rows: 4,
                    },
                    {
                      key: 'definitionOfDone',
                      label: '06. Definition of Done',
                      rows: 3,
                    },
                  ].map((section) => (
                    <FadeUpSection key={section.key} className="space-y-1.5">
                      <label className="block font-display text-sm font-bold text-white">
                        {section.label}
                      </label>
                      <textarea
                        rows={section.rows}
                        value={effectivePrd[section.key] || ''}
                        onChange={(e) =>
                          handlePrdFieldChange(section.key, e.target.value)
                        }
                        className="w-full px-4 py-3 text-sm leading-relaxed text-white bg-[#053349]/80 border border-sky-300/35 rounded-xl focus:border-[#38BDF8] focus:ring-4 focus:ring-[#38BDF8]/20 focus:outline-none transition-all"
                      />
                    </FadeUpSection>
                  ))}

                  <div className="pt-4 border-t border-sky-300/25 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-200/75">
                    <span>
                      Strictly compiled from {counts.total} active finding
                      {counts.total === 1 ? '' : 's'} · Currency: INR (₹) · v{session.briefVersion || 1}
                    </span>
                    <button
                      type="button"
                      onClick={handleShareLink}
                      className="inline-flex items-center gap-1.5 font-semibold text-sky-200 hover:text-white cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Copy UTF-8 Share URL</span>
                    </button>
                  </div>

                  {/* User Review & Suggestions Section */}
                  <UserReviewSection defaultRole={session.selectedRole || ''} />
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
          </>
        )}
      </div>

      {/* ==================================================================== */}
      {/* MOBILE / TABLET SLIDE-OUT NAVIGATION MENU                            */}
      {/* ==================================================================== */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#042a3e]/35 backdrop-blur-[2px] drawer-backdrop-in"
          />
          <nav className="relative z-50 w-72 max-w-[85vw] h-full glossy-drawer border-r border-sky-300/30 flex flex-col mobile-menu-in">
            <div className="px-5 h-14 border-b border-sky-300/25 flex items-center justify-between">
              <div className="inline-flex items-center gap-2.5">
                <BrandMark size="md" />
                <span className="font-display text-lg font-bold text-white">
                  BriefReady
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-xl crystal-btn cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-1.5 flex-1">
              <div className="px-3 py-2 text-xs text-sky-200/80">
                {session.selectedRole === 'client' ? 'Client' : 'Freelancer'} · {session.stream}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkspaceView('chat');
                  setDrawerTab('findings');
                  setDrawerOpen(true);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'findings'
                    ? 'btn-cosmic-active border'
                    : 'text-sky-100 hover:bg-sky-400/15 hover:text-white'
                }`}
              >
                <span>Findings &amp; Questions ({counts.total})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkspaceView('chat');
                  setDrawerTab('brief');
                  setDrawerOpen(true);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'brief'
                    ? 'btn-cosmic-active border'
                    : 'text-sky-100 hover:bg-sky-400/15 hover:text-white'
                }`}
              >
                <span>Draft Brief &amp; Checklist</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkspaceView('chat');
                  setDrawerTab('prd');
                  setDrawerOpen(true);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  workspaceView === 'chat' && drawerOpen && drawerTab === 'prd'
                    ? 'btn-cosmic-active border'
                    : 'text-sky-100 hover:bg-sky-400/15 hover:text-white'
                }`}
              >
                <span>Final PRD &amp; Export</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerOpen(false);
                  setWorkspaceView('tracker');
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  workspaceView === 'tracker'
                    ? 'btn-cosmic-active border'
                    : 'text-sky-100 hover:bg-sky-400/15 hover:text-white'
                }`}
              >
                <span>Project Tracker ({trackerStats.overallPercent}%)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAccountOpen(true);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-sky-100 hover:bg-sky-400/15 hover:text-white transition-all cursor-pointer"
              >
                <span>Save / My Projects</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleShareProgressLink();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-sky-100 hover:bg-sky-400/15 hover:text-white transition-colors cursor-pointer"
              >
                <span>
                  {copiedAction === 'progress-share'
                    ? 'Progress Link Copied'
                    : 'Share Progress Link'}
                </span>
              </button>

              {session.sourceText && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setWorkspaceView('chat');
                      setShowStreamPicker(true);
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-sky-100/85 hover:bg-sky-400/15 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Change Stream</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleDownloadMarkdown();
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-sky-100/85 hover:bg-sky-400/15 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Download brief.md</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handlePrintPdf();
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-sky-100/85 hover:bg-sky-400/15 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Save as PDF</span>
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={!session.sourceText}
                onClick={() => {
                  handleShareLink();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  session.sourceText
                    ? 'text-sky-100 hover:bg-sky-400/15 hover:text-white cursor-pointer'
                    : 'text-sky-200/40 cursor-not-allowed'
                }`}
              >
                <span>{copiedAction === 'share' ? 'Brief Share Link Copied' : 'Copy Brief Share Link'}</span>
              </button>
            </div>

            <div className="p-4 border-t border-sky-300/25 space-y-2">
              <button
                type="button"
                onClick={handleResetToRoleGate}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold glossy-btn cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Switch Role / New Session</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CLEAN PRINTABLE BRIEF & PRD DOCUMENT (Visible only during PDF print) */}
      {/* ==================================================================== */}
      <section className="hidden print-only-brief p-8 max-w-3xl mx-auto text-[#102C59] space-y-6">
        <div className="border-b border-slate-300 pb-4 flex items-center gap-4">
          <img
            src={BRIEFREADY_LOGO_SRC}
            alt="BriefReady"
            className="w-16 h-12 rounded-lg object-contain bg-[#e9fafe] border border-slate-200 p-0.5 shrink-0"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102C59]">
              {effectivePrd.projectTitle || 'BriefReady Project Brief'}
            </h1>
          <p className="text-xs text-slate-600 mt-1">
            Stream: {session.stream} · Version: v{session.briefVersion || 1} · Status:{' '}
            {session.approvalStatus === 'approved'
              ? 'Approved'
              : session.approvalStatus === 'changes_requested'
              ? 'Changes Requested'
              : 'Draft'}{' '}
            · Currency: INR (₹)
          </p>
          {session.approvalNote && (
            <p className="text-xs text-slate-700 mt-1">
              Approval note: {session.approvalNote}
            </p>
          )}
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-base font-bold text-[#102C59]">
            Confirmed-Only Project Brief
          </h2>
          <table className="w-full text-xs border-collapse">
            <tbody>
              {BRIEF_FIELDS.map((field) => (
                <tr key={field.label} className="border-b border-slate-200">
                  <td className="py-2 pr-4 font-semibold align-top w-40">
                    {field.label}
                  </td>
                  <td className="py-2 align-top">
                    {effectiveBrief.fields[field.label] || 'To be confirmed'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {effectiveBrief.checklist.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#102C59]">
              Deliverables Checklist
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs">
              {effectiveBrief.checklist.map((item, idx) => (
                <li key={item.id || idx}>
                  {item.item || 'Deliverable'} —{' '}
                  {item.confirmed ? 'Confirmed' : 'To be confirmed'}
                </li>
              ))}
            </ul>
          </div>
        )}

        {selectedQuestionsList.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#102C59]">
              Questions for the Client
            </h2>
            <ol className="list-decimal pl-5 space-y-1 text-xs">
              {selectedQuestionsList.map((q, idx) => (
                <li key={idx}>{q.text}</li>
              ))}
            </ol>
          </div>
        )}

        <div className="space-y-3 pt-2 border-t border-slate-300 text-xs whitespace-pre-wrap">
          <h2 className="font-display text-base font-bold text-[#102C59]">
            Final PRD Summary
          </h2>
          <div>
            <strong>Overview:</strong> {effectivePrd.overview}
          </div>
          <div>
            <strong>Confirmed Scope:</strong>
            {'\n'}
            {effectivePrd.confirmedScope}
          </div>
          <div>
            <strong>Current Practices vs. Target Scope:</strong>
            {'\n'}
            {effectivePrd.currentVsTarget}
          </div>
          <div>
            <strong>Budget (₹), Timeline, Content &amp; Hosting:</strong>
            {'\n'}
            {effectivePrd.constraintsAndBudget}
          </div>
          <div>
            <strong>Open Decisions &amp; Risks:</strong>
            {'\n'}
            {effectivePrd.openDecisions}
          </div>
          <div>
            <strong>Definition of Done:</strong>
            {'\n'}
            {effectivePrd.definitionOfDone}
          </div>
        </div>
      </section>
    </div>
  );
}
