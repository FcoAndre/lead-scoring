import { budgetLabel, companySizeLabel, type LeadInput } from "@/lib/lead";
import type { LeadScore } from "@/lib/score";

const CONTACTS_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts";
const UPSERT_URL = `${CONTACTS_URL}/batch/upsert`;
const CONTACT_PROPERTIES_URL = "https://api.hubapi.com/crm/v3/properties/contacts";

/** HubSpot requires a legal basis before this portal will create a contact. */
const LEGAL_BASIS = "Legitimate interest – prospect/lead";

export type HubSpotPushResult = { ok: true; contactId: string } | { ok: false; message: string };

export type HubSpotContactField = {
  name: string;
  label: string;
  type: string;
  fieldType: string;
  groupName: string;
  options: { label: string; value: string }[];
};

type HubSpotPropertyPayload = {
  name?: unknown;
  label?: unknown;
  type?: unknown;
  fieldType?: unknown;
  groupName?: unknown;
  hidden?: unknown;
  calculated?: unknown;
  formField?: unknown;
  options?: unknown;
  modificationMetadata?: { readOnlyValue?: unknown };
};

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

export function hubSpotContactProperties(
  lead: LeadInput,
  score: LeadScore,
  legalBasis?: string,
) {
  const { firstname, lastname } = splitName(lead.name);

  return {
    email: lead.email,
    firstname,
    lastname,
    company: lead.company,
    jobtitle: lead.role,
    company_size: companySizeLabel(lead.companySize),
    message: contactMessage(lead, score),
    ...(legalBasis ? { hs_legal_basis: legalBasis } : {}),
  };
}

function hubSpotErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "HubSpot did not accept this request. Try again.";
  }

  const message = "message" in payload ? payload.message : undefined;
  if (typeof message === "string" && message.trim()) {
    return message;
  }

  return "HubSpot did not accept this request. Try again.";
}

async function readJson(response: Response) {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

async function contactNeedsLegalBasis(token: string, email: string) {
  const url = `${CONTACTS_URL}/${encodeURIComponent(email)}?idProperty=email&properties=hs_legal_basis`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false as const, message: "Could not reach HubSpot. Try again." };
  }

  if (response.status === 404) {
    return { ok: true as const, needsLegalBasis: true };
  }

  const payload = await readJson(response);
  if (!response.ok) {
    return { ok: false as const, message: hubSpotErrorMessage(payload) };
  }

  const properties =
    payload && typeof payload === "object" && "properties" in payload
      ? payload.properties
      : undefined;
  const current =
    properties && typeof properties === "object" && "hs_legal_basis" in properties
      ? properties.hs_legal_basis
      : undefined;

  return {
    ok: true as const,
    needsLegalBasis: typeof current !== "string" || current.trim() === "",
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
  const existing = await contactNeedsLegalBasis(token, email);
  if (!existing.ok) return existing;

  const properties = hubSpotContactProperties(
    { ...lead, email },
    score,
    existing.needsLegalBasis ? LEGAL_BASIS : undefined,
  );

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

  const payload = await readJson(response);
  if (!response.ok) {
    return { ok: false, message: hubSpotErrorMessage(payload) };
  }

  const results =
    payload && typeof payload === "object" && "results" in payload ? payload.results : undefined;
  const errors =
    payload && typeof payload === "object" && "errors" in payload ? payload.errors : undefined;
  const contactId =
    Array.isArray(results) && results[0] && typeof results[0] === "object" && "id" in results[0]
      ? results[0].id
      : undefined;

  if (typeof contactId !== "string" || !contactId || (Array.isArray(errors) && errors.length > 0)) {
    return { ok: false, message: hubSpotErrorMessage(payload) };
  }

  return { ok: true, contactId };
}

const blockedContactFields = new Set([
  "createdate",
  "closedate",
  "days_to_close",
  "first_conversion_date",
  "first_conversion_event_name",
  "first_deal_created_date",
  "followercount",
  "hs_legal_basis",
  "hubspot_owner_assigneddate",
  "hubspot_owner_id",
  "hubspot_team_id",
  "kloutscoregeneral",
  "lastmodifieddate",
  "ownername",
  "recent_conversion_date",
  "recent_conversion_event_name",
  "recent_deal_amount",
  "recent_deal_close_date",
  "total_revenue",
  "twitterprofilephoto",
]);

