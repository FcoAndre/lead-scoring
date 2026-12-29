import {
  applyEmailGuardrails,
  parseEmailProposal,
  proposeEmail,
  type EmailContext,
  type EmailProposal,
  type ProposalSource,
} from "@/lib/email-agent";

const MODEL_URL = process.env.HANDOFF_MODEL_URL ?? "https://api.openai.com/v1/chat/completions";
const MODEL_NAME = process.env.HANDOFF_MODEL_NAME ?? "gpt-4.1-mini";

function modelKey() {
  return process.env.HANDOFF_MODEL_API_KEY || process.env.OPENAI_API_KEY || "";
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? trimmed;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    try {
      return JSON.parse(raw.slice(start, end + 1)) as unknown;
    } catch {
      return null;
    }
  }
}

export async function proposeEmailForReview(context: EmailContext): Promise<{
  proposal: EmailProposal;
  source: ProposalSource;
}> {
  const fallback = proposeEmail(context);
  const key = modelKey();
  if (!key) return { proposal: fallback, source: "rules" };

  try {
    const response = await fetch(MODEL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a B2B marketing agent. Return JSON only with keys action, actionLabel, confidence, reasons, contextUsed, questions, audience, goal, tone, cta, journey, emails, checks. action is reply_now, nurture, reactivate, or ask. journey items have kind entry|email|wait|exit, label, detail. emails have step, subject, preview, body, cta. checks have label, passed, note. Never invent facts that are not in the lead or the brief. If the brief is thin, choose ask and return questions with no emails. A cold lead never gets reply_now.",
          },
          {
            role: "user",
            content: JSON.stringify(context),
          },
        ],
      }),
    });

    if (!response.ok) return { proposal: fallback, source: "rules" };

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { proposal: fallback, source: "rules" };

    const parsed = parseEmailProposal(extractJson(content));
    if (!parsed) return { proposal: fallback, source: "rules" };

    return { proposal: applyEmailGuardrails(context, parsed), source: "model" };
  } catch {
    return { proposal: fallback, source: "rules" };
  }
}
