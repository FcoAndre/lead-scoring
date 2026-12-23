import { budgetLabel, type Budget } from "@/lib/lead";
import { bandFor, type Band, type ScoreFactor } from "@/lib/score";

export const decisions = ["nurture", "mql", "sql", "unqualified"] as const;
export type Decision = (typeof decisions)[number];

export const lifecycleStages = ["lead", "marketingqualifiedlead", "salesqualifiedlead"] as const;
export type LifecycleStage = (typeof lifecycleStages)[number];

export const leadStatuses = ["NEW", "OPEN", "IN_PROGRESS", "UNQUALIFIED"] as const;
export type LeadStatus = (typeof leadStatuses)[number];

export type ProposalSource = "rules" | "model";

export type HandoffDecision = {
  decision: Decision;
  lifecycleStage: LifecycleStage;
  leadStatus: LeadStatus;
  confidence: number;
  reasons: string[];
  risks: string[];
  handoffNote: string;
  firstQuestion: string;
  createDeal: boolean;
  slaHours: number;
};

export type HandoffContext = {
  name: string;
  email: string;
  company: string;
  role: string;
  need: string;
  budget?: Budget | "";
  companySize?: string;
  score?: number;
  band?: Band;
  factors?: ScoreFactor[];
  lifecycleStage?: string;
  leadStatus?: string;
};

export const decisionLabel: Record<Decision, string> = {
  nurture: "Nurture",
  mql: "MQL",
  sql: "SQL",
  unqualified: "Unqualified",
};

export const lifecycleLabel: Record<LifecycleStage, string> = {
  lead: "Lead",
  marketingqualifiedlead: "Marketing Qualified Lead",
  salesqualifiedlead: "Sales Qualified Lead",
};

export const leadStatusLabel: Record<LeadStatus, string> = {
  NEW: "New",
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  UNQUALIFIED: "Unqualified",
};

const decisionValues = new Set<string>(decisions);
const lifecycleValues = new Set<string>(lifecycleStages);
const leadStatusValues = new Set<string>(leadStatuses);

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function mentions(text: string, words: readonly string[]) {
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(text));
}

export function titleCanInfluence(role: string) {
  const text = normalize(role);
  return mentions(text, [
    "ceo",
    "cmo",
    "cto",
    "coo",
    "cfo",
    "founder",
    "owner",
    "partner",
    "director",
    "head",
    "vp",
    "president",
    "manager",
  ]);
}

export function budgetIsDefined(budget: string | undefined) {
  return Boolean(budget && budget !== "undefined");
}

export function needLooksReal(need: string) {
  return need.trim().length >= 40;
}

export function parseScoreFromMessage(message: string) {
  const match = message.match(/Score:\s*(\d{1,3})\s*\((hot|warm|cold)\)/i);
  if (!match) return undefined;
  const score = Number(match[1]);
  if (!Number.isFinite(score) || score < 0 || score > 100) return undefined;
  return { score, band: match[2].toLowerCase() as Band };
}

export function parseBudgetFromMessage(message: string): Budget | undefined {
  const match = message.match(/Budget:\s*(.+)/i);
  if (!match) return undefined;
  const label = match[1].trim().toLowerCase();
  if (label.includes("not defined")) return "undefined";
  if (label.includes("up to")) return "up-to-5k";
  if (label.includes("5k to 15k") || label.includes("$5k")) return "5k-15k";
  if (label.includes("15k to 40k")) return "15k-40k";
  if (label.includes("40k to 100k")) return "40k-100k";
  if (label.includes("over")) return "over-100k";
  return undefined;
}

function firstName(name: string) {
  return name.split(/\s+/).filter(Boolean)[0] ?? name;
}

function slaFor(decision: Decision) {
  if (decision === "sql") return 4;
  if (decision === "unqualified") return 0;
  return 48;
}

function stageFor(decision: Decision): { lifecycleStage: LifecycleStage; leadStatus: LeadStatus } {
  if (decision === "sql") {
    return { lifecycleStage: "salesqualifiedlead", leadStatus: "IN_PROGRESS" };
  }
  if (decision === "unqualified") {
    return { lifecycleStage: "lead", leadStatus: "UNQUALIFIED" };
  }
  if (decision === "mql") {
    return { lifecycleStage: "marketingqualifiedlead", leadStatus: "OPEN" };
  }
  return { lifecycleStage: "marketingqualifiedlead", leadStatus: "OPEN" };
}

function defaultQuestion(context: HandoffContext, decision: Decision) {
  if (decision === "sql") {
    return `What would a good first result look like for ${context.company} in the next 30 days?`;
  }
  if (decision === "unqualified") {
    return "Is there a later date when this problem becomes a priority?";
  }
  return "What have you already tried, and what is still blocking the team?";
}

