
// 1. Vague words
export const VAGUE_TERMS = [
  "modern", "simple", "nice", "clean", "professional",
  "beautiful", "attractive", "user-friendly", "user friendly",
  "fast", "quickly", "quick", "asap", "soon", "urgent",
  "cheap", "affordable", "flexible", "maybe", "good", "best",
  "premium", "minimal", "sleek", "basic", "etc",
  "something like", "like my friend's",
];

// 2. Date expressions
const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|" +
  "jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|" +
  "nov(?:ember)?|dec(?:ember)?";

const DATE_PATTERNS: RegExp[] = [
  /\b(asap|today|tonight|tomorrow)\b/gi,
  /\b(this|next)\s+(week|month|year|weekend|monday|tuesday|wednesday|thursday|friday)\b/gi,
  /\bwithin\s+\d+\s+(days?|weeks?|months?)\b/gi,
  /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g,
  new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+(${MONTHS})\\b`, "gi"),
  new RegExp(`\\b(by|before|in)\\s+(${MONTHS})\\b`, "gi"),
  /\b(exam season|festival|diwali|launch day)\b/gi,
];

// 3. Decisions every project needs
export const DECISIONS = [
  {
    key: "pages",
    label: "Pages and structure",
    words: ["page", "pages", "home", "about", "contact", "section", "screen"],
  },
  {
    key: "features",
    label: "Features (what the site or app must do)",
    words: [
      "order", "book", "booking", "login", "payment", "pay", "form",
      "search", "cart", "gallery", "blog", "track", "menu", "feature",
    ],
  },
  {
    key: "content",
    label: "Who provides text, images and logo",
    words: [
      "content", "photos", "images", "logo", "text",
      "we will provide", "i will provide", "i will send",
    ],
  },
  {
    key: "deadline",
    label: "Exact deadline",
    words: ["deadline", "date", "by "],
  },
  {
    key: "done",
    label: "Definition of done",
    words: [
      "done when", "finished", "complete", "acceptance", "sign off", "approve",
    ],
  },
  {
    key: "budget",
    label: "Budget",
    words: ["budget", "rs", "rs.", "inr", "rupees", "lakh", "price", "cost", "dollar"],
  },
  {
    key: "hosting",
    label: "Domain and hosting",
    words: ["domain", "hosting", "host", "server"],
  },
  {
    key: "platform",
    label: "Platform (web, Android, iOS)",
    words: ["web", "website", "android", "ios", "iphone", "mobile", "desktop", "app"],
  },
];

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type Hit = { term: string; start: number; end: number };

export function findVague(text: string): Hit[] {
  const hits: Hit[] = [];

  for (const term of VAGUE_TERMS) {
    const re = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");

    for (const m of text.matchAll(re)) {
      hits.push({
        term: m[0],
        start: m.index!,
        end: m.index! + m[0].length,
      });
    }
  }

  return hits.sort((a, b) => a.start - b.start);
}

export function findDates(text: string) {
  const hits: { text: string; start: number; end: number }[] = [];

  for (const re of DATE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      hits.push({
        text: m[0],
        start: m.index!,
        end: m.index! + m[0].length,
      });
    }
  }

  return hits.sort((a, b) => a.start - b.start);
}

export function findMissing(text: string, dates: unknown[]) {
  const lower = ` ${text.toLowerCase()} `;

  return DECISIONS.filter((d) => {
    if (d.key === "deadline" && dates.length > 0) return false;

    return !d.words.some((w) =>
      new RegExp(`\\b${escapeRegex(w)}`, "i").test(lower)
    );
  }).map((d) => ({ key: d.key, label: d.label }));
}

export function scanRequest(text: string) {
  const dates = findDates(text);

  return {
    vague: findVague(text),
    dates,
    missing: findMissing(text, dates),
  };
}