function isFormContactField(property: HubSpotPropertyPayload) {
  if (typeof property.name !== "string" || typeof property.label !== "string") return false;
  if (property.hidden === true || property.calculated === true) return false;
  if (property.modificationMetadata?.readOnlyValue === true) return false;
  if (blockedContactFields.has(property.name)) return false;
  if (property.name.startsWith("hs_") && !["hs_lead_status", "hs_persona", "hs_buying_role"].includes(property.name)) {
    return false;
  }
  if (
    property.name.startsWith("ip_") ||
    property.name.startsWith("engagements_") ||
    property.name.startsWith("notes_") ||
    property.name.startsWith("num_")
  ) {
    return false;
  }
  return true;
}

function toContactField(property: HubSpotPropertyPayload): HubSpotContactField | null {
  if (!isFormContactField(property) || typeof property.name !== "string" || typeof property.label !== "string") {
    return null;
  }

  const options = Array.isArray(property.options)
    ? property.options.flatMap((option) => {
        if (!option || typeof option !== "object") return [];
        const value = "value" in option ? option.value : undefined;
        const label = "label" in option ? option.label : undefined;
        const hidden = "hidden" in option ? option.hidden : undefined;
        if (typeof value !== "string" || hidden === true) return [];
        return [{ value, label: typeof label === "string" && label.trim() ? label : value }];
      })
    : [];

  return {
    name: property.name,
    label: property.label,
    type: typeof property.type === "string" ? property.type : "string",
    fieldType: typeof property.fieldType === "string" ? property.fieldType : "text",
    groupName: typeof property.groupName === "string" ? property.groupName : "contactinformation",
    options,
  };
}

export async function listHubSpotContactFields(): Promise<
  { ok: true; fields: HubSpotContactField[] } | { ok: false; message: string }
> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!token) {
    return {
      ok: false,
      message: "HubSpot is not connected yet. Contact fields cannot be loaded.",
    };
  }

  let response: Response;
  try {
    response = await fetch(CONTACT_PROPERTIES_URL, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return { ok: false, message: "Could not reach HubSpot. Try again." };
  }

  const payload = await readJson(response);
  if (!response.ok) {
    return { ok: false, message: hubSpotErrorMessage(payload) };
  }

  const results =
    payload && typeof payload === "object" && "results" in payload ? payload.results : undefined;
  if (!Array.isArray(results)) {
    return { ok: false, message: "HubSpot did not return contact fields." };
  }

  const fields = results
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const field = toContactField(item as HubSpotPropertyPayload);
      return field ? [field] : [];
    })
    .sort((left, right) => left.label.localeCompare(right.label));

  return { ok: true, fields };
}

export async function upsertHubSpotProperties(
  email: string,
  properties: Record<string, string>,
): Promise<HubSpotPushResult> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!token) {
    return {
      ok: false,
      message: "HubSpot is not connected yet. The request was not sent.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await contactNeedsLegalBasis(token, normalizedEmail);
  if (!existing.ok) return existing;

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
            id: normalizedEmail,
            idProperty: "email",
            properties: {
              ...properties,
              email: normalizedEmail,
              ...(existing.needsLegalBasis ? { hs_legal_basis: LEGAL_BASIS } : {}),
            },
          },
        ],
      }),
    });
  } catch {
    return { ok: false, message: "Could not reach HubSpot. Try again." };
  }

  const payload = await readJson(response);
  if (!response.ok) {
    return { ok: false, message: hubSpotErrorMessage(payload) };
  }

  const results =
    payload && typeof payload === "object" && "results" in payload ? payload.results : undefined;
  const errors =
    payload && typeof payload === "object" && "errors" in payload ? payload.errors : undefined;
  const contactId =
    Array.isArray(results) && results[0] && typeof results[0] === "object" && "id" in results[0]
      ? results[0].id
      : undefined;

  if (typeof contactId !== "string" || !contactId || (Array.isArray(errors) && errors.length > 0)) {
    return { ok: false, message: hubSpotErrorMessage(payload) };
  }

  return { ok: true, contactId };
}
