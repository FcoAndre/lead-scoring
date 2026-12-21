import { budgetLabel, companySizeLabel, type LeadInput } from "@/lib/lead";
import type { LeadScore } from "@/lib/score";

const UPSERT_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts/batch/upsert";

export type HubSpotPushResult = { ok: true; contactId: string } | { ok: false; message: string };

function splitName(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  const firstname = parts[0] ?? name;
  const lastname = parts.slice(1).join(" ");
  return { firstname, lastname };
}

function contactMessage(lead: LeadInput, score: LeadScore) {
  return [
    lead.need,
    "",
    `Budget: ${budgetLabel(lead.budget)}`,
    `Company size: ${companySizeLabel(lead.companySize)}`,
    `Score: ${score.score} (${score.band})`,
    score.explanation,
    "Source: https://lab.fasdigitalmarketing.com/form2",
  ].join("\n");
}

export function hubSpotContactProperties(lead: LeadInput, score: LeadScore) {
  const { firstname, lastname } = splitName(lead.name);

  return {
    email: lead.email,
    firstname,
    lastname,
    company: lead.company,
    jobtitle: lead.role,
    company_size: companySizeLabel(lead.companySize),
    message: contactMessage(lead, score),
  };
}

export async function upsertHubSpotContact(
  lead: LeadInput,
  score: LeadScore,
): Promise<HubSpotPushResult> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!token) {
    return {
      ok: false,
      message: "HubSpot is not connected yet. The request was not sent.",
    };
  }

  const email = lead.email.trim().toLowerCase();
  const properties = hubSpotContactProperties({ ...lead, email }, score);

  let response: Response;
  try {
    response = await fetch(UPSERT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [
          {
            id: email,
            idProperty: "email",
            properties,
          },
        ],
      }),
    });
  } catch {
    return { ok: false, message: "Could not reach HubSpot. Try again." };
  }

  if (!response.ok) {
    return { ok: false, message: "HubSpot did not accept this request. Try again." };
  }

  const payload = (await response.json()) as {
    results?: Array<{ id?: string }>;
    errors?: unknown[];
  };
  const contactId = payload.results?.[0]?.id;

  if (!contactId || (payload.errors && payload.errors.length > 0)) {
    return { ok: false, message: "HubSpot did not accept this request. Try again." };
  }

  return { ok: true, contactId };
}
