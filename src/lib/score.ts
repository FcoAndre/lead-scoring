import { budgetLabel, companySizeLabel, type LeadInput, type LeadIntake } from "@/lib/lead";

export type Band = "hot" | "warm" | "cold";

export type ScoreFactor = {
  label: string;
  points: number;
  max: number;
  reason: string;
};

export type LeadScore = {
  score: number;
  band: Band;
  explanation: string;
  factors: ScoreFactor[];
};

export type ScoredLead = LeadInput &
  LeadIntake &
  LeadScore & {
    id: string;
    createdAt: string;
  };

export const bandLabel: Record<Band, string> = {
  hot: "Hot",
  warm: "Warm",
  cold: "Cold",
};

/** Hot from 70. Warm from 40. Below that, cold. */
export function bandFor(score: number): Band {
  if (score >= 70) return "hot";
  if (score >= 40) return "warm";
  return "cold";
}

const budgetPoints = {
  undefined: 4,
  "up-to-5k": 10,
  "5k-15k": 16,
  "15k-40k": 22,
  "40k-100k": 26,
  "over-100k": 30,
} as const;

const sizePoints = {
  "1-10": 8,
  "11-50": 12,
  "51-200": 16,
  "201-1000": 18,
  "1000+": 20,
} as const;

/**
 * English words in "What do you need to solve?".
 * If any word in an item appears, the score rises by `points` once.
 * To add another, copy an item and change the words and the weight.
 * Capitalization does not change the result.
 */
export const problemSignals = [
  { label: "automation", points: 4, words: ["automation", "crm", "nurture", "workflow"] },
  { label: "funnel", points: 4, words: ["lead", "leads", "funnel", "pipeline", "mql", "sql"] },
  { label: "urgency", points: 3, words: ["urgent", "urgency", "now", "deadline", "asap"] },
  {
    label: "revenue",
    points: 3,
    words: ["sale", "sales", "revenue", "conversion", "quota"],
  },
] as const;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function mentions(text: string, words: readonly string[]) {
  return words.some((word) => new RegExp(`\\b${escapeRegExp(normalize(word))}\\b`).test(text));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function foundWords(text: string, words: readonly string[]) {
  return words.filter((word) => mentions(text, [word]));
}

function roleFactor(role: string): ScoreFactor {
  const text = normalize(role);
  const max = 20;

  if (mentions(text, ["ceo", "cmo", "cto", "coo", "cfo", "founder", "owner", "partner"])) {
    return {
      label: "Title",
      points: 20,
      max,
      reason: "Title can approve the budget.",
    };
  }

  if (mentions(text, ["director", "head", "vp", "president"])) {
    return {
      label: "Title",
      points: 18,
      max,
      reason: "Leadership title, close to the decision.",
    };
  }

  if (mentions(text, ["manager", "supervisor", "coordinator"])) {
    return {
      label: "Title",
      points: 14,
      max,
      reason: "Management title, with influence and without the final say.",
    };
  }

  if (mentions(text, ["analyst", "specialist", "assistant", "intern"])) {
    return {
      label: "Title",
      points: 8,
      max,
      reason: "Operational title, far from the approver.",
    };
  }

  return {
    label: "Title",
    points: 11,
    max,
    reason: "Title given, with no clear decision signal.",
  };
}

function needFactor(need: string): ScoreFactor {
  const text = normalize(need);
  const max = 30;
  let points = text.length >= 180 ? 20 : text.length >= 100 ? 18 : text.length >= 40 ? 14 : 8;
  const found: string[] = [];

  for (const signal of problemSignals) {
    const hits = foundWords(text, signal.words);
    if (hits.length === 0) continue;
    points += signal.points;
    found.push(...hits);
  }

  points = Math.min(points, max);
  const reason =
    found.length > 0
      ? `Words that raised the score: ${found.join(", ")}.`
      : "None of the listed words appeared in the problem.";

  return { label: "Problem", points, max, reason };
}

function explain(band: Band, factors: ScoreFactor[]) {
  const open = {
    hot: "Hot lead: worth opening the conversation now.",
    warm: "Warm lead: there is a fit, without maximum urgency.",
    cold: "Cold lead: the fit is still too low for the top of the queue.",
  }[band];

  const weak = factors.filter((factor) => factor.points / factor.max < 0.5);
  if (weak.length === 0) {
    return `${open} Budget, company size, title, and problem all pull the score up.`;
  }

  if (weak.length === factors.length) {
    return `${open} None of the four signals reaches half its weight.`;
  }

  const names = weak.map((factor) => factor.label.toLowerCase());
  const listed =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${open} What holds the score down is ${listed}.`;
}

/**
 * Score from 0 to 100 using four fixed weights.
 * The sum is deterministic: the same lead always receives the same score.
 * When the model is connected, it replaces this function and returns the same shape.
 */
export function scoreLead(lead: LeadInput): LeadScore {
  const factors: ScoreFactor[] = [
    {
      label: "Budget",
      points: budgetPoints[lead.budget],
      max: 30,
      reason:
        lead.budget === "undefined"
          ? "Budget is not defined yet."
          : `Budget range: ${budgetLabel(lead.budget)}.`,
    },
    {
      label: "Company size",
      points: sizePoints[lead.companySize],
      max: 20,
      reason: `Company of ${companySizeLabel(lead.companySize).toLowerCase()}.`,
    },
    roleFactor(lead.role),
    needFactor(lead.need),
  ];

  const score = factors.reduce((total, factor) => total + factor.points, 0);
  const band = bandFor(score);

  return { score, band, explanation: explain(band, factors), factors };
}
