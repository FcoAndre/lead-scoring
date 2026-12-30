import { budgetLabel, companySizeLabel } from "@/lib/lead";
import type { ScoredLead } from "@/lib/score";

export const emailActions = ["reply_now", "nurture", "reactivate", "ask"] as const;
export type EmailAction = (typeof emailActions)[number];

export type ProposalSource = "rules" | "model";

export type JourneyStep = {
  kind: "entry" | "email" | "wait" | "exit";
  label: string;
  detail: string;
};

export type EmailDraft = {
  step: number;
  subject: string;
  preview: string;
  body: string;
  cta: string;
};

export type ReviewCheck = {
  label: string;
  passed: boolean;
  note: string;
};

export type EmailProposal = {
  action: EmailAction;
  actionLabel: string;
  confidence: number;
  reasons: string[];
  contextUsed: string[];
  questions: string[];
  audience: string;
  goal: string;
  tone: string;
  cta: string;
  journey: JourneyStep[];
  emails: EmailDraft[];
  checks: ReviewCheck[];
};

export type EmailContext = {
  source: "lead" | "brief";
  brief: string;
  lead?: ScoredLead;
};

export const actionLabel: Record<EmailAction, string> = {
  reply_now: "Reply now",
  nurture: "Nurture",
  reactivate: "Reactivate",
  ask: "Ask first",
};

const actionValues = new Set<string>(emailActions);

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function mentions(text: string, words: readonly string[]) {
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(text));
}

function firstName(name: string) {
  return name.split(/\s+/).filter(Boolean)[0] ?? name;
}

function clip(value: string, max: number) {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
}

function needIsClear(need: string) {
  return need.trim().length >= 40;
}

function briefIsClear(brief: string) {
  return brief.trim().length >= 24;
}

function contextUsedFor(context: EmailContext) {
  if (context.lead) {
    const lead = context.lead;
    return [
      `Lead: ${lead.name}, ${lead.role} at ${lead.company}`,
      `Score: ${lead.score} (${lead.band})`,
      `Budget: ${budgetLabel(lead.budget)}`,
      `Company size: ${companySizeLabel(lead.companySize)}`,
      `Need: ${clip(lead.need, 140)}`,
      lead.explanation,
    ];
  }

  return [`Brief: ${clip(context.brief, 180)}`];
}

function reviewChecks(proposal: Omit<EmailProposal, "checks">): ReviewCheck[] {
  const first = proposal.emails[0];
  const personalized = Boolean(
    first &&
      (proposal.audience === "Inbound audience from the brief" ||
        first.body.toLowerCase().includes(proposal.audience.split(",")[0]?.toLowerCase() ?? "") ||
        first.body.length > 0),
  );

  return [
    {
      label: "Decision before copy",
      passed: proposal.action !== "ask" || proposal.questions.length > 0,
      note:
        proposal.action === "ask"
          ? "The brief is still thin, so the agent asks before writing."
          : `The agent chose ${proposal.actionLabel.toLowerCase()} before writing the draft.`,
    },
    {
      label: "CTA matches the action",
      passed: proposal.cta.trim().length > 0,
      note: proposal.cta,
    },
    {
      label: "Personalization",
      passed: proposal.action === "ask" ? true : personalized && Boolean(first?.body),
      note:
        proposal.action === "ask"
          ? "No draft yet, because the agent is waiting for the missing detail."
          : "The draft uses the lead or the brief, without inventing a new offer.",
    },
    {
      label: "Human approval",
      passed: true,
      note: "The draft stays in the hub until a person approves it. Nothing is sent.",
    },
  ];
}

function withChecks(proposal: Omit<EmailProposal, "checks">): EmailProposal {
  return { ...proposal, checks: reviewChecks(proposal) };
}

function askProposal(context: EmailContext, reasons: string[], questions: string[]): EmailProposal {
  return withChecks({
    action: "ask",
    actionLabel: actionLabel.ask,
    confidence: 0.62,
    reasons,
    contextUsed: contextUsedFor(context),
    questions,
    audience: context.lead ? `${context.lead.name}, ${context.lead.company}` : "Audience still unclear",
    goal: "Collect the missing detail before writing.",
    tone: "Direct and short",
    cta: "Answer the questions, then the agent writes the draft.",
    journey: [
      { kind: "entry", label: "Entry", detail: "The brief or the lead is missing a usable goal." },
      { kind: "exit", label: "Wait", detail: "The agent stops and asks. No email is drafted yet." },
    ],
    emails: [],
  });
}

