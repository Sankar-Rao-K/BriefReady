/**
 * ============================================================================
 * BriefReady — Y. Monika's Frontend Code
 * ============================================================================
 * Role: Frontend (Output, Brief, Checklist, Questions, Guided Path, Exports,
 *       Progress Tracker, Client Approval & History, Accessibility & Reviews)
 * Plan Tasks: M1–M12 (Confirmed-Only 9-Field Brief, Deliverables Checklist,
 *             Interactive Questions Manager, Client Answers Re-Analysis,
 *             Guided Start Path, Markdown & PDF Export, WhatsApp Summary,
 *             #brief= / #progress= Share Links, Project Progress Tracker,
 *             Client Approval & Edit History, User Reviews & Print View)
 * ============================================================================
 */
import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  Download,
  HelpCircle,
  History,
  Link2,
  ListChecks,
  MessageSquare,
  Plus,
  Printer,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';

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
// Confirmed-Only Structured Brief Builder & Re-Analysis Helper (M2, M5, M6, M7)
// ============================================================================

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


// ============================================================================
// Y. Monika — Guided Path, Brief/Checklist, Questions, Exports, Tracker & Print
// ============================================================================

export { UserReviewSection };

export default function MonikaFrontend({
  // Shared workspace state & core callbacks from Bhavadeep's foundation
  session,
  setSession,
  runFullAnalysis,
  composerRef,
  isAnalyzing = false,
  isPolishingPrd = false,
  setIsPolishingPrd = () => {},
  setApiNotice = () => {},
  setActiveChatQuestionIdx = () => {},
  setDrawerOpen = () => {},
  setDrawerTab = () => {},
  setWorkspaceView = () => {},
  setSavedResumeCandidate = () => {},
  inferFindingTypeFromAnswer = () => 'feature',
  announce = () => {},
  BRIEFREADY_LOGO_SRC = '',
  STREAMS = [],
  FadeUpSection = ({ children, className = '' }) => <div className={className}>{children}</div>,
  AiCadenceIndicator = ({ label }) => <div>{label}</div>,
  createFreshSession = () => ({}),
  makeHistoryEntry = (action, detail) => ({ id: String(Date.now()), timestamp: Date.now(), action, detail }),
  detectStream = () => 'General',
  STORAGE_KEY = 'briefready_session_v1',
  SAMPLE_CLIENT_IDEA = '',
  onSelectClientImproveMode = () => {},
  handlePickStreamForFreelancer = () => {},
} = {}) {
  const [sharedCopiedAction, setCopiedAction] = useState(null);
  const copiedAction = sharedCopiedAction;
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

  // Inline answering & batch Client Answers re-analysis (M5 / S3)
  const [answeringQuestionIdx, setAnsweringQuestionIdx] = useState(null);
  const [questionAnswerInput, setQuestionAnswerInput] = useState('');
  const [clientAnswersDraft, setClientAnswersDraft] = useState({});
  const [approvalNoteDraft, setApprovalNoteDraft] = useState('');
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);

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
  const safeFindings = useMemo(
    () => (Array.isArray(session?.findings) ? session.findings : []),
    [session?.findings]
  );
  const safeQuestions = useMemo(
    () => (Array.isArray(session?.questions) ? session.questions : []),
    [session?.questions]
  );
  const activeFindings = useMemo(
    () => safeFindings.filter((f) => f && !f.dismissed),
    [safeFindings]
  );
  const counts = useMemo(
    () => ({ total: activeFindings.length }),
    [activeFindings]
  );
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

  // Client Mode Selection (Guided Scratch branch + delegate Improve branch)
  function handleSelectClientMode(mode) {
    if (mode === 'improve') {
      onSelectClientImproveMode();
      return;
    }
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

    const newFinding = {
      id: `user-q-${Date.now()}`,
      label: 'confirmed',
      type: inferredType,
      text: `${answer}`,
      source_quote: null,
      decision_state: 'requested',
      origin: 'user',
      accepted: true,
      dismissed: false,
    };

    const nextOpenIdxAfter = session.questions.findIndex(
      (q, idx) => !q.answered && idx !== qIdx
    );
    setActiveChatQuestionIdx(nextOpenIdxAfter >= 0 ? nextOpenIdxAfter : null);

    setSession((prev) => {
      let resolvedOneMissing = false;
      const nextFindings = prev.findings.map((f) => {
        if (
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
      const response = await fetch('/api/refine-prd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stream: session.stream,
          role: session.selectedRole,
          sourceText: session.sourceText,
          acceptedFindings: active,
          openQuestions: session.questions.filter((q) => !q.answered),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.prd) {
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
    <>
      {/* ================================================================ */}
      {/* 1. SHARED PROJECT PROGRESS TRACKER VIEW (Monika)                 */}
      {/* ================================================================ */}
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

      {/* ================================================================ */}
      {/* 2. CLIENT ENTRY, EXAMPLE IDEA, GUIDED SCRATCH STEPPER & BRIEF    */}
      {/* ================================================================ */}
      {(session?.messages || []).map((msg) => (
        <React.Fragment key={msg.id}>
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

        </React.Fragment>
      ))}

      {/* ================================================================ */}
      {/* 3. QUESTIONS MANAGER (M4) & CLIENT ANSWERS RE-ANALYSIS (M5, S3)  */}
      {/* ================================================================ */}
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

      {/* ================================================================ */}
      {/* 4. DRAWER TAB 2: CONFIRMED-ONLY 9-FIELD BRIEF, CHECKLIST,        */}
      {/*    CLIENT APPROVAL (C2, C3) & EDIT HISTORY TIMELINE              */}
      {/* ================================================================ */}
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

      {/* ================================================================ */}
      {/* 5. DRAWER TAB 3: EDITABLE FINAL PRD & ALL EXPORT HANDOFFS        */}
      {/* ================================================================ */}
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

      {/* ================================================================ */}
      {/* 6. CLEAN PRINTABLE BRIEF & PRD DOCUMENT (PDF / ACCESSIBILITY)    */}
      {/* ================================================================ */}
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
    </>
  );
}
