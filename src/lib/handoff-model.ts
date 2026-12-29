import {
  applyGuardrails,
  parseHandoffDecision,
  proposeHandoff,
  type HandoffContext,
  type HandoffDecision,
  type ProposalSource,
} from "@/lib/handoff";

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

export async function proposeHandoffForReview(context: HandoffContext): Promise<{
  proposal: HandoffDecision;
  source: ProposalSource;
}> {
  const fallback = proposeHandoff(context);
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
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You qualify B2B marketing leads for HubSpot. Return JSON only with keys decision, lifecycleStage, leadStatus, confidence, reasons, risks, handoffNote, firstQuestion, createDeal, slaHours. decision is nurture, mql, sql, or unqualified. SQL needs score 70+, defined budget, a title that can influence budget, and a clear problem. Never invent facts that are not in the lead.",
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

    const parsed = parseHandoffDecision(extractJson(content));
    if (!parsed) return { proposal: fallback, source: "rules" };

    return { proposal: applyGuardrails(context, parsed), source: "model" };
  } catch {
    return { proposal: fallback, source: "rules" };
  }
}