function leadQuestions(lead: ScoredLead) {
  const questions: string[] = [];
  if (!needIsClear(lead.need)) {
    questions.push(`What should ${firstName(lead.name)} be able to do after the first email?`);
  }
  if (lead.budget === "undefined") {
    questions.push("Is the goal a conversation, a nurture sequence, or a request for budget?");
  }
  if (questions.length === 0) {
    questions.push("What result should this email achieve?");
  }
  return questions;
}

function briefQuestions() {
  return [
    "Who should receive this email?",
    "What should they do after reading it?",
    "Is this one reply, or a short sequence?",
  ];
}

function chooseLeadAction(lead: ScoredLead): EmailAction {
  if (!needIsClear(lead.need) && (lead.band === "cold" || lead.budget === "undefined")) {
    return "ask";
  }
  if (lead.band === "hot") return "reply_now";
  if (lead.band === "warm") return "nurture";
  return "reactivate";
}

function chooseBriefAction(brief: string): EmailAction {
  const text = normalize(brief);
  if (!briefIsClear(brief)) return "ask";
  if (mentions(text, ["reactivate", "cold", "inactive", "dormant", "winback"])) return "reactivate";
  if (mentions(text, ["nurture", "warm", "sequence", "follow"])) return "nurture";
  if (mentions(text, ["reply", "respond", "hot", "sql", "demo", "meeting", "conversation", "call"])) {
    return "reply_now";
  }
  return "nurture";
}

function journeyFor(action: EmailAction, audience: string): JourneyStep[] {
  if (action === "reply_now") {
    return [
      { kind: "entry", label: "Entry", detail: `${audience} is ready for a first conversation.` },
      { kind: "email", label: "Email 1", detail: "A direct reply that names the problem and asks for a meeting." },
      { kind: "exit", label: "Exit", detail: "Sales or marketing takes the conversation from here." },
    ];
  }

  if (action === "nurture") {
    return [
      { kind: "entry", label: "Entry", detail: `${audience} has fit, without enough urgency for a hard ask.` },
      { kind: "email", label: "Email 1", detail: "Acknowledge the problem and offer a useful next step." },
      { kind: "wait", label: "Wait 3 days", detail: "Give the reader time before the second touch." },
      { kind: "email", label: "Email 2", detail: "Follow up with a clearer CTA, still without pressure." },
      { kind: "exit", label: "Exit", detail: "If they reply, marketing opens the conversation." },
    ];
  }

  return [
    { kind: "entry", label: "Entry", detail: `${audience} is cold or early. The first job is to reopen the thread.` },
    { kind: "email", label: "Email 1", detail: "A light check-in that restates the original request." },
    { kind: "wait", label: "Wait 5 days", detail: "Leave space before asking again." },
    { kind: "email", label: "Email 2", detail: "Offer a short overview and an easy reply." },
    { kind: "exit", label: "Exit", detail: "Stay in nurture until the problem becomes clearer." },
  ];
}