function defaultNote(context: HandoffContext, decision: Decision, reasons: string[]) {
  const scoreText =
    typeof context.score === "number"
      ? `Score ${context.score}${context.band ? ` (${context.band})` : ""}.`
      : "No saved score yet.";
  const budgetText = context.budget ? `Budget: ${budgetLabel(context.budget as Budget)}.` : "";

  return [
    `${decisionLabel[decision]} for ${context.name}, ${context.role} at ${context.company}.`,
    scoreText,
    budgetText,
    context.need,
    reasons[0] ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function fieldsForDecision(decision: Decision) {
  return { ...stageFor(decision), slaHours: slaFor(decision), createDeal: decision === "sql" };
}

/**
 * Keep SQL behind the written entry rules, even when a model asks for it.
 */
export function applyGuardrails(context: HandoffContext, proposal: HandoffDecision): HandoffDecision {
  const score = context.score ?? 0;
  const budgetDefined = budgetIsDefined(context.budget);
  const titleReady = titleCanInfluence(context.role);
  const needReady = needLooksReal(context.need);
  const risks = [...proposal.risks];
  let decision = proposal.decision;

  if (decision === "sql" && (score < 70 || !budgetDefined || !titleReady || !needReady)) {
    decision = score >= 40 && needReady ? "mql" : "nurture";
    risks.push("SQL needs a score of 70, a defined budget, a title with influence, and a clear problem.");
  }

  if (decision === "mql" && (score < 40 || !needReady)) {
    decision = score < 40 && !budgetDefined ? "unqualified" : "nurture";
    risks.push("MQL needs a score of 40 and a problem described in at least one sentence.");
  }

  const fields = fieldsForDecision(decision);
  return {
    ...proposal,
    decision,
    ...fields,
    confidence: Math.min(1, Math.max(0, proposal.confidence)),
    reasons: proposal.reasons.filter(Boolean).slice(0, 5),
    risks: risks.filter(Boolean).slice(0, 5),
    handoffNote: proposal.handoffNote.trim() || defaultNote(context, decision, proposal.reasons),
    firstQuestion: proposal.firstQuestion.trim() || defaultQuestion(context, decision),
  };
}

export function proposeHandoff(context: HandoffContext): HandoffDecision {
  const score = context.score ?? 0;
  const band = context.band ?? bandFor(score);
  const budgetDefined = budgetIsDefined(context.budget);
  const titleReady = titleCanInfluence(context.role);
  const needReady = needLooksReal(context.need);
  const reasons: string[] = [];
  const risks: string[] = [];

  if (typeof context.score === "number") {
    reasons.push(`Saved score is ${context.score} (${band}).`);
  } else {
    risks.push("No saved score was found for this email.");
  }

  if (titleReady) reasons.push(`${context.role} can influence the budget.`);
  else risks.push(`${context.role || "This title"} is far from the approver.`);

  if (budgetDefined && context.budget) reasons.push(`Budget is ${budgetLabel(context.budget as Budget)}.`);
  else risks.push("Budget is not defined yet.");

  if (needReady) reasons.push("The problem is described clearly enough to brief sales.");
  else risks.push("The problem is still too short to brief sales.");

  let decision: Decision = "nurture";
  if (score >= 70 && budgetDefined && titleReady && needReady) {
    decision = "sql";
  } else if (score < 40 && !budgetDefined && !needReady) {
    decision = "unqualified";
  } else if (score >= 40 && needReady) {
    decision = "mql";
  }

  const fields = fieldsForDecision(decision);
  const confidence =
    decision === "sql" ? 0.86 : decision === "unqualified" ? 0.8 : decision === "mql" ? 0.74 : 0.68;

  return applyGuardrails(context, {
    decision,
    ...fields,
    confidence,
    reasons,
    risks,
    handoffNote: defaultNote(context, decision, reasons),
    firstQuestion: defaultQuestion(context, decision),
  });
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim()] : []));
}

export function parseHandoffDecision(value: unknown): HandoffDecision | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.decision !== "string" || !decisionValues.has(record.decision)) return null;

  const decision = record.decision as Decision;
  const fields = fieldsForDecision(decision);
  const lifecycleStage =
    typeof record.lifecycleStage === "string" && lifecycleValues.has(record.lifecycleStage)
      ? (record.lifecycleStage as LifecycleStage)
      : fields.lifecycleStage;
  const leadStatus =
    typeof record.leadStatus === "string" && leadStatusValues.has(record.leadStatus)
      ? (record.leadStatus as LeadStatus)
      : fields.leadStatus;
  const confidence = typeof record.confidence === "number" ? record.confidence : 0.6;

  return {
    decision,
    lifecycleStage,
    leadStatus,
    confidence,
    reasons: asStringArray(record.reasons),
    risks: asStringArray(record.risks),
    handoffNote: typeof record.handoffNote === "string" ? record.handoffNote : "",
    firstQuestion: typeof record.firstQuestion === "string" ? record.firstQuestion : "",
    createDeal: decision === "sql",
    slaHours: fields.slaHours,
  };
}

export function greetingName(name: string) {
  return firstName(name);
}
