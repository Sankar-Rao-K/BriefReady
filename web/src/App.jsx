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
  User,
  Briefcase,
  X,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  FolderOpen,
} from 'lucide-react';
import AmbientStarfield from './components/AmbientStarfield.jsx';
import AccountModal from './components/AccountModal.jsx';
import { callFunction } from './lib/api.js';

// ============================================================================
// Constants & Domain Configuration (Strictly Indian Rupees ₹)
// ============================================================================

const STORAGE_KEY = 'briefready_session_v1';
const MAX_REQUEST_CHARS = 5000;

const STREAMS = [
  'Web/App Dev',
  'UI/UX & Design',
  'Video & Content',
  'Marketing & Branding',
  'AI/Data',
  'General',
];

const BRIEFREADY_LOGO_SRC =
  '/assets/brand/logo.png';

function BrandMark({ size = 'md' }) {
  const dimClass =
    size === 'sm'
      ? 'w-6 h-6 rounded-lg'
      : size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : 'w-9 h-9 rounded-xl';
  return (
    <span
      className={`${dimClass} logo-emblem-shell inline-flex items-center justify-center shrink-0`}
    >
      <img
        src={BRIEFREADY_LOGO_SRC}
        alt="BriefReady logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-[50%_40%] scale-[1.92] logo-blend-img"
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

const VAGUE_TERMS = [
  'modern',
  'nice',
  'simple',
  'clean',
  'professional',
  'fast',
  'quickly',
  'ASAP',
  'flexible',
  'maybe',
  "like my friend's",
];

const RELATIVE_DATES = [
  'next week',
  'soon',
  'ASAP',
  'this week',
  'urgent',
  'by month end',
  'as soon as possible',
];

// High-contrast semantic markers calibrated for Blue Gloss - Liquid Glass light surfaces
const FINDING_LABELS = {
  confirmed: {
    text: 'Confirmed',
    tone: 'text-[#0F766E]',
    highlight: 'bg-[#CCFBF1] text-[#115E59] ring-1 ring-[#5EEAD4]',
    activeHighlight: 'bg-[#99F6E4] text-[#0F3D39] ring-2 ring-[#0D9488]',
  },
  unclear: {
    text: 'Unclear',
    tone: 'text-[#B45309]',
    highlight: 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#FCD34D]',
    activeHighlight: 'bg-[#FDE68A] text-[#78350F] ring-2 ring-[#D97706]',
  },
  missing: {
    text: 'Missing',
    tone: 'text-[#B91C1C]',
    highlight: 'bg-[#FEE2E2] text-[#991B1B] ring-1 ring-[#FCA5A5]',
    activeHighlight: 'bg-[#FECACA] text-[#7F1D1D] ring-2 ring-[#DC2626]',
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
  const trimmed = candidate.trim();
  if (!trimmed) return null;

  const exactIdx = sourceText.indexOf(trimmed);
  if (exactIdx !== -1) {
    return sourceText.slice(exactIdx, exactIdx + trimmed.length);
  }

  const lowerIdx = sourceText.toLowerCase().indexOf(trimmed.toLowerCase());
  if (lowerIdx !== -1) {
    return sourceText.slice(lowerIdx, lowerIdx + trimmed.length);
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
          text: `Primary deliverable referenced: "${exactQuote}".`,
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
          text: `Requested capability identified: "${exactQuote}".`,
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
    const regex = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i');
    const match = regex.exec(text);
    if (match && !flaggedTerms.has(term.toLowerCase())) {
      flaggedTerms.add(term.toLowerCase());
      const exactQuote = match[0];
      const isDateWord = term.toLowerCase() === 'asap';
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
      type: 'deliverable',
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
      type: 'constraint',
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

function validateAndMergeFindings(sourceText, ruleFindings, aiFindings) {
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
      const verbatim = findExactVerbatimQuote(sourceText, item.source_quote);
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

  const merged = ruleFindings.map((rf) => ({
    ...rf,
    dismissed: false,
  }));

  validatedAi.forEach((aiItem) => {
    if (aiItem.label === 'missing') {
      const existingMissing = merged.find(
        (m) => m.label === 'missing' && m.type === aiItem.type
      );
      if (!existingMissing) {
        merged.push(aiItem);
      }
      return;
    }

    // Same item found by both the rule scan and the AI: the quotes are equal, or one
    // contains the other (e.g. "clean landing page" inside "a clean landing page for ...").
    const aiQuoteLower = (aiItem.source_quote || '').toLowerCase();
    const duplicateIdx = merged.findIndex((m) => {
      if (!m.source_quote || m.type !== aiItem.type) return false;
      const ruleQuoteLower = m.source_quote.toLowerCase();
      return (
        ruleQuoteLower === aiQuoteLower ||
        ruleQuoteLower.includes(aiQuoteLower) ||
        aiQuoteLower.includes(ruleQuoteLower)
      );
    });

    if (duplicateIdx !== -1) {
      if (merged[duplicateIdx].decision_state === 'current_practice') {
        return;
      }
      merged[duplicateIdx] = {
        ...merged[duplicateIdx],
        text: aiItem.text,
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

// A reply such as "yes", "nope" or "not sure" settles nothing, so it must never become a
// Confirmed fact in the brief. It is kept as Unclear together with the question it answered.
function isNonAnswer(answer) {
  const a = (answer || '').trim().toLowerCase().replace(/[.!?,\s]+$/, '');
  if (a.length < 3 && !/^\d+$/.test(a)) return true;
  return /^(y|ya|yes|yeah|yep|yup|ok|okay|sure|fine|no|nope|nah|na|none|nothing|not sure|not sure yet|i'?m not sure|i'?m not sure yet|idk|i don'?t know|don'?t know|dont know|maybe|later|tbd|tbc|not yet|will tell later|no idea)$/.test(a);
}

function buildAnswerFinding(answer, questionText, type, idPrefix) {
  const nonAnswer = isNonAnswer(answer);
  const question = (questionText || '').replace(/\s+/g, ' ').trim();
  return {
    nonAnswer,
    finding: {
      id: `${idPrefix}-${Date.now()}`,
      label: nonAnswer ? 'unclear' : 'confirmed',
      type,
      text: nonAnswer
        ? `Client replied "${answer}"${question ? ` to: ${question}` : ''} (still needs a clear answer)`
        : answer,
      answer_to: question || null,
      source_quote: null,
      decision_state: nonAnswer ? 'undecided' : 'requested',
      origin: 'user',
      accepted: !nonAnswer,
      dismissed: false,
    },
  };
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
    const regex = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'gi');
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
  'WhatsApp & Email Import',
  'Live Client Sign-Off',
  'Indian Language Support',
  'Revision Diff View',
  'Team Scope Co-Editing',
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
      className="relative z-20 w-full border-b border-white/75 glossy-bar"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        stopDrag();
        pausedRef.current = false;
      }}
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1.5 shrink-0 pr-2.5 border-r border-[#B8D4FF]/80">
          <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
          <span className="text-[11px] font-semibold tracking-wide text-[#1646A5] whitespace-nowrap">
            Future Features
          </span>
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(-240)}
          aria-label="Scroll future features left"
          className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#506B94] hover:text-[#102C59] hover:bg-white/80 transition-colors shrink-0 cursor-pointer"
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
                <span className="relative z-10 text-xs font-semibold tracking-tight text-[#102C59]">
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
          className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#506B94] hover:text-[#102C59] hover:bg-white/80 transition-colors shrink-0 cursor-pointer"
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
          ? 'pt-4 mt-2 border-t border-[#B8D4FF]/70 space-y-3'
          : 'w-full max-w-2xl mx-auto mt-12 pt-8 border-t border-[#B8D4FF]/75'
      }
    >
      <div
        className={
          compact
            ? 'p-4 rounded-2xl bg-white/85 border border-[#B8D4FF]/75 space-y-3'
            : 'p-5 sm:p-6 rounded-2xl card-elevated border border-white/85 space-y-4'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              className={
                compact
                  ? 'font-display text-sm font-bold text-[#102C59]'
                  : 'font-display text-lg font-bold text-[#102C59]'
              }
            >
              How was BriefReady? Share a review or suggestion
            </h2>
            <p className="text-xs text-[#506B94] mt-0.5">
              Tell us what helped most or suggest a feature you want next.
            </p>
          </div>
          {activeRating > 0 && (
            <span className="font-mono-tabular text-xs font-semibold text-[#1646A5] whitespace-nowrap">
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
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    filled
                      ? 'bg-[#EFF6FF] border-[#78AEFF] text-[#2563EB] scale-[1.03]'
                      : 'bg-white/80 border-[#B8D4FF]/70 text-[#94A3B8] hover:border-[#78AEFF] hover:text-[#2563EB]'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 ${filled ? 'fill-[#2563EB] text-[#2563EB]' : ''}`}
                  />
                </button>
              );
            })}
            <span className="text-xs text-[#506B94] ml-1.5">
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
              className="sm:col-span-1 px-3.5 py-2.5 text-xs rounded-xl bg-white/95 border border-[#B8D4FF]/80 text-[#102C59] placeholder:text-[#506B94]/80 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
            />
            <textarea
              rows={compact ? 2 : 2}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="Share your review, feedback, or feature suggestion…"
              aria-label="Review or feature suggestion"
              maxLength={500}
              className="sm:col-span-2 px-3.5 py-2.5 text-xs rounded-xl bg-white/95 border border-[#B8D4FF]/80 text-[#102C59] placeholder:text-[#506B94]/80 resize-none focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {submittedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                <Check className="w-3.5 h-3.5" />
                <span>Thank you! Your review &amp; suggestion was saved.</span>
              </span>
            ) : (
              <span className="text-[11px] text-[#506B94]">
                Your suggestions help shape upcoming BriefReady tools.
              </span>
            )}
            <button
              type="submit"
              disabled={rating === 0 && !suggestion.trim()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                rating > 0 || suggestion.trim()
                  ? 'glossy-btn text-white active:scale-[0.98] cursor-pointer'
                  : 'bg-[#EBF3FF] text-[#506B94] border border-[#B8D4FF]/65 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Review</span>
            </button>
          </div>
        </form>

        {/* Recent Saved Suggestions */}
        {!compact && reviews.length > 0 && (
          <div className="pt-3.5 border-t border-[#B8D4FF]/60 space-y-2.5">
            <div className="text-[11px] font-semibold text-[#506B94]">
              Recent feedback ({reviews.length})
            </div>
            <div className="space-y-2">
              {reviews.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="py-2 px-3 rounded-xl bg-[#F4F9FF]/90 border border-[#B8D4FF]/55 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#506B94]">
                    <span className="font-semibold text-[#102C59]">{item.name}</span>
                    <span className="font-mono-tabular">
                      {item.rating}/5 · {item.createdAt}
                    </span>
                  </div>
                  <p className="text-[#102C59] leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function BotTypewriterMessage({ text, animate = false }) {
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
    <div className="space-y-2.5 text-[15px] leading-[1.68] text-[#102C59]">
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
    <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl card-elevated border border-white/80 text-xs font-medium text-[#506B94]">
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
    projectId: null, // set after saving to Supabase (S2)
    projectName: '',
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
  // --------------------------------------------------------------------------
  // Saved projects (S2): Supabase Auth + PostgreSQL with Row Level Security
  // --------------------------------------------------------------------------
  function handleProjectSaved({ projectId, projectName, version }) {
    setSession((prev) => ({
      ...prev,
      projectId,
      projectName,
      history: projectId
        ? [
            makeHistoryEntry('Saved project', `"${projectName}" saved as version ${version}`),
            ...(prev.history || []),
          ].slice(0, 40)
        : prev.history,
    }));
    if (projectId) announce(`Project saved as version ${version}`);
  }

  function handleOpenSavedProject(loaded) {
    const restored = {
      ...createFreshSession(),
      ...loaded,
      roleConfirmed: true,
      findings: Array.isArray(loaded.findings) ? loaded.findings : [],
      questions: Array.isArray(loaded.questions) ? loaded.questions : [],
      tracker:
        loaded.tracker && Array.isArray(loaded.tracker.milestones)
          ? loaded.tracker
          : createDefaultTracker(),
      history: [
        makeHistoryEntry('Opened saved project', `"${loaded.projectName}" (save ${loaded.savedVersion})`),
        ...(Array.isArray(loaded.history) ? loaded.history : []),
      ].slice(0, 40),
    };
    setSession(restored);
    setApprovalNoteDraft(restored.approvalNote || '');
    setSavedResumeCandidate(null);
    setWorkspaceView('chat');
    setDrawerTab('findings');
    setDrawerOpen(Boolean(restored.sourceText));
    announce(`Opened project ${loaded.projectName}`);
  }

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
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setDrawerOpen(false);
    setWorkspaceView('chat');
    setSharedProgressBanner(false);
    setMobileMenuOpen(false);
    setApiNotice(null);
    setShowStreamPicker(false);
    setComposerText('');
    setActiveChatQuestionIdx(null);
    setSavedResumeCandidate(null);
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
    const cleanInput = (rawInput || '').trim();
    if (!cleanInput) return;

    const detected =
      explicitStream ||
      (session.entryMode === 'stream' && session.stream !== 'General'
        ? session.stream
        : detectStream(cleanInput));

    setApiNotice(null);
    setShowStreamPicker(false);
    setActiveChatQuestionIdx(null);

    const ruleResult = runDeterministicPreScan(cleanInput, detected);
    const analysisCardId = `card-${Date.now()}`;
    const userMsg = options.skipUserEcho
      ? []
      : [{ id: `u-${Date.now()}`, sender: 'user', text: cleanInput }];

    setSession((prev) => ({
      ...prev,
      stream: detected,
      sourceText: cleanInput,
      findings: ruleResult.findings.map((f) => ({ ...f, dismissed: false })),
      questions: ruleResult.questions.map((q) => ({ ...q, selected: true })),
      brief: null,
      prd: null,
      rejectedUnverifiedCount: 0,
      history: [
        makeHistoryEntry(
          options.isReanalysis ? 'Re-analysed with client answers' : 'Analysed project request',
          `${detected} stream · ${cleanInput.length} characters`
        ),
        ...(prev.history || []),
      ].slice(0, 40),
      messages: [...prev.messages, ...userMsg],
      lastUpdatedAt: Date.now(),
    }));

    setIsAnalyzing(true);

    try {
      // Supabase Edge Function: rule scan + Gemini + server-side exact-quote validation
      const { ok, data } = await callFunction('analyze', {
        sourceText: cleanInput,
        stream: detected,
        role: session.selectedRole,
      });

      if (!ok) {
        setApiNotice(
          data.error ||
            'Gemini API is unavailable right now. Rule-based findings and manual editing remain active.'
        );
        appendAnalysisResultMessages(
          analysisCardId,
          ruleResult.findings,
          ruleResult.questions,
          0,
          true
        );
        return;
      }

      const { merged, rejectedQuoteCount } = validateAndMergeFindings(
        cleanInput,
        ruleResult.findings,
        data.findings
      );

      const finalQuestions =
        Array.isArray(data.questions) && data.questions.length > 0
          ? data.questions
              .filter((q) => q && typeof q.text === 'string' && q.text.trim())
              .sort((a, b) => (a.priority || 9) - (b.priority || 9))
              .slice(0, 6)
              .map((q, i) => ({ priority: i + 1, text: q.text.trim(), selected: true }))
          : ruleResult.questions;

      setSession((prev) => ({
        ...prev,
        findings: merged,
        questions: finalQuestions,
        brief: null,
        prd: null,
        rejectedUnverifiedCount: rejectedQuoteCount,
        lastUpdatedAt: Date.now(),
      }));

      appendAnalysisResultMessages(
        analysisCardId,
        merged,
        finalQuestions,
        rejectedQuoteCount,
        false
      );
    } catch {
      setApiNotice(
        'Could not connect to Gemini analysis endpoint. Rule-based findings and manual editing remain active.'
      );
      appendAnalysisResultMessages(
        analysisCardId,
        ruleResult.findings,
        ruleResult.questions,
        0,
        true
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function appendAnalysisResultMessages(
    cardId,
    findings,
    questions
  ) {
    const hasQuestions = Array.isArray(questions) && questions.length > 0;

    if (hasQuestions) {
      setActiveChatQuestionIdx(0);
      setSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `b-followup-${Date.now() + 2}`,
            sender: 'bot',
            kind: 'follow-up',
            animate: true,
            text: `Got it! Before I put together your complete project brief, let's quickly clarify a few details.\n\n${questions[0].text}`,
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
            text: "Everything looks clear! Here is your complete project brief. Let me know below if there's any detail you'd like to add or adjust.",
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
    const remaining = session.questions.filter((q) => !q.answered);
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
      runFullAnalysis(text);
      return;
    }

    const targetIdx =
      activeChatQuestionIdx !== null &&
      session.questions[activeChatQuestionIdx] &&
      !session.questions[activeChatQuestionIdx].answered
        ? activeChatQuestionIdx
        : session.questions.findIndex((q) => !q.answered);

    const targetQuestionObj = targetIdx >= 0 ? session.questions[targetIdx] : null;
    const inferredType = inferFindingTypeFromAnswer(
      text,
      targetQuestionObj?.text || ''
    );
    const { finding: newFinding, nonAnswer } = buildAnswerFinding(
      text,
      targetQuestionObj?.text || '',
      inferredType,
      'user'
    );

    const nextOpenIdxAfter = session.questions.findIndex(
      (q, idx) => !q.answered && idx !== targetIdx
    );
    setActiveChatQuestionIdx(nextOpenIdxAfter >= 0 ? nextOpenIdxAfter : null);

    setSession((prev) => {
      let resolvedOneMissing = false;
      const nextFindings = prev.findings.map((f) => {
        if (
          !nonAnswer &&
          !resolvedOneMissing &&
          f.label === 'missing' &&
          f.type === inferredType &&
          !f.dismissed
        ) {
          resolvedOneMissing = true;
          return { ...f, dismissed: true };
        }
        return f;
      });

      const nextQuestions = prev.questions.map((q, idx) =>
        idx === targetIdx ? { ...q, answered: true, answerText: text } : q
      );

      const nextOpenQ = nextQuestions.find((q) => !q.answered);
      const userBubbleText = targetQuestionObj
        ? text
        : text;

      const replyMessage = nextOpenQ
        ? {
            id: `b-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'follow-up',
            animate: true,
            text: `Got it, thanks!\n\nNext question:\n${nextOpenQ.text}`,
          }
        : {
            id: `b-final-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'final-brief',
            animate: true,
            text:
              targetIdx >= 0
                ? "Thanks — that covers everything I needed! Here is your complete project brief. Let me know below if there's any detail you'd like to add, change, or confirm."
                : "Updated your project brief with that detail! Here is the latest version — let me know if anything else is needed.",
          };

      return {
        ...prev,
        findings: [newFinding, ...nextFindings],
        questions: nextQuestions,
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry('Added clarification', `${TYPE_DISPLAY[inferredType]}: ${text.slice(0, 60)}`),
          ...(prev.history || []),
        ].slice(0, 40),
        messages: [
          ...prev.messages,
          { id: `u-${Date.now()}`, sender: 'user', text: userBubbleText },
          replyMessage,
        ],
        lastUpdatedAt: Date.now(),
      };
    });
  }

  function inferFindingTypeFromAnswer(answer, questionText = '') {
    const combined = `${answer} ${questionText}`.toLowerCase();
    const answerLower = answer.toLowerCase();
    if (/₹|rs\.?|inr|budget|lakh|thousand|\d+k/i.test(answerLower)) return 'budget';
    if (
      /date|week|month|day|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|launch|deadline/i.test(
        answerLower
      )
    )
      return 'deadline';
    if (/copy|photo|image|logo|content|provide|supply/i.test(answerLower))
      return 'content_owner';
    if (/done|sign[- ]?off|handover|test|live|accept/i.test(answerLower))
      return 'done_when';
    if (/domain|host|shopify|wordpress|vercel|netlify|server|godaddy/i.test(answerLower))
      return 'hosting';
    if (/page|screen|section|home|about|menu|catalogue/i.test(answerLower))
      return 'pages';

    // Fall back to the question's topic when the user gives a short reply ("Me", "Yes", "Not yet")
    if (/budget|₹|spend|cost|price/i.test(combined)) return 'budget';
    if (/date|deadline|launch|timeline|when/i.test(combined)) return 'deadline';
    if (/photo|copy|text|image|logo|content|brand/i.test(combined))
      return 'content_owner';
    if (/host|domain|platform|server/i.test(combined)) return 'hosting';
    if (/done|complete|sign[- ]?off|finished|handover/i.test(combined))
      return 'done_when';
    if (/page|screen|section/i.test(combined)) return 'pages';
    return 'feature';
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
    if (!answer) return;
    const questionObj = session.questions[qIdx];
    const inferredType = inferFindingTypeFromAnswer(answer, questionObj?.text || '');

    const { finding: newFinding, nonAnswer } = buildAnswerFinding(
      answer,
      questionObj?.text || '',
      inferredType,
      'user-q'
    );

    const nextOpenIdxAfter = session.questions.findIndex(
      (q, idx) => !q.answered && idx !== qIdx
    );
    setActiveChatQuestionIdx(nextOpenIdxAfter >= 0 ? nextOpenIdxAfter : null);

    setSession((prev) => {
      let resolvedOneMissing = false;
      const nextFindings = prev.findings.map((f) => {
        if (
          !nonAnswer &&
          !resolvedOneMissing &&
          f.label === 'missing' &&
          f.type === inferredType &&
          !f.dismissed
        ) {
          resolvedOneMissing = true;
          return { ...f, dismissed: true };
        }
        return f;
      });
      const nextQuestions = prev.questions.map((q, idx) =>
        idx === qIdx ? { ...q, answered: true, answerText: answer } : q
      );
      const nextOpenQ = nextQuestions.find((q) => !q.answered);

      const botReply = nextOpenQ
        ? {
            id: `b-drawer-ans-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'follow-up',
            animate: true,
            text: `Got it, thanks!\n\nNext question:\n${nextOpenQ.text}`,
          }
        : {
            id: `b-drawer-final-${Date.now() + 1}`,
            sender: 'bot',
            kind: 'final-brief',
            animate: true,
            text: "Thanks — that covers everything I needed! Here is your complete project brief. Let me know below if there's any detail you'd like to add, change, or confirm.",
          };

      return {
        ...prev,
        findings: [newFinding, ...nextFindings],
        questions: nextQuestions,
        brief: null,
        prd: null,
        history: [
          makeHistoryEntry(
            'Answered question',
            `${questionObj?.text?.slice(0, 42) || 'Question'} -> ${answer.slice(0, 40)}`
          ),
          ...(prev.history || []),
        ].slice(0, 40),
        messages: [
          ...prev.messages,
          { id: `u-drawer-ans-${Date.now()}`, sender: 'user', text: answer },
          botReply,
        ],
      };
    });

    setAnsweringQuestionIdx(null);
    setQuestionAnswerInput('');
    setDrawerOpen(false);
    window.setTimeout(() => {
      composerRef.current?.focus();
    }, 100);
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

    const combined = buildCombinedText(session.sourceText, paired);
    setClientAnswersDraft({});
    await runFullAnalysis(combined, session.stream, {
      skipUserEcho: true,
      isReanalysis: true,
    });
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
    setSession((prev) => {
      const nextVersion =
        status === 'changes_requested' ? (prev.briefVersion || 1) + 1 : prev.briefVersion || 1;
      const label =
        status === 'approved'
          ? `Approved brief v${prev.briefVersion || 1}`
          : status === 'changes_requested'
          ? `Requested changes (bumped to v${nextVersion})`
          : `Reset brief v${prev.briefVersion || 1} to Draft`;
      return {
        ...prev,
        approvalStatus: status,
        approvalNote: cleanNote,
        briefVersion: nextVersion,
        history: [
          makeHistoryEntry(label, cleanNote || 'Status updated'),
          ...(prev.history || []),
        ].slice(0, 40),
      };
    });
    announce(
      status === 'approved'
        ? 'Brief marked as approved'
        : status === 'changes_requested'
        ? 'Changes requested on brief'
        : 'Brief returned to draft'
    );
  }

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
        openQuestions: session.questions.filter((q) => !q.answered),
      });
      if (!ok || !data.prd) {
        setApiNotice(
          data.error ||
            'Could not polish PRD with Gemini right now. Direct inline editing remains available.'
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
  // VIEW 1: DEDICATED ROLE CONFIRMATION GATE (Bright Slate + Electric Cobalt)
  // ==========================================================================
  if (!session.roleConfirmed) {
    return (
      <div className="min-h-screen slate-ambient-bg text-[#102C59] flex flex-col">
        <AmbientStarfield />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#2563EB] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
        >
          Skip to content
        </a>
        <div aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </div>

        <AccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          session={session}
          brief={effectiveBrief}
          prd={effectivePrd}
          onSaved={handleProjectSaved}
          onOpenProject={handleOpenSavedProject}
        />

        {/* Crisp Glossy Top Bar */}
        <header className="w-full border-b border-white/80 glossy-bar">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            <div className="inline-flex items-center gap-2.5 shrink-0">
              <BrandMark size="md" />
              <span className="font-display text-xl font-bold tracking-tight text-[#102C59] whitespace-nowrap">
                BriefReady
              </span>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1646A5] hover:text-[#2563EB] rounded-xl whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>My Projects</span>
              </button>
              {savedResumeCandidate ? (
                <button
                  type="button"
                  onClick={handleResumeSavedSession}
                  className="px-4 py-2 text-xs font-semibold text-[#102C59] border border-[#78AEFF] bg-white/85 rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Resume Saved Brief
                </button>
              ) : (
                <span className="text-xs font-medium text-[#506B94] whitespace-nowrap shrink-0">
                  Step 1 of 2
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Future Features Strip */}
        <FutureFeaturesScroller />

        {/* Centered Spacious Role Gate Canvas */}
        <main
          id="main-content"
          className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12 sm:py-16"
        >
          <div className="w-full max-w-2xl">
            <div className="mb-10">
              <div className="flex items-center gap-4 sm:gap-5 mb-6 section-fade-up">
                <div className="logo-hero-wrap shrink-0">
                  <span aria-hidden="true" className="logo-hero-aura" />
                  <div className="logo-hero-medallion w-18 h-18 sm:w-22 sm:h-22 rounded-[22px] flex items-center justify-center">
                    <img
                      src={BRIEFREADY_LOGO_SRC}
                      alt="BriefReady — Prepare. Check. Deliver."
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_40%] scale-[1.82] logo-blend-img"
                    />
                  </div>
                </div>
                <div>
                  <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#102C59] leading-tight">
                    BriefReady
                  </div>
                  <p className="text-xs font-semibold tracking-wide text-[#2563EB] mt-0.5">
                    Prepare · Check · Deliver
                  </p>
                  <p className="text-xs text-[#506B94] mt-0.5">
                    Confirm your role to unlock the scoping workspace
                  </p>
                </div>
              </div>

              <WordRevealHeadline
                text="Who are you?"
                className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#102C59] text-balance leading-[1.1]"
              />

              <p className="mt-4 text-[16px] leading-[1.68] text-[#506B94] max-w-xl stagger-fade-1">
                Turn informal client chats and rough ideas into{' '}
                <RotatingHeroKeyword /> priced in Indian Rupees (₹)—with every requirement
                verified word-for-word against the original request.
              </p>
            </div>

            {/* Two Deep Glossy Sapphire Role Cards that pop off the canvas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 stagger-fade-2">
              <button
                type="button"
                onClick={() =>
                  setSession((prev) => ({ ...prev, selectedRole: 'client' }))
                }
                aria-pressed={session.selectedRole === 'client'}
                className={`group text-left p-6 rounded-2xl border card-elevated card-elevated-hover cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6D9CFF]/45 ${
                  session.selectedRole === 'client'
                    ? 'border-[#2563EB] ring-2 ring-[#6D9CFF]/45'
                    : 'border-white/80 hover:border-[#78AEFF]'
                }`}
              >
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      session.selectedRole === 'client'
                        ? 'glossy-btn text-white'
                        : 'bg-[#DCEBFF] text-[#1646A5] group-hover:bg-[#B8D4FF] group-hover:text-[#102C59]'
                    }`}
                  >
                    <User className="w-4.5 h-4.5" />
                  </div>
                  <div
                    className={`w-5.5 h-5.5 rounded-full border-2 flex items-center justify-center transition-all ${
                      session.selectedRole === 'client'
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-[#B8D4FF] bg-white'
                    }`}
                  >
                    {session.selectedRole === 'client' && (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                  </div>
                </div>
                <h2 className="font-display text-xl font-bold text-[#102C59]">
                  I&apos;m a User (Client)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#506B94]">
                  Sharpen an existing rough idea or build a clear, freelancer-ready project brief
                  step-by-step with ₹ budget ranges.
                </p>
                <div className="mt-5 pt-3.5 border-t border-[#B8D4FF]/75 text-xs font-medium text-[#2563EB]">
                  Improve rough idea · Build from scratch
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSession((prev) => ({ ...prev, selectedRole: 'freelancer' }))
                }
                aria-pressed={session.selectedRole === 'freelancer'}
                className={`group text-left p-6 rounded-2xl border card-elevated card-elevated-hover cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6D9CFF]/45 ${
                  session.selectedRole === 'freelancer'
                    ? 'border-[#2563EB] ring-2 ring-[#6D9CFF]/45'
                    : 'border-white/80 hover:border-[#78AEFF]'
                }`}
              >
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      session.selectedRole === 'freelancer'
                        ? 'glossy-btn text-white'
                        : 'bg-[#DCEBFF] text-[#1646A5] group-hover:bg-[#B8D4FF] group-hover:text-[#102C59]'
                    }`}
                  >
                    <Briefcase className="w-4.5 h-4.5" />
                  </div>
                  <div
                    className={`w-5.5 h-5.5 rounded-full border-2 flex items-center justify-center transition-all ${
                      session.selectedRole === 'freelancer'
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-[#B8D4FF] bg-white'
                    }`}
                  >
                    {session.selectedRole === 'freelancer' && (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                  </div>
                </div>
                <h2 className="font-display text-xl font-bold text-[#102C59]">
                  I&apos;m a Freelancer
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#506B94]">
                  Paste messy WhatsApp or email client requests, flag vague terms and current
                  practices, and copy crisp follow-up questions.
                </p>
                <div className="mt-5 pt-3.5 border-t border-[#B8D4FF]/75 text-xs font-medium text-[#2563EB]">
                  Paste client request · Sample bakery audit
                </div>
              </button>
            </div>

            {/* Explicit Confirmation Action Bar */}
            <div className="mt-7 p-4 sm:p-5 rounded-2xl card-elevated border border-white/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 stagger-fade-3">
              <p className="text-xs sm:text-sm text-[#506B94]">
                {session.selectedRole
                  ? `Selected: ${
                      session.selectedRole === 'client'
                        ? 'User (Client)'
                        : 'Freelancer'
                    }. Confirm to open your tailored scoping chat.`
                  : 'Select either role above to unlock the chat workspace.'}
              </p>
              <button
                type="button"
                disabled={!session.selectedRole}
                onClick={handleConfirmRole}
                className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                  session.selectedRole
                    ? 'glossy-btn text-white active:scale-[0.98] cursor-pointer'
                    : 'bg-[#EBF3FF] text-[#506B94] border border-[#B8D4FF]/65 cursor-not-allowed'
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
            {/* User Review & Suggestions Footer Section */}
            <UserReviewSection defaultRole={session.selectedRole || ''} />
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
    <div className="workspace-viewport slate-ambient-bg text-[#102C59] flex flex-col">
      <AmbientStarfield />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#2563EB] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg print:hidden"
      >
        Skip to content
      </a>
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        session={session}
        brief={effectiveBrief}
        prd={effectivePrd}
        onSaved={handleProjectSaved}
        onOpenProject={handleOpenSavedProject}
      />

      {/* Crisp 3-Zone Deep Glossy Top Bar */}
      <header className="shrink-0 z-20 w-full border-b border-white/80 glossy-bar print:hidden">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark + Mobile Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 -ml-1.5 rounded-xl text-[#102C59] hover:bg-[#B8D4FF]/40 active:scale-[0.96] transition-all cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleResetToRoleGate}
              className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[#102C59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandMark size="md" />
              <span>BriefReady</span>
            </button>
          </div>

          {/* Zone 2: Desktop Single-Line Nav Links with Animated Active Cobalt Indicator */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-[#506B94]">
            <button
              type="button"
              onClick={handleResetToRoleGate}
              className="relative py-2 hover:text-[#102C59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  ? 'text-[#2563EB]'
                  : 'hover:text-[#102C59]'
              }`}
            >
              <span>Findings</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#2563EB] transition-all duration-200 ${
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
                  ? 'text-[#2563EB]'
                  : 'hover:text-[#102C59]'
              }`}
            >
              <span>Draft Brief</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#2563EB] transition-all duration-200 ${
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
                  ? 'text-[#2563EB]'
                  : 'hover:text-[#102C59]'
              }`}
            >
              <span>Final PRD</span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#2563EB] transition-all duration-200 ${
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
                  ? 'text-[#2563EB]'
                  : 'hover:text-[#102C59]'
              }`}
            >
              <span>
                Tracker{' '}
                <span className="font-mono-tabular text-xs opacity-80">
                  ({trackerStats.overallPercent}%)
                </span>
              </span>
              <span
                className={`absolute left-0 right-0 -bottom-[13px] h-0.5 rounded-full bg-[#2563EB] transition-all duration-200 ${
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
                  ? 'text-[#0F766E]'
                  : 'text-[#1646A5] hover:text-[#2563EB]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>
                {copiedAction === 'progress-share' ? 'Progress Copied' : 'Share Progress'}
              </span>
            </button>
          </nav>

          {/* Zone 3: Single Primary Liquid-Cobalt Action */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={session.projectId ? `Saved project ${session.projectName}. Open My Projects` : 'Save project or open My Projects'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#102C59] bg-white/85 border border-[#B8D4FF] hover:border-[#2563EB] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{session.projectId ? 'Saved' : 'Save'}</span>
            </button>
            {workspaceView === 'tracker' ? (
              <button
                type="button"
                onClick={() => setWorkspaceView('chat')}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
              {/* Shared Progress Loaded Banner */}
              {sharedProgressBanner && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#ECFDF5]/95 border border-[#6EE7B7] text-xs text-[#065F46]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
                    <span>
                      Opened shared project progress link. Both client and freelancer can update milestones here and click <strong>Share Progress Link</strong> to send back the latest status.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSharedProgressBanner(false)}
                    className="text-[#065F46] hover:text-[#102C59] cursor-pointer shrink-0"
                    aria-label="Dismiss banner"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Tracker Top Bar */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#506B94] mb-1">
                    <span className="font-semibold text-[#1646A5]">
                      {session.selectedRole === 'client' ? 'Client View' : 'Freelancer View'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Shared Project Progress Tracker</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.stream}</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#102C59]">
                    {effectiveTracker.projectTitle || 'Project Work Tracker'}
                  </h1>
                  <p className="text-sm text-[#506B94] mt-1">
                    Track milestone completion in real time so both client and freelancer stay aligned on how much work is done.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {session.sourceText && (
                    <button
                      type="button"
                      onClick={handleSyncMilestonesFromBrief}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#102C59] bg-white/85 border border-[#B8D4FF] rounded-xl hover:border-[#2563EB] hover:bg-white transition-all whitespace-nowrap cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Sync from Brief</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyProgressSummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#102C59] bg-white/85 border border-[#B8D4FF] rounded-xl hover:border-[#2563EB] hover:bg-white transition-all whitespace-nowrap cursor-pointer"
                  >
                    {copiedAction === 'progress-summary' ? (
                      <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#506B94]" />
                    )}
                    <span>
                      {copiedAction === 'progress-summary' ? 'Summary Copied' : 'Copy Summary'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareProgressLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white glossy-btn rounded-xl active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                  >
                    {copiedAction === 'progress-share' ? (
                      <Check className="w-3.5 h-3.5" />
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
              <div className="card-elevated border border-white/85 rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#506B94]">
                      Overall Work Completed
                    </span>
                    <div className="flex items-baseline gap-3">
                      <span className="font-display font-mono-tabular text-4xl sm:text-5xl font-bold text-[#102C59]">
                        {trackerStats.overallPercent}%
                      </span>
                      <span className="text-xs text-[#506B94]">
                        {trackerStats.doneCount} of {trackerStats.totalCount} milestones done ·{' '}
                        {trackerStats.clientVerifiedCount} client verified
                      </span>
                    </div>
                  </div>

                  {/* Clean 4-Metric Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                    <div className="px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#B8D4FF]/65">
                      <div className="text-[11px] text-[#506B94]">Done</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#0F766E]">
                        {trackerStats.doneCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#B8D4FF]/65">
                      <div className="text-[11px] text-[#506B94]">In Progress</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#2563EB]">
                        {trackerStats.inProgressCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#B8D4FF]/65">
                      <div className="text-[11px] text-[#506B94]">In Review</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#B45309]">
                        {trackerStats.inReviewCount}
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#B8D4FF]/65">
                      <div className="text-[11px] text-[#506B94]">Verified</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#102C59]">
                        {trackerStats.clientVerifiedCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Glossy Progress Bar */}
                <div
                  className="w-full h-3.5 rounded-full bg-[#DCEBFF] border border-[#B8D4FF]/80 overflow-hidden p-0.5"
                  role="progressbar"
                  aria-valuenow={trackerStats.overallPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Overall project completion percentage"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#5C9BFF] via-[#2563EB] to-[#1646A5] transition-all duration-300"
                    style={{ width: `${trackerStats.overallPercent}%` }}
                  />
                </div>

                {/* Editable Shared Project Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-[#B8D4FF]/55">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                      Project Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.projectTitle}
                      onChange={(e) => updateTrackerMeta('projectTitle', e.target.value)}
                      placeholder="e.g. Bakery Website Launch"
                      className="w-full px-3 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF]/80 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                      Client Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.clientName}
                      onChange={(e) => updateTrackerMeta('clientName', e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="w-full px-3 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF]/80 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                      Freelancer Name
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.freelancerName}
                      onChange={(e) => updateTrackerMeta('freelancerName', e.target.value)}
                      placeholder="e.g. Aarav Patel"
                      className="w-full px-3 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF]/80 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                      Target Delivery
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.targetDate}
                      onChange={(e) => updateTrackerMeta('targetDate', e.target.value)}
                      placeholder="e.g. 25 May 2026"
                      className="w-full px-3 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF]/80 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                      Budget (₹)
                    </span>
                    <input
                      type="text"
                      value={effectiveTracker.budgetLabel}
                      onChange={(e) => updateTrackerMeta('budgetLabel', e.target.value)}
                      placeholder="e.g. ₹25,000"
                      className="w-full px-3 py-2 text-xs font-mono-tabular text-[#102C59] bg-white border border-[#B8D4FF]/80 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                    />
                  </label>
                </div>
              </div>

              {/* Milestones & Deliverables Section */}
              <div className="card-elevated border border-white/85 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#102C59]">
                      Milestones &amp; Work Breakdown
                    </h2>
                    <p className="text-xs text-[#506B94]">
                      Update completion sliders and notes as work progresses; clients can verify finished deliverables.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddMilestone((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1646A5] bg-white/90 border border-[#78AEFF] rounded-xl hover:bg-[#DCEBFF]/70 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Milestone</span>
                  </button>
                </div>

                {showAddMilestone && (
                  <form
                    onSubmit={handleAddMilestone}
                    className="p-4 rounded-xl bg-white/90 border border-[#78AEFF] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                  >
                    <label className="sm:col-span-5 block">
                      <span className="block text-[11px] font-medium text-[#506B94] mb-1">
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
                        className="w-full px-3 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      />
                    </label>
                    <label className="sm:col-span-2 block">
                      <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                        Owner
                      </span>
                      <select
                        value={newMilestoneDraft.owner}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, owner: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      >
                        <option value="Freelancer">Freelancer</option>
                        <option value="Client">Client</option>
                        <option value="Both">Both</option>
                      </select>
                    </label>
                    <label className="sm:col-span-2 block">
                      <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                        Due Date
                      </span>
                      <input
                        type="text"
                        value={newMilestoneDraft.dueDate}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, dueDate: e.target.value }))
                        }
                        placeholder="e.g. 18 May"
                        className="w-full px-2.5 py-2 text-xs text-[#102C59] bg-white border border-[#B8D4FF] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      />
                    </label>
                    <label className="sm:col-span-2 block">
                      <span className="block text-[11px] font-medium text-[#506B94] mb-1">
                        Value (₹)
                      </span>
                      <input
                        type="text"
                        value={newMilestoneDraft.amountInr}
                        onChange={(e) =>
                          setNewMilestoneDraft((d) => ({ ...d, amountInr: e.target.value }))
                        }
                        placeholder="₹5,000"
                        className="w-full px-2.5 py-2 text-xs font-mono-tabular text-[#102C59] bg-white border border-[#B8D4FF] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      />
                    </label>
                    <div className="sm:col-span-1 flex items-center justify-end gap-1.5">
                      <button
                        type="submit"
                        className="w-full px-3 py-2 text-xs font-semibold text-white glossy-btn rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </form>
                )}

                {effectiveTracker.milestones.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[#506B94]">
                    No milestones added yet. Click <strong>Add Milestone</strong> or sync deliverables from your brief.
                  </div>
                ) : (
                  <div className="divide-y divide-[#B8D4FF]/55">
                    {effectiveTracker.milestones.map((ms, idx) => (
                      <div key={ms.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex-1 min-w-[220px] space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tabular text-xs font-semibold text-[#506B94]">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <input
                                type="text"
                                value={ms.title}
                                onChange={(e) =>
                                  handleUpdateMilestone(ms.id, { title: e.target.value })
                                }
                                aria-label={`Milestone ${idx + 1} title`}
                                className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-[#102C59] focus:outline-none focus:bg-white/80 focus:px-2 py-0.5 rounded-lg"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-3 pl-6 text-xs text-[#506B94]">
                              <label className="inline-flex items-center gap-1">
                                <span>Owner:</span>
                                <select
                                  value={ms.owner}
                                  onChange={(e) =>
                                    handleUpdateMilestone(ms.id, { owner: e.target.value })
                                  }
                                  className="bg-transparent font-medium text-[#102C59] focus:outline-none cursor-pointer"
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
                                  className="w-24 bg-transparent text-[#102C59] placeholder:text-[#506B94]/70 focus:outline-none focus:bg-white/80 rounded px-1"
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
                                  className="w-24 font-mono-tabular bg-transparent text-[#102C59] placeholder:text-[#506B94]/70 focus:outline-none focus:bg-white/80 rounded px-1"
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
                                  ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                                  : ms.status === 'in_review'
                                  ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                                  : ms.status === 'in_progress'
                                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                                  : 'bg-white border-[#B8D4FF] text-[#506B94]'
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
                                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                                  : 'bg-white/85 border-[#B8D4FF] text-[#102C59] hover:border-[#2563EB]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{ms.clientApproved ? 'Client Verified' : 'Verify Done'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(ms.id)}
                              aria-label={`Delete milestone ${ms.title}`}
                              className="p-1.5 text-[#506B94] hover:text-[#B91C1C] rounded-lg hover:bg-white/75 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Interactive Slider + Progress Note */}
                        <div className="pl-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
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
                              className="flex-1 accent-[#2563EB] cursor-pointer"
                            />
                            <span className="font-mono-tabular text-xs font-bold text-[#102C59] w-10 text-right">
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
                              className="w-full px-3 py-1.5 text-xs text-[#102C59] placeholder:text-[#506B94]/75 bg-white/85 border border-[#B8D4FF]/70 rounded-xl focus:outline-none focus:border-[#2563EB]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Shared Client & Freelancer Updates Log */}
              <div className="card-elevated border border-white/85 rounded-2xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#102C59]">
                    Progress Updates Log
                  </h2>
                  <p className="text-xs text-[#506B94]">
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
                    className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm text-[#102C59] placeholder:text-[#506B94] bg-white border border-[#B8D4FF]/85 rounded-xl focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30"
                  />
                  <button
                    type="submit"
                    disabled={!progressUpdateText.trim()}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      progressUpdateText.trim()
                        ? 'glossy-btn text-white cursor-pointer'
                        : 'bg-[#EBF3FF] text-[#506B94] border border-[#B8D4FF]/65 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post Update</span>
                  </button>
                </form>

                {effectiveTracker.updates.length === 0 ? (
                  <p className="text-xs text-[#506B94] py-2">
                    No updates logged yet. Post your first milestone check-in above.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#B8D4FF]/50">
                    {effectiveTracker.updates.map((upd) => (
                      <li key={upd.id} className="py-3 first:pt-1 last:pb-0">
                        <div className="flex items-center gap-2 text-[11px] text-[#506B94] mb-0.5">
                          <span className="font-semibold text-[#1646A5]">{upd.author}</span>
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
                        <p className="text-sm text-[#102C59] leading-relaxed">{upd.text}</p>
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
          <div className="shrink-0 border-b border-[#B8D4FF]/65 bg-white/55 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#506B94]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#102C59]">
              {session.selectedRole === 'client' ? 'Client Workspace' : 'Freelancer Workspace'}
            </span>
            <span aria-hidden="true" className="text-[#506B94]">·</span>
            <span>Stream: {session.stream}</span>
            {session.sourceText && (
              <>
                <span aria-hidden="true" className="text-[#506B94]">·</span>
                <button
                  type="button"
                  onClick={() => setShowStreamPicker((v) => !v)}
                  className="font-medium text-[#2563EB] hover:text-[#1646A5] underline underline-offset-2 cursor-pointer"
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
              className="hidden sm:inline-flex items-center gap-1.5 text-[#506B94] hover:text-[#102C59] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>New Session</span>
            </button>
          </div>
        </div>

        {/* Inline Stream Switcher Bar */}
        {showStreamPicker && (
          <div className="border-t border-[#B8D4FF]/65 bg-[#DCEBFF]/85">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#506B94] mr-1">
                Switch stream:
              </span>
              {STREAMS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleChangeStream(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all whitespace-nowrap cursor-pointer ${
                    session.stream === st
                      ? 'glossy-btn text-white border-[#78AEFF]'
                      : 'bg-white/80 text-[#102C59] border-[#B8D4FF]/75 hover:border-[#2563EB] hover:text-[#102C59]'
                  }`}
                >
                  {st}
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
          className="shrink-0 border-b border-[#FCD34D] bg-[#FFFBEB]/92 print:hidden"
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-[#92400E]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#B45309]" />
              <span>{apiNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiNotice(null)}
              className="text-[#92400E] hover:text-[#102C59] cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Framed Chat Background Block (distinguishes chat stage from website background) */}
      <div className="flex-1 min-h-0 flex flex-col px-2.5 sm:px-5 py-2.5 sm:py-4 overflow-hidden">
        <div
          className={`${
            drawerOpen ? 'max-w-3xl' : 'max-w-4xl'
          } w-full mx-auto flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl chat-stage-block overflow-hidden transition-all`}
        >
          {/* Centered Scrollable Chat Transcript */}
          <main
            id="main-content"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll"
          >
            <div
              className={`${
                drawerOpen ? 'max-w-2xl' : 'max-w-3xl'
              } mx-auto px-3.5 sm:px-6 py-6 sm:py-7 pb-10 space-y-6 transition-all`}
            >
          {session.messages.map((msg) => {
            const isUser = msg.sender === 'user';

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end section-fade-up">
                  <div className="max-w-[85%] sm:max-w-[78%] bg-gradient-to-b from-[#4C8EFF] via-[#2563EB] to-[#1646A5] text-white px-5 py-3.5 rounded-2xl rounded-br-md text-[15px] leading-[1.62] whitespace-pre-wrap border border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_8px_20px_-6px_rgba(37,99,235,0.42)]">
                    {msg.text}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className="card-elevated border border-white/80 rounded-2xl p-5 sm:p-6 space-y-4 section-fade-up"
              >
                <div className="flex items-center gap-2 text-xs text-[#506B94]">
                  <BrandMark size="sm" />
                  <span className="font-display font-bold text-[#102C59]">
                    BriefReady
                  </span>
                  {msg.stream && (
                    <>
                      <span aria-hidden="true" className="text-[#506B94]">·</span>
                      <span className="font-medium text-[#2563EB]">{msg.stream}</span>
                    </>
                  )}
                </div>

                {msg.text && (
                  <BotTypewriterMessage text={msg.text} animate={msg.animate} />
                )}

                {/* Interactive Branching Controls: Client Entry */}
                {msg.kind === 'client-entry' && !session.entryMode && (
                  <div className="pt-1 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectClientMode('improve')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>Improve my existing idea</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectClientMode('scratch')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white/85 border border-white/80 text-[#102C59] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>Build an idea from scratch</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Interactive Branching Controls: Freelancer Entry */}
                {msg.kind === 'freelancer-entry' && !session.entryMode && (
                  <div className="pt-1 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectFreelancerMode('paste')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>Paste a Client Request</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectFreelancerMode('stream')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white/85 border border-white/80 text-[#102C59] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>Scope by Stream</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession((prev) => ({ ...prev, entryMode: 'paste' }));
                        runFullAnalysis(SAMPLE_FREELANCER_REQUEST);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white/85 border border-[#78AEFF] text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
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
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white/85 border border-[#78AEFF] text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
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
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white/85 border border-[#78AEFF] text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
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
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                      {STREAMS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            msg.kind === 'select-stream-scratch'
                              ? handlePickStreamForScratch(st)
                              : handlePickStreamForFreelancer(st)
                          }
                          className="px-4 py-3 text-left text-sm font-semibold text-[#102C59] bg-white/80 border border-[#B8D4FF]/80 rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
                        >
                          {st}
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
                          className="text-xs font-mono-tabular text-[#506B94]"
                        >
                          Question {session.scratchStepIndex + 1} of{' '}
                          {SCRATCH_STEP_ORDER.length}
                          {isMultiScratchStep ? ' · Select one or more' : ''}
                        </div>
                        {session.scratchStepIndex > 0 && (
                          <button
                            type="button"
                            onClick={handleScratchBack}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1646A5] cursor-pointer"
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
                                      ? 'glossy-btn text-white border-[#2563EB]'
                                      : 'text-[#102C59] bg-white/80 border-[#B8D4FF]/80 hover:bg-[#DCEBFF] hover:border-[#2563EB]'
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
                                  ? 'glossy-btn text-white border-[#2563EB]/45'
                                  : 'bg-[#EBF3FF] text-[#1646A5] border-white/80 hover:border-[#2563EB]'
                              }`}
                            >
                              Other
                            </button>
                            <button
                              type="button"
                              aria-pressed={scratchMultiSelections.includes("I'm not sure yet")}
                              onClick={() =>
                                handleToggleScratchMultiOption("I'm not sure yet")
                              }
                              className={`px-4 py-2.5 text-sm rounded-xl border transition-all cursor-pointer ${
                                scratchMultiSelections.includes("I'm not sure yet")
                                  ? 'glossy-btn text-white border-[#2563EB]'
                                  : 'text-[#506B94] bg-[#EBF3FF] border-dashed border-[#B8D4FF] hover:border-[#2563EB] hover:text-[#102C59]'
                              }`}
                            >
                              I&apos;m not sure yet
                            </button>
                          </div>

                          {scratchOtherActive && (
                            <input
                              type="text"
                              autoFocus
                              value={scratchOtherValue}
                              onChange={(e) => setScratchOtherValue(e.target.value)}
                              placeholder="Type any extra deliverable or feature…"
                              className="w-full max-w-lg px-4 py-2.5 text-sm bg-white border border-[#2563EB] ring-4 ring-[#6D9CFF]/35 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:outline-none"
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
                              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <span>Continue</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            {scratchMultiSelections.length > 0 && (
                              <span className="text-xs text-[#506B94]">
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
                                className="px-4 py-2.5 text-sm font-medium text-left text-[#102C59] bg-white/80 border border-[#B8D4FF]/80 rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
                              >
                                {opt}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setScratchOtherActive(true)}
                              className={`px-4 py-2.5 text-sm font-semibold rounded-xl border transition-all cursor-pointer ${
                                scratchOtherActive
                                  ? 'glossy-btn text-white border-[#2563EB]/45'
                                  : 'bg-[#EBF3FF] text-[#1646A5] border-white/80 hover:border-[#2563EB]'
                              }`}
                            >
                              Other
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAnswerScratchStep("I'm not sure yet")
                              }
                              className="px-4 py-2.5 text-sm text-[#506B94] bg-[#EBF3FF] border border-dashed border-[#B8D4FF] rounded-xl hover:border-[#2563EB] hover:text-[#102C59] transition-all cursor-pointer"
                            >
                              I&apos;m not sure yet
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
                                className="flex-1 px-4 py-2.5 text-sm bg-white border border-[#2563EB] ring-4 ring-[#6D9CFF]/35 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2.5 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                              >
                                Continue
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
                      className="text-xs font-medium text-[#2563EB] underline underline-offset-2 hover:text-[#1646A5] cursor-pointer"
                    >
                      Wrong stream? Change stream
                    </button>
                  </div>
                )}

                {/* Final Complete Project Brief presented at the end of Q&A */}
                {(msg.kind === 'final-brief' || msg.kind === 'analysis-card') &&
                  activeFindings.length > 0 && (
                    <FadeUpSection className="glossy-surface border border-[#B8D4FF]/80 rounded-xl p-5 space-y-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#B8D4FF]/75 pb-3.5">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#102C59]">
                            {effectivePrd.projectTitle || 'Complete Project Brief'}
                          </h3>
                          <p className="text-xs text-[#506B94] mt-0.5">
                            {session.stream} · Version v{session.briefVersion || 1} · Currency: INR (₹)
                          </p>
                        </div>
                        <span className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#EBF3FF] text-[#1646A5]">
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
                                  ? 'bg-[#FFFBEB]/85 border-[#FCD34D]/80'
                                  : 'bg-white/90 border-[#B8D4FF]/75'
                              }`}
                            >
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#506B94]">
                                {field.label}
                              </div>
                              <p
                                className={`mt-1 text-sm leading-snug ${
                                  isEmpty
                                    ? 'text-[#92400E] italic'
                                    : 'text-[#102C59] font-medium'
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
                        <div className="pt-2 border-t border-[#B8D4FF]/65 space-y-2">
                          <div className="text-xs font-bold text-[#102C59]">
                            Deliverables Checklist
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#102C59]">
                            {effectiveBrief.checklist.map((item, idx) => (
                              <li
                                key={item.id || idx}
                                className="flex items-start justify-between gap-3"
                              >
                                <span>• {item.item}</span>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${
                                    item.confirmed ? 'text-[#0F766E]' : 'text-[#B45309]'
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
                        <div className="p-3.5 rounded-xl bg-[#EBF3FF]/85 border border-[#B8D4FF] text-xs text-[#102C59] leading-relaxed">
                          <span className="font-semibold">Still needed (optional): </span>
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
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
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
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/80 text-[#102C59] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] active:scale-[0.98] transition-all cursor-pointer"
                        >
                          <span>Open Final PRD</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadMarkdown}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/80 text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download .md</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/80 text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] cursor-pointer"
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
                  session.questions.some((q) => !q.answered) &&
                  msg.id === session.messages[session.messages.length - 1]?.id && (
                    <div className="pt-1 space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {session.questions
                          .filter((q) => !q.answered)
                          .slice(0, 4)
                          .map((q, idx) => {
                            const realIdx = session.questions.indexOf(q);
                            const isPicked = activeChatQuestionIdx === realIdx;
                            return (
                              <button
                                key={realIdx}
                                type="button"
                                onClick={() => handleSelectChatQuestion(realIdx)}
                                className={`text-xs text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                                  isPicked
                                    ? 'bg-[#DCEBFF] border-[#2563EB] text-[#102C59] ring-2 ring-[#6D9CFF]/40 font-medium'
                                    : 'bg-white/85 border-[#B8D4FF]/80 text-[#102C59] hover:bg-[#DCEBFF] hover:border-[#2563EB] hover:-translate-y-0.5'
                                }`}
                              >
                                <span className="font-mono-tabular font-semibold text-[#2563EB] mr-1.5">
                                  0{idx + 1}.
                                </span>
                                {q.text}
                              </button>
                            );
                          })}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#506B94]">
                        <span>
                          Pick any question above or reply directly below to continue.
                        </span>
                        <button
                          type="button"
                          onClick={handleShowCompleteBriefInChat}
                          className="font-semibold text-[#2563EB] hover:text-[#1646A5] underline underline-offset-2 cursor-pointer"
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

      {/* Pinned Modern Deep Glossy Composer with Selected Question Indicator + 5,000-char limit */}
      <div className="shrink-0 z-10 border-t border-[#B8D4FF]/80 glossy-dock">
        <form
          onSubmit={handleComposerSubmit}
          className={`${
            drawerOpen ? 'max-w-2xl' : 'max-w-3xl'
          } mx-auto px-4 sm:px-6 pt-3 pb-2.5 space-y-1.5`}
        >
          {activeChatQuestionIdx !== null &&
            session.questions[activeChatQuestionIdx] &&
            !session.questions[activeChatQuestionIdx].answered && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#DCEBFF]/90 border border-[#78AEFF]/80 text-xs text-[#102C59]">
                <span className="truncate">
                  <span className="font-semibold text-[#1646A5]">Replying to: </span>
                  {session.questions[activeChatQuestionIdx].text}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveChatQuestionIdx(null)}
                  aria-label="Clear selected question"
                  className="text-[#506B94] hover:text-[#102C59] shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

          {isListening && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              <span className="inline-flex items-center gap-2 font-medium">
                <Mic className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <span>Listening — speak your request or reply now…</span>
              </span>
              <button
                type="button"
                onClick={stopVoiceInput}
                className="font-semibold text-[#B91C1C] hover:text-[#7F1D1D] underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Stop
              </button>
            </div>
          )}

          {voiceNotice && !isListening && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-xs text-[#92400E]">
              <span>{voiceNotice}</span>
              <button
                type="button"
                onClick={() => setVoiceNotice(null)}
                aria-label="Dismiss voice notice"
                className="text-[#92400E] hover:text-[#102C59] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2.5 sm:gap-3">
            <div
              className={`flex-1 glossy-surface border rounded-2xl px-4 py-2.5 transition-all ${
                composerTooLong
                  ? 'border-[#DC2626] ring-4 ring-[#FCA5A5]/40'
                  : isListening
                  ? 'border-[#DC2626] ring-4 ring-[#FECACA]/60'
                  : 'border-white/85 focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-[#6D9CFF]/35'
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
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#102C59] placeholder:text-[#506B94] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isAnalyzing}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop voice input' : 'Speak into chat'}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl border transition-all shrink-0 ${
                isAnalyzing
                  ? 'bg-[#EBF3FF] text-[#506B94]/50 border-[#B8D4FF]/65 cursor-not-allowed'
                  : isListening
                  ? 'bg-[#DC2626] text-white border-[#EF4444] shadow-[0_8px_20px_-6px_rgba(220,38,38,0.5)] active:scale-[0.97] cursor-pointer'
                  : 'bg-white/95 text-[#1646A5] border-[#B8D4FF] hover:border-[#2563EB] hover:bg-[#EFF6FF] active:scale-[0.97] cursor-pointer'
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
              className={`inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                composerText.trim() && !isAnalyzing && !composerTooLong
                  ? 'glossy-btn text-white active:scale-[0.98] cursor-pointer'
                  : 'bg-[#EBF3FF] text-[#506B94] border border-[#B8D4FF]/65 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{!session.sourceText ? 'Send' : 'Reply'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#506B94]">
            <span>
              Do not paste passwords or customers&apos; personal details. BriefReady does not verify statements or estimate effort/price.
            </span>
            <span
              className={`font-mono-tabular whitespace-nowrap shrink-0 ${
                composerTooLong ? 'text-[#B91C1C] font-semibold' : 'text-[#506B94]'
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
          className="fixed inset-0 z-40 flex justify-end md:static md:inset-auto md:z-auto md:w-[50%] lg:w-[48%] md:max-w-2xl md:h-full md:min-h-0 md:shrink-0"
          role="region"
          aria-label="BriefReady Traceable Findings, Draft Brief, and Final PRD"
        >
          {/* Mobile Backdrop Only */}
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#102C59]/20 backdrop-blur-[2px] drawer-backdrop-in md:hidden"
          />

          {/* Side-by-Side Liquid Glass Panel */}
          <aside className="relative z-50 md:z-auto w-full max-w-2xl md:max-w-none h-full min-h-0 overflow-hidden glossy-drawer border-l border-white/80 flex flex-col drawer-slide-in">
            {/* Drawer Header */}
            <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#B8D4FF]/75 glossy-bar flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#102C59] truncate">
                  Brief &amp; PRD
                </h2>
                <div className="flex items-center gap-1 p-1 bg-white border border-[#B8D4FF]/65 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('findings')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'findings'
                        ? 'glossy-btn text-white'
                        : 'text-[#506B94] hover:text-[#102C59]'
                    }`}
                  >
                    Findings ({counts.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('brief')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'brief'
                        ? 'glossy-btn text-white'
                        : 'text-[#506B94] hover:text-[#102C59]'
                    }`}
                  >
                    Draft Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('prd')}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                      drawerTab === 'prd'
                        ? 'glossy-btn text-white'
                        : 'text-[#506B94] hover:text-[#102C59]'
                    }`}
                  >
                    Final PRD
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center text-[#506B94] hover:text-[#102C59] rounded-xl hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer shrink-0"
                aria-label="Close brief panel"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Empty State inside Drawer */}
            {!session.sourceText ? (
              <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/80 border border-[#B8D4FF]/80 flex items-center justify-center text-[#2563EB] mb-4">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#102C59]">
                  No project request analyzed yet
                </h3>
                <p className="mt-2 text-sm text-[#506B94] max-w-md leading-relaxed">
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
                  className="mt-6 px-5 py-2.5 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                >
                  Load Sample Request
                </button>
              </div>
            ) : drawerTab === 'findings' ? (
              /* ============================================================ */
              /* TAB 1: REVIEW FINDINGS, WAVY VAGUE MARKS, QUESTIONS & RE-RUN */
              /* ============================================================ */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain slate-scroll">
                {/* Pinned Original Request Source Box with Wavy Vague Underlines */}
                <div className="sticky top-0 z-10 bg-white/92 backdrop-blur-md border-b border-[#B8D4FF]/75 px-4 sm:px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-[#102C59]">
                      Original Request — Exact-Quote Source
                    </span>
                    <span className="text-xs text-[#506B94]">
                      Click any finding to highlight its exact phrase ·{' '}
                      <span className="underline decoration-[#D97706] decoration-wavy underline-offset-2 text-[#92400E] font-medium">
                        vague words
                      </span>
                    </span>
                  </div>

                  <div className="bg-white/95 border border-[#B8D4FF]/80 rounded-xl p-3.5 text-sm leading-[1.78] text-[#506B94] max-h-36 overflow-y-auto slate-scroll whitespace-pre-wrap">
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
                              className="px-0.5 rounded-xs bg-[#FEF3C7] text-[#92400E] underline decoration-[#D97706] decoration-wavy underline-offset-2"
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
                            ? 'bg-[#B8D4FF] text-[#102C59] ring-2 ring-[#2563EB]'
                            : 'bg-[#DCEBFF] text-[#1646A5] ring-1 ring-[#78AEFF]'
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
                                ? 'underline decoration-[#D97706] decoration-wavy underline-offset-2'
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

                  {/* Legend + Counts */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#506B94]">
                    <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular">
                      <span className="text-[#0F766E] font-semibold">
                        {counts.confirmed} Confirmed
                      </span>
                      <span aria-hidden="true" className="text-[#506B94]">·</span>
                      <span className="text-[#B45309] font-semibold">
                        {counts.unclear} Unclear
                      </span>
                      <span aria-hidden="true" className="text-[#506B94]">·</span>
                      <span className="text-[#B91C1C] font-semibold">
                        {counts.missing} Missing
                      </span>
                      <span aria-hidden="true" className="text-[#506B94]">·</span>
                      <span className="text-[#2563EB] font-semibold">
                        {counts.currentPractice} Current Practice
                      </span>
                    </div>
                    <span className="font-medium text-[#506B94]">{session.stream}</span>
                  </div>
                </div>

                {/* Filter Bar + Undo Removals + Add Finding */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-[#B8D4FF]/65 flex flex-wrap items-center justify-between gap-3 bg-[#EBF3FF]">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#B8D4FF]/65 rounded-xl">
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
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#506B94] hover:text-[#102C59]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {removedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleUndoRemovals}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FFFBEB] border border-[#FCD34D] rounded-xl text-[#92400E] hover:bg-[#FEF3C7] transition-all cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Undo removals ({removedCount})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAddingCustomFinding((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/80 rounded-xl text-[#102C59] hover:border-[#2563EB] hover:bg-[#DCEBFF] transition-all cursor-pointer"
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
                    className="px-4 sm:px-6 py-4 bg-[#EBF3FF] border-b border-[#B8D4FF]/75 space-y-3"
                  >
                    <div className="text-xs font-bold text-[#102C59]">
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
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-white/85 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:border-[#2563EB] focus:ring-4 focus:ring-[#6D9CFF]/35 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={customDraft.label}
                        onChange={(e) =>
                          setCustomDraft((d) => ({ ...d, label: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                        className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                        className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                          className="px-3 py-1.5 text-xs font-medium text-[#506B94] hover:text-[#102C59] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 text-xs font-semibold glossy-btn text-white rounded-lg cursor-pointer"
                        >
                          Save Finding
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Findings List */}
                <div className="p-4 sm:p-6 space-y-2.5">
                  {filteredFindings.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[#506B94]">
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
                              ? 'bg-white/95 border-[#2563EB] ring-2 ring-[#6D9CFF]/40'
                              : isUnacceptedAi
                              ? 'bg-[#FAF5FF]/85 border-[#D8B4FE] hover:border-[#9333EA]'
                              : 'glossy-surface border-[#B8D4FF]/75 hover:border-[#78AEFF]'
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
                                className="w-full px-3 py-2 text-sm bg-white border border-[#2563EB] rounded-xl text-[#102C59] focus:outline-none"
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
                                  className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                                  className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                                  className="px-2.5 py-1.5 text-xs bg-white border border-white/85 rounded-lg text-[#102C59]"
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
                                    className="px-3 py-1.5 text-xs font-medium text-[#506B94] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditFinding(finding.id)}
                                    className="px-3.5 py-1.5 text-xs font-semibold glossy-btn text-white rounded-lg cursor-pointer"
                                  >
                                    Save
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
                                  <span aria-hidden="true" className="text-[#506B94]">
                                    ·
                                  </span>
                                  <span className="text-[#506B94]">
                                    {TYPE_DISPLAY[finding.type] || finding.type}
                                  </span>
                                  {finding.decision_state === 'current_practice' && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#DCEBFF] text-[#1646A5]">
                                      Current practice, not a request
                                    </span>
                                  )}
                                  {isUnacceptedAi && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#F3E8FF] text-[#6B21A8]">
                                      AI suggestion
                                    </span>
                                  )}
                                  {finding.edited && (
                                    <span className="text-[11px] text-[#506B94] italic">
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
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#6B21A8] text-white hover:bg-[#581C87] transition-colors cursor-pointer"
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
                                    className="px-2 py-1 text-[11px] font-medium bg-white border border-[#B8D4FF]/80 rounded-lg text-[#102C59] focus:border-[#2563EB] focus:outline-none cursor-pointer"
                                  >
                                    <option value="confirmed">Confirmed</option>
                                    <option value="unclear">Unclear</option>
                                    <option value="missing">Missing</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditFinding(finding)}
                                    className="p-1.5 text-[#506B94] hover:text-[#102C59] rounded-lg hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
                                    aria-label="Edit finding"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteFinding(finding.id)}
                                    className="p-1.5 text-[#506B94] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                                    aria-label="Remove finding"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p className="text-sm leading-relaxed text-[#102C59]">
                                {finding.text}
                              </p>

                              {finding.source_quote && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectFinding(finding.id);
                                  }}
                                  className="text-left text-xs text-[#2563EB] hover:text-[#1646A5] underline decoration-[#78AEFF] underline-offset-2 font-mono-tabular cursor-pointer"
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
                      <div className="p-4 rounded-xl bg-[#FFFBEB]/90 border border-[#FCD34D] space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-[#92400E]">
                          Decisions not settled (quick check)
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[#78350F]">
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
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E] hover:text-[#78350F] underline underline-offset-2 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Undo removals ({removedCount})</span>
                        </button>
                      ) : (
                        <span className="text-xs text-[#506B94]">
                          Review &amp; relabel items above, then refine your confirmed brief.
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawerTab('brief')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span>Continue to Draft Brief</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Questions Manager (M4) */}
                <FadeUpSection className="px-4 sm:px-6 py-6 bg-white/95 border-t border-[#B8D4FF]/75 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#102C59]">
                        Questions for the Client
                      </h3>
                      <p className="text-xs text-[#506B94]">
                        Tick, edit, reorder, or add questions — only ticked questions are copied or used for re-analysis.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#B8D4FF]/85 text-[#102C59] rounded-xl hover:border-[#2563EB] hover:bg-[#DCEBFF] transition-all cursor-pointer"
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
                            ? 'bg-[#0F766E] text-white'
                            : 'glossy-btn text-white'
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

                  <div className="divide-y divide-[#B8D4FF]/60 glossy-surface border border-[#B8D4FF]/75 rounded-xl overflow-hidden">
                    {session.questions.length === 0 ? (
                      <div className="p-4 text-xs text-[#506B94]">
                        No questions yet. Click &ldquo;Add question&rdquo; to draft one.
                      </div>
                    ) : (
                      session.questions.map((q, idx) => {
                        const isSelected = q.selected !== false;
                        return (
                          <div key={idx} className="p-3.5 space-y-2.5">
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleQuestionSelected(idx)}
                                aria-label={`Include question ${idx + 1}`}
                                className="mt-2 h-4 w-4 rounded border-[#78AEFF] text-[#2563EB] focus:ring-[#6D9CFF] cursor-pointer shrink-0"
                              />
                              <span className="font-mono-tabular text-xs font-semibold text-[#2563EB] pt-2 shrink-0">
                                {idx + 1}.
                              </span>
                              <div className="flex-1 min-w-0 space-y-1">
                                <input
                                  type="text"
                                  value={q.text}
                                  onChange={(e) =>
                                    handleEditQuestionText(idx, e.target.value)
                                  }
                                  placeholder="Write a clear question for the client…"
                                  aria-label={`Question ${idx + 1} wording`}
                                  className={`w-full px-3 py-1.5 text-sm bg-white/95 border border-[#B8D4FF]/80 rounded-lg focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30 focus:outline-none ${
                                    q.answered
                                      ? 'line-through text-[#506B94]'
                                      : 'text-[#102C59]'
                                  }`}
                                />
                                {q.answered && q.answerText && (
                                  <p className="text-xs font-medium text-[#0F766E] flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Answered: {q.answerText}</span>
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveQuestion(idx, -1)}
                                  aria-label={`Move question ${idx + 1} up`}
                                  className="p-1.5 text-[#506B94] hover:text-[#102C59] rounded-lg hover:bg-[#B8D4FF]/40 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === session.questions.length - 1}
                                  onClick={() => handleMoveQuestion(idx, 1)}
                                  aria-label={`Move question ${idx + 1} down`}
                                  className="p-1.5 text-[#506B94] hover:text-[#102C59] rounded-lg hover:bg-[#B8D4FF]/40 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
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
                                    className="px-2 py-1 text-xs font-semibold text-[#2563EB] hover:text-[#1646A5] cursor-pointer"
                                  >
                                    {answeringQuestionIdx === idx ? 'Close' : 'Answer'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQuestion(idx)}
                                  aria-label={`Delete question ${idx + 1}`}
                                  className="p-1.5 text-[#506B94] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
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
                                  className="flex-1 px-3.5 py-2 text-xs bg-white/95 border border-[#2563EB] ring-2 ring-[#6D9CFF]/35 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="px-4 py-2 text-xs font-semibold glossy-btn text-white rounded-xl cursor-pointer"
                                >
                                  Confirm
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
                  <FadeUpSection className="px-4 sm:px-6 py-6 bg-[#EBF3FF]/85 border-t border-[#B8D4FF]/75 space-y-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#102C59]">
                        Client&apos;s Answers — Re-Analyse Full Brief
                      </h3>
                      <p className="text-xs text-[#506B94] mt-0.5">
                        Paste replies below to combine with the unchanged original request and re-run hybrid rule + Gemini verification.
                      </p>
                    </div>

                    <div className="space-y-3">
                      {selectedQuestionsList.map((q, idx) => (
                        <div key={`${idx}-${q.text.slice(0, 24)}`} className="space-y-1">
                          <label className="block text-xs font-semibold text-[#102C59]">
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
                            className="w-full px-3.5 py-2 text-xs bg-white border border-[#B8D4FF]/85 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:border-[#2563EB] focus:ring-2 focus:ring-[#6D9CFF]/30 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[#506B94]">
                        Original request is preserved verbatim; answers append cleanly below it.
                      </span>
                      <button
                        type="button"
                        disabled={!hasClientAnswersToRun || isAnalyzing}
                        onClick={handleReanalyzeWithClientAnswers}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold glossy-btn text-white rounded-xl active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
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
                <div className="sticky top-0 z-10 bg-white/92 backdrop-blur-md border-b border-[#B8D4FF]/75 px-4 sm:px-6 py-3.5 flex flex-wrap items-center gap-2">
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
                        ? 'bg-[#0F766E] text-white'
                        : 'glossy-btn text-white'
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/85 text-[#102C59] rounded-xl hover:border-[#2563EB] hover:bg-[#DCEBFF] transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/85 border border-[#B8D4FF]/85 text-[#102C59] rounded-xl hover:border-[#2563EB] hover:bg-[#DCEBFF] transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Save as PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareLink}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/85 border rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'share'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-[#B8D4FF]/85 text-[#102C59] hover:border-[#2563EB]'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {copiedAction === 'share' ? 'Link Copied' : 'Share Link'}
                    </span>
                  </button>
                </div>

                <div className="px-4 sm:px-6 py-6 space-y-6">
                  {/* Confirmed-Only 9-Field Brief Section */}
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-[#102C59]">
                          Confirmed-Only Project Brief (9 Fields)
                        </h3>
                        <p className="text-xs text-[#506B94] mt-0.5">
                          Only Confirmed findings populate this brief. Unclear, missing, and current-practice items stay marked{' '}
                          <span className="font-semibold text-[#92400E]">To be confirmed</span> until settled.
                        </p>
                      </div>
                      {session.brief && (
                        <button
                          type="button"
                          onClick={() =>
                            setSession((prev) => ({ ...prev, brief: null }))
                          }
                          className="text-xs font-semibold text-[#2563EB] hover:text-[#1646A5] underline underline-offset-2 cursor-pointer shrink-0"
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
                            className="p-3.5 rounded-xl bg-white/90 border border-[#B8D4FF]/75 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-xs font-bold text-[#102C59]">
                                {field.label}
                              </label>
                              <span
                                className={`text-[11px] font-semibold ${
                                  isEmpty ? 'text-[#B45309]' : 'text-[#0F766E]'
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
                              className={`w-full px-3 py-2 text-sm rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-[#6D9CFF]/40 ${
                                isEmpty
                                  ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#102C59] placeholder:text-[#92400E]'
                                  : 'border-[#B8D4FF]/85 bg-white text-[#102C59] focus:border-[#2563EB]'
                              }`}
                            />
                            {!isEmpty && quotes.length > 0 && (
                              <p className="text-[11px] text-[#506B94] font-mono-tabular">
                                From the request: &ldquo;{quotes.join('" · "')}&rdquo;
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Editable Deliverables Checklist */}
                  <section className="pt-5 border-t border-[#B8D4FF]/75 space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#102C59]">
                          Deliverables Checklist
                        </h3>
                        <p className="text-xs text-[#506B94]">
                          Edit items inline, toggle Confirmed vs. To be confirmed, or add new deliverables.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddChecklistItem}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#B8D4FF]/85 text-[#102C59] rounded-xl hover:border-[#2563EB] hover:bg-[#DCEBFF] cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add item</span>
                      </button>
                    </div>

                    {effectiveBrief.checklist.length === 0 ? (
                      <div className="p-4 rounded-xl bg-white/80 border border-dashed border-[#B8D4FF] text-xs text-[#506B94]">
                        No deliverables confirmed yet. Click &ldquo;Add item&rdquo; or confirm deliverables in Findings.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {effectiveBrief.checklist.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-white/95 border border-[#B8D4FF]/75"
                          >
                            <input
                              type="text"
                              value={item.item}
                              onChange={(e) =>
                                handleChecklistItemChange(idx, e.target.value)
                              }
                              placeholder="Deliverable description…"
                              aria-label={`Deliverable ${idx + 1}`}
                              className="flex-1 min-w-[180px] px-2.5 py-1.5 text-sm text-[#102C59] bg-transparent border border-transparent focus:border-[#2563EB] focus:bg-white rounded-lg focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleToggleChecklistConfirmed(idx)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                                item.confirmed
                                  ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                                  : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                              }`}
                            >
                              {item.confirmed ? 'Confirmed' : 'To be confirmed'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveChecklistItem(idx)}
                              aria-label={`Remove deliverable ${idx + 1}`}
                              className="p-1.5 text-[#506B94] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Client Approval & Version Status (C2, C3) */}
                  <section className="pt-5 border-t border-[#B8D4FF]/75 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4.5 h-4.5 text-[#2563EB]" />
                        <h3 className="font-display text-lg font-bold text-[#102C59]">
                          Client Approval &amp; Sign-Off
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-[#EBF3FF] font-mono-tabular font-semibold text-[#1646A5]">
                          v{session.briefVersion || 1}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-semibold ${
                            session.approvalStatus === 'approved'
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : session.approvalStatus === 'changes_requested'
                              ? 'bg-[#FEF2F2] text-[#991B1B]'
                              : 'bg-[#FFFBEB] text-[#92400E]'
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

                    <div className="p-4 rounded-xl bg-white/90 border border-[#B8D4FF]/80 space-y-3">
                      <input
                        type="text"
                        value={approvalNoteDraft}
                        onChange={(e) => setApprovalNoteDraft(e.target.value)}
                        placeholder="Optional approval or change-request note (e.g. Approved ₹25,000 cap, ready for kickoff)…"
                        className="w-full px-3.5 py-2 text-xs bg-white border border-[#B8D4FF]/85 rounded-xl text-[#102C59] placeholder:text-[#506B94] focus:border-[#2563EB] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetApprovalStatus('approved')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve Brief</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetApprovalStatus('changes_requested')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                        >
                          <span>Request Changes</span>
                        </button>
                        {session.approvalStatus !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleSetApprovalStatus('draft')}
                            className="px-3 py-2 text-xs font-medium text-[#506B94] hover:text-[#102C59] cursor-pointer"
                          >
                            Reset to Draft
                          </button>
                        )}
                      </div>
                      {session.approvalNote && (
                        <p className="text-xs text-[#506B94] pt-1 border-t border-[#B8D4FF]/60">
                          Latest note: <span className="text-[#102C59] font-medium">{session.approvalNote}</span>
                        </p>
                      )}
                    </div>
                  </section>

                  {/* Edit History Timeline (C3) */}
                  <section className="pt-5 border-t border-[#B8D4FF]/75 space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowHistoryPanel((v) => !v)}
                      className="w-full flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-[#102C59]">
                        <History className="w-4 h-4 text-[#2563EB]" />
                        <span>Edit History ({(session.history || []).length})</span>
                      </span>
                      <span className="text-xs font-medium text-[#2563EB]">
                        {showHistoryPanel ? 'Hide' : 'Show timeline'}
                      </span>
                    </button>

                    {showHistoryPanel && (
                      <div className="rounded-xl bg-white/85 border border-[#B8D4FF]/75 divide-y divide-[#B8D4FF]/55 max-h-56 overflow-y-auto slate-scroll">
                        {(session.history || []).length === 0 ? (
                          <div className="p-3.5 text-xs text-[#506B94]">
                            No edits logged yet in this session.
                          </div>
                        ) : (
                          (session.history || []).map((entry) => (
                            <div
                              key={entry.id}
                              className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-[#102C59]">
                                  {entry.action}
                                </div>
                                {entry.detail && (
                                  <div className="text-[#506B94] truncate">
                                    {entry.detail}
                                  </div>
                                )}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-[#506B94] shrink-0">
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
                <div className="sticky top-0 z-10 bg-white/92 backdrop-blur-md border-b border-[#B8D4FF]/75 px-4 sm:px-6 py-3.5 flex flex-wrap items-center gap-2">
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
                        ? 'bg-[#0F766E] text-white'
                        : 'glossy-btn text-white'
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/80 border border-white/85 text-[#102C59] rounded-xl hover:border-[#2563EB] transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/80 border border-white/85 text-[#102C59] rounded-xl hover:border-[#2563EB] transition-all cursor-pointer active:scale-[0.98]"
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/80 border rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'whatsapp'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-white/85 text-[#102C59] hover:border-[#2563EB]'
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/80 border rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'prd-questions'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-white/85 text-[#102C59] hover:border-[#2563EB]'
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/80 border rounded-xl transition-all cursor-pointer active:scale-[0.98] ${
                      copiedAction === 'share'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-white/85 text-[#102C59] hover:border-[#2563EB]'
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
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#B8D4FF]/75">
                    <div className="flex-1 min-w-[220px]">
                      <label className="block text-xs font-medium text-[#506B94] mb-1">
                        Document Title
                      </label>
                      <input
                        type="text"
                        value={effectivePrd.projectTitle}
                        onChange={(e) =>
                          handlePrdFieldChange('projectTitle', e.target.value)
                        }
                        className="w-full font-display text-2xl font-bold text-[#102C59] bg-transparent border-b border-transparent hover:border-[#B8D4FF]/80 focus:border-[#2563EB] focus:outline-none pb-1"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handlePolishPrdWithGemini}
                        disabled={isPolishingPrd || counts.total === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/85 border border-[#78AEFF] text-[#1646A5] rounded-xl hover:bg-[#DCEBFF] hover:border-[#2563EB] transition-all cursor-pointer disabled:opacity-50"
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
                          className="px-2.5 py-1.5 text-xs font-medium text-[#506B94] hover:text-[#102C59] cursor-pointer"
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
                      <label className="block font-display text-sm font-bold text-[#102C59]">
                        {section.label}
                      </label>
                      <textarea
                        rows={section.rows}
                        value={effectivePrd[section.key] || ''}
                        onChange={(e) =>
                          handlePrdFieldChange(section.key, e.target.value)
                        }
                        className="w-full px-4 py-3 text-sm leading-relaxed text-[#102C59] bg-white/95 border border-[#B8D4FF]/80 rounded-xl focus:border-[#2563EB] focus:ring-4 focus:ring-[#6D9CFF]/35 focus:outline-none transition-all"
                      />
                    </FadeUpSection>
                  ))}

                  <div className="pt-4 border-t border-[#B8D4FF]/75 flex flex-wrap items-center justify-between gap-3 text-xs text-[#506B94]">
                    <span>
                      Strictly compiled from {counts.total} active finding
                      {counts.total === 1 ? '' : 's'} · Currency: INR (₹) · v{session.briefVersion || 1}
                    </span>
                    <button
                      type="button"
                      onClick={handleShareLink}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#1646A5] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Copy UTF-8 Share URL</span>
                    </button>
                  </div>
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
          className="fixed inset-0 z-50 flex md:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#102C59]/22 backdrop-blur-[2px] drawer-backdrop-in"
          />
          <nav className="relative z-50 w-72 max-w-[85vw] h-full glossy-drawer border-r border-white/80 flex flex-col mobile-menu-in">
            <div className="px-5 h-14 border-b border-[#B8D4FF]/75 flex items-center justify-between">
              <div className="inline-flex items-center gap-2.5">
                <BrandMark size="md" />
                <span className="font-display text-lg font-bold text-[#102C59]">
                  BriefReady
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#506B94] hover:bg-[#B8D4FF]/40 hover:text-[#102C59] cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-1.5 flex-1">
              <div className="px-3 py-2 text-xs text-[#506B94]">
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
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-[#102C59] hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
              >
                Findings &amp; Questions ({counts.total})
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkspaceView('chat');
                  setDrawerTab('brief');
                  setDrawerOpen(true);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-[#102C59] hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
              >
                Draft Brief &amp; Checklist
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkspaceView('chat');
                  setDrawerTab('prd');
                  setDrawerOpen(true);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-[#102C59] hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
              >
                Final PRD &amp; Export
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerOpen(false);
                  setWorkspaceView('tracker');
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-[#1646A5] hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
              >
                Project Tracker ({trackerStats.overallPercent}%)
              </button>

              <button
                type="button"
                onClick={() => {
                  handleShareProgressLink();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-[#2563EB] hover:bg-[#B8D4FF]/40 transition-colors cursor-pointer"
              >
                {copiedAction === 'progress-share'
                  ? 'Progress Link Copied'
                  : 'Share Progress Link'}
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
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-[#506B94] hover:bg-[#B8D4FF]/40 hover:text-[#102C59] transition-colors cursor-pointer"
                  >
                    Change Stream
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleDownloadMarkdown();
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-[#506B94] hover:bg-[#B8D4FF]/40 hover:text-[#102C59] transition-colors cursor-pointer"
                  >
                    Download brief.md
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handlePrintPdf();
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-medium text-[#506B94] hover:bg-[#B8D4FF]/40 hover:text-[#102C59] transition-colors cursor-pointer"
                  >
                    Save as PDF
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
                    ? 'text-[#2563EB] hover:bg-[#B8D4FF]/40 cursor-pointer'
                    : 'text-[#506B94] cursor-not-allowed'
                }`}
              >
                {copiedAction === 'share' ? 'Brief Share Link Copied' : 'Copy Brief Share Link'}
              </button>
            </div>

            <div className="p-4 border-t border-[#B8D4FF]/75 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/80 border border-[#B8D4FF]/80 text-[#102C59] hover:border-[#2563EB] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{session.projectId ? 'Saved · My Projects' : 'Save / My Projects'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetToRoleGate}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold bg-white/80 border border-[#B8D4FF]/80 text-[#102C59] hover:border-[#2563EB] cursor-pointer"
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
            className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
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