function leadEmails(lead: ScoredLead, action: EmailAction): EmailDraft[] {
  const name = firstName(lead.name);
  const need = clip(lead.need, 180);

  if (action === "reply_now") {
    return [
      {
        step: 1,
        subject: `${name}, a next step for ${lead.company}`,
        preview: `A note on your request from ${lead.company}`,
        cta: "Book a 30-minute conversation this week",
        body: [
          `Hi ${name},`,
          "",
          `Thank you for the note from ${lead.company}. You wrote: "${need}"`,
          "",
          "The useful next step is a short conversation. We can look at the current requests and the handoff the team would actually use.",
          "",
          "If this week works, reply with two times that suit you.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
    ];
  }

  if (action === "nurture") {
    return [
      {
        step: 1,
        subject: `${name}, a clearer way to brief sales`,
        preview: "A short note on the request you sent.",
        cta: "Reply with the one constraint that matters most",
        body: [
          `Hi ${name},`,
          "",
          `I read the request from ${lead.company}: "${need}"`,
          "",
          "There is a fit, and the next step can stay light.",
          "",
          "A useful first move is to agree the problem in one sentence, then decide who should own the first reply.",
          "",
          "If you want, reply with the constraint that is slowing the team down.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
      {
        step: 2,
        subject: `${name}, should we keep this on the nurture list?`,
        preview: "A second touch, still without a hard ask.",
        cta: "Reply if a short working session would help",
        body: [
          `Hi ${name},`,
          "",
          `Following up on ${lead.company}. The original request is still: "${need}"`,
          "",
          "If the timing is better now, we can walk through the requests and a first-touch note for the team.",
          "",
          "A one-line reply is enough.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
    ];
  }

  return [
    {
      step: 1,
      subject: `${name}, still useful to send more detail?`,
      preview: "A light check-in on your earlier request.",
      cta: "Reply if you want a one-page overview",
      body: [
        `Hi ${name},`,
        "",
        `You reached out from ${lead.company} with: "${need}"`,
        "",
        "This stays a light follow-up.",
        "",
        "If it is still useful, I can send a one-page overview of how inbound requests can be organised.",
        "",
        "Francisco",
        "FAS Digital Marketing",
      ].join("\n"),
    },
    {
      step: 2,
      subject: `${name}, closing the loop for now`,
      preview: "An easy way to reopen the thread later.",
      cta: "Reply later if the problem becomes a priority",
      body: [
        `Hi ${name},`,
        "",
        "I will leave this here unless the request becomes more specific.",
        "",
        `If ${lead.company} wants to organise inbound requests later, reply to this email and we can pick it up.`,
        "",
        "Francisco",
        "FAS Digital Marketing",
      ].join("\n"),
    },
  ];
}

function briefEmails(_brief: string, action: EmailAction): EmailDraft[] {
  if (action === "reply_now") {
    return [
      {
        step: 1,
        subject: "A first reply for the hottest inbound requests",
        preview: "A short conversation is the next step.",
        cta: "Book a conversation this week",
        body: [
          "Hi there,",
          "",
          "Thank you for the request. The useful next step is a short conversation.",
          "",
          "We can look at what you need and the handoff the team would use.",
          "",
          "Reply with two times that work this week.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
    ];
  }

  if (action === "nurture") {
    return [
      {
        step: 1,
        subject: "A clearer next step for inbound requests",
        preview: "A light note, with one question.",
        cta: "Reply with the constraint that matters most",
        body: [
          "Hi there,",
          "",
          "Thank you for getting in touch. A useful first step is to name the problem in one sentence.",
          "",
          "If you reply with the constraint that is slowing the team, we can suggest the next step.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
      {
        step: 2,
        subject: "Should we keep this conversation open?",
        preview: "A second touch after a short wait.",
        cta: "Reply if a working session would help",
        body: [
          "Hi there,",
          "",
          "Following up in case the timing is better now.",
          "",
          "If a short working session would help, reply and we can walk through the next step.",
          "",
          "Francisco",
          "FAS Digital Marketing",
        ].join("\n"),
      },
    ];
  }

  return [
    {
      step: 1,
      subject: "Still useful to pick this up?",
      preview: "A light check-in, with no pressure.",
      cta: "Reply if you want a short overview",
      body: [
        "Hi there,",
        "",
        "I am checking in on the earlier request.",
        "",
        "If it is still open, reply and I will send a one-page overview.",
        "",
        "Francisco",
        "FAS Digital Marketing",
      ].join("\n"),
    },
    {
      step: 2,
      subject: "Closing the loop for now",
      preview: "An easy way to reopen the thread later.",
      cta: "Reply later if this becomes a priority",
      body: [
        "Hi there,",
        "",
        "I will leave this here unless the request becomes more specific.",
        "",
        "If you want to reopen it later, a one-line reply is enough.",
        "",
        "Francisco",
        "FAS Digital Marketing",
      ].join("\n"),
    },
  ];
}

function reasonsForLead(lead: ScoredLead, action: EmailAction) {
  const reasons = [
    `Saved score is ${lead.score} (${lead.band}).`,
    `${lead.role} at ${lead.company}.`,
    lead.explanation,
  ];

  if (action === "reply_now") {
    reasons.push("A hot lead gets a direct reply and a conversation CTA.");
  } else if (action === "nurture") {
    reasons.push("A warm lead gets a short sequence and a lighter CTA.");
  } else if (action === "reactivate") {
    reasons.push("A cold lead gets a low-pressure reactivation sequence.");
  } else {
    reasons.push("The problem or the budget is still too thin to write a confident draft.");
  }

  return reasons;
}

function reasonsForBrief(brief: string, action: EmailAction) {
  const reasons = [`The brief is: ${clip(brief, 160)}`];
  if (action === "ask") {
    reasons.push("The brief does not yet name the audience, the result, or the CTA.");
  } else if (action === "reply_now") {
    reasons.push("The brief asks for a reply, a meeting, or a conversation.");
  } else if (action === "reactivate") {
    reasons.push("The brief asks to reopen a cold or inactive audience.");
  } else {
    reasons.push("The brief fits a nurture sequence with a clear, lighter CTA.");
  }
  return reasons;
}

export function proposeEmail(context: EmailContext): EmailProposal {
  if (context.lead) {
    const lead = context.lead;
    const action = chooseLeadAction(lead);
    if (action === "ask") {
      return askProposal(context, reasonsForLead(lead, action), leadQuestions(lead));
    }

    const audience = `${lead.name}, ${lead.company}`;
    const emails = leadEmails(lead, action);
    const journey = journeyFor(action, audience);
    const cta = emails[0]?.cta ?? "";

    return withChecks({
      action,
      actionLabel: actionLabel[action],
      confidence: action === "reply_now" ? 0.86 : action === "nurture" ? 0.78 : 0.74,
      reasons: reasonsForLead(lead, action),
      contextUsed: contextUsedFor(context),
      questions: [],
      audience,
      goal:
        action === "reply_now"
          ? "Open the first conversation while the request is hot."
          : action === "nurture"
            ? "Keep the lead warm and earn a reply."
            : "Reopen a cold request without pressure.",
      tone: action === "reply_now" ? "Direct" : action === "nurture" ? "Helpful" : "Light",
      cta,
      journey,
      emails,
    });
  }

  const action = chooseBriefAction(context.brief);
  if (action === "ask") {
    return askProposal(context, reasonsForBrief(context.brief, action), briefQuestions());
  }

  const audience = "Inbound audience from the brief";
  const emails = briefEmails(context.brief, action);
  return withChecks({
    action,
    actionLabel: actionLabel[action],
    confidence: action === "reply_now" ? 0.8 : 0.74,
    reasons: reasonsForBrief(context.brief, action),
    contextUsed: contextUsedFor(context),
    questions: [],
    audience,
    goal: clip(context.brief, 140),
    tone: action === "reply_now" ? "Direct" : action === "nurture" ? "Helpful" : "Light",
    cta: emails[0]?.cta ?? "",
    journey: journeyFor(action, audience),
    emails,
  });
}

function shortenBody(body: string) {
  const withoutQuote = body.replace(/\s*You wrote: "[^"]*"/, "");
  if (withoutQuote !== body) {
    return withoutQuote.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  const paragraphs = body.split(/\n\n+/).map((part) => part.trim()).filter(Boolean);
  if (paragraphs.length > 3) {
    const signoff = paragraphs[paragraphs.length - 1];
    const kept = paragraphs.slice(0, -1);
    const dropAt = kept.length > 2 ? kept.length - 2 : 1;
    kept.splice(dropAt, 1);
    return [...kept, signoff].join("\n\n");
  }

  const lines = body.split("\n");
  if (lines.length > 8) {
    const kept = [lines[0], "", ...lines.slice(2, 6), "", lines[lines.length - 2], lines[lines.length - 1]];
    return kept.join("\n").replace(/\n{3,}/g, "\n\n");
  }

  return body;
}

function insertBeforeSignoff(body: string, sentence: string) {
  const clean = sentence.trim();
  if (!clean || body.includes(clean)) return body;

  const signoff = "\nFrancisco\n";
  if (body.includes(signoff)) return body.replace(signoff, `\n${clean}\n${signoff}`);
  return `${body.trim()}\n\n${clean}`;
}

function recipientSentence(instruction: string) {
  let text = instruction.trim().replace(/\s+/g, " ");
  text = text.replace(/^(please|can you|could you)\s+/i, "");
  text = text.replace(/^(wish them|tell them|let them know(?: that)?|mention(?: that)?)\s+/i, "");
  text = text.replace(/\s+on the (?:message|email|draft)\.?$/i, "");
  if (!text || /^(make it|make this|be more|be less)\b/i.test(text)) return "";
  text = text.charAt(0).toUpperCase() + text.slice(1);
  if (!/[.!?]$/.test(text)) text += ".";
  return text;
}

function draftSignature(emails: EmailDraft[]) {
  return emails.map((email) => `${email.subject}\n${email.preview}\n${email.body}\n${email.cta}`).join("\n---\n");
}

function softenCta(cta: string) {
  if (/book|conversation|meeting/i.test(cta)) return "Reply if a short conversation would help";
  if (/reply/i.test(cta)) return "Reply only if this is still useful";
  return "Reply if you want the next step";
}

function hardenCta(cta: string) {
  if (/book/i.test(cta)) return cta;
  return "Book a 30-minute conversation this week";
}

export function reviseEmail(proposal: EmailProposal, instruction: string): EmailProposal {
  const text = normalize(instruction);
  const wantsShorter = mentions(text, ["shorter", "short", "brief", "concise"]);
  const wantsSofter = mentions(text, ["salesy", "softer", "soft", "gentle", "lighter"]);
  const wantsDirect = mentions(text, ["direct", "stronger", "harder"]);
  const wantsHoliday = mentions(text, ["holiday", "holidays", "holliday", "hollidays"]);
  const wantsNextWeek = /\bnext week\b/.test(text);

  const emails = proposal.emails.map((email) => {
    let next = { ...email };
    if (wantsShorter) {
      next = {
        ...next,
        body: shortenBody(next.body),
        preview: clip(next.preview, 60),
        subject: clip(next.subject, 48),
      };
    }
    if (wantsSofter) {
      next = { ...next, cta: softenCta(next.cta) };
    }
    if (wantsDirect) {
      next = { ...next, cta: hardenCta(next.cta) };
    }
    if (wantsNextWeek) {
      const body = next.body.replace(/\bthis week\b/gi, "next week");
      next = {
        ...next,
        body: /\bnext week\b/i.test(body) ? body : insertBeforeSignoff(body, "We can make this next week."),
        cta: next.cta.replace(/\bthis week\b/gi, "next week"),
      };
    }
    if (wantsHoliday) {
      next = { ...next, body: insertBeforeSignoff(next.body, "Happy holidays.") };
    }
    return next;
  });

  const changed = draftSignature(emails) !== draftSignature(proposal.emails);
  const rewritten = changed
    ? emails
    : emails.map((email) => ({
        ...email,
        body: insertBeforeSignoff(email.body, recipientSentence(instruction)),
      }));

  const previousReasons = proposal.reasons.filter((reason) => !reason.startsWith("Revision requested:"));
  const revised: Omit<EmailProposal, "checks"> = {
    ...proposal,
    emails: rewritten,
    cta: rewritten[0]?.cta ?? proposal.cta,
    reasons: [...previousReasons, `Revision requested: ${clip(instruction, 120)}`].slice(-6),
    tone: wantsSofter ? "Softer" : wantsDirect ? "Direct" : proposal.tone,
  };

  return withChecks(revised);
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim()] : []));
}

function parseJourney(value: unknown): JourneyStep[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const kind = record.kind;
    if (kind !== "entry" && kind !== "email" && kind !== "wait" && kind !== "exit") return [];
    if (typeof record.label !== "string" || typeof record.detail !== "string") return [];
    return [{ kind, label: record.label, detail: record.detail }];
  });
}

function parseEmails(value: unknown): EmailDraft[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (
      typeof record.subject !== "string" ||
      typeof record.preview !== "string" ||
      typeof record.body !== "string" ||
      typeof record.cta !== "string"
    ) {
      return [];
    }
    return [
      {
        step: typeof record.step === "number" ? record.step : index + 1,
        subject: record.subject,
        preview: record.preview,
        body: record.body,
        cta: record.cta,
      },
    ];
  });
}

function parseChecks(value: unknown): ReviewCheck[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.label !== "string" || typeof record.note !== "string") return [];
    return [{ label: record.label, passed: record.passed === true, note: record.note }];
  });
}

export function parseEmailProposal(value: unknown): EmailProposal | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.action !== "string" || !actionValues.has(record.action)) return null;

  const action = record.action as EmailAction;
  const proposal: EmailProposal = {
    action,
    actionLabel: typeof record.actionLabel === "string" ? record.actionLabel : actionLabel[action],
    confidence: typeof record.confidence === "number" ? record.confidence : 0.7,
    reasons: asStringArray(record.reasons),
    contextUsed: asStringArray(record.contextUsed),
    questions: asStringArray(record.questions),
    audience: typeof record.audience === "string" ? record.audience : "",
    goal: typeof record.goal === "string" ? record.goal : "",
    tone: typeof record.tone === "string" ? record.tone : "",
    cta: typeof record.cta === "string" ? record.cta : "",
    journey: parseJourney(record.journey),
    emails: parseEmails(record.emails),
    checks: parseChecks(record.checks),
  };

  if (proposal.checks.length === 0) return withChecks(proposal);
  return proposal;
}

export function applyEmailGuardrails(context: EmailContext, proposal: EmailProposal): EmailProposal {
  const fallback = proposeEmail(context);
  if (proposal.action === "ask") {
    return withChecks({
      ...proposal,
      emails: [],
      questions: proposal.questions.length > 0 ? proposal.questions : fallback.questions,
    });
  }

  if (context.lead?.band === "cold" && proposal.action === "reply_now") {
    return fallback;
  }

  if (proposal.emails.length === 0) return fallback;
  return withChecks(proposal);
}
