import {
  budgetLabel,
  buyingRoleLabel,
  channelLabel,
  companySizeLabel,
  countryLabel,
  industryLabel,
  timelineLabel,
  type Form2Input,
  type LeadInput,
} from "@/lib/lead";
import type { LeadScore } from "@/lib/score";

const CONTACTS_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts";
const UPSERT_URL = `${CONTACTS_URL}/batch/upsert`;
const CONTACT_SEARCH_URL = `${CONTACTS_URL}/search`;
const CONTACT_PROPERTIES_URL = "https://api.hubapi.com/crm/v3/properties/contacts";
const NOTES_URL = "https://api.hubapi.com/crm/objects/2026-09/notes";
const DEALS_URL = "https://api.hubapi.com/crm/objects/2026-09/deals";
const HANDOFF_CONTACT_PROPERTIES = [
  "email",
  "firstname",
  "lastname",
  "company",
  "jobtitle",
  "company_size",
  "message",
  "lifecyclestage",
  "hs_lead_status",
  "createdate",
].join(",");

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

function isForm2Lead(lead: LeadInput): lead is Form2Input {
  return "legalBasis" in lead && "phone" in lead;
}

function contactMessage(lead: LeadInput, score: LeadScore) {
  const lines = [
    lead.need,
    "",
    `Budget: ${budgetLabel(lead.budget)}`,
    `Company size: ${companySizeLabel(lead.companySize)}`,
    `Score: ${score.score} (${score.band})`,
    score.explanation,
  ];

  if (isForm2Lead(lead)) {
    lines.push(
      `Country: ${countryLabel(lead.country)}`,
      `Industry: ${industryLabel(lead.industry)}`,
      `Buying role: ${buyingRoleLabel(lead.buyingRole)}`,
      `Timeline: ${timelineLabel(lead.timeline)}`,
      `Preferred channel: ${channelLabel(lead.preferredChannel)}`,
      `Privacy accepted: yes (${lead.privacyPolicyVersion})`,
      `Marketing consent: ${lead.marketingConsent ? "yes" : "no"}`,
      lead.website ? `Website: ${lead.website}` : "",
      lead.utmSource ? `UTM source: ${lead.utmSource}` : "",
      lead.utmMedium ? `UTM medium: ${lead.utmMedium}` : "",
      lead.utmCampaign ? `UTM campaign: ${lead.utmCampaign}` : "",
    );
  }

  lines.push("Source: https://lab.fasdigitalmarketing.com/form2");
  return lines.filter(Boolean).join("\n");
}

export function hubSpotContactProperties(
  lead: LeadInput,
  score: LeadScore,
  legalBasis?: string,
) {
  const { firstname, lastname } = splitName(lead.name);
  const form2 = isForm2Lead(lead) ? lead : undefined;

  return {
    email: lead.email,
    firstname,
    lastname,
    company: lead.company,
    jobtitle: lead.role,
    company_size: companySizeLabel(lead.companySize),
    message: contactMessage(lead, score),
    ...(form2
      ? {
          phone: form2.phone,
          country: countryLabel(form2.country),
          industry: industryLabel(form2.industry),
          hs_buying_role: form2.buyingRole,
          ...(form2.website ? { website: form2.website } : {}),
        }
      : {}),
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
  lead: LeadInput | Form2Input,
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

  const legalBasis =
    "legalBasis" in lead && typeof lead.legalBasis === "string"
      ? lead.legalBasis
      : existing.needsLegalBasis
        ? LEGAL_BASIS
        : undefined;

  const properties = hubSpotContactProperties({ ...lead, email }, score, legalBasis);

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

export type HubSpotHandoffContact = {
  id: string;
  email: string;
  name: string;
  company: string;
  role: string;
  companySize: string;
  message: string;
  lifecycleStage: string;
  leadStatus: string;
  createdAt: string;
};

export type HubSpotHandoffWrite = {
  contactId: string;
  lifecycleStage: string;
  leadStatus: string;
  noteBody: string;
  createDeal: boolean;
  dealName: string;
  dealDescription: string;
};

export type HubSpotHandoffWriteResult =
  | { ok: true; contactId: string; noteId?: string; dealId?: string; warning?: string }
  | { ok: false; message: string };

function propertyString(properties: unknown, key: string) {
  if (!properties || typeof properties !== "object" || !(key in properties)) return "";
  const value = (properties as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function toHandoffContact(payload: unknown): HubSpotHandoffContact | null {
  if (!payload || typeof payload !== "object" || !("id" in payload)) return null;
  const id = payload.id;
  if (typeof id !== "string" || !id) return null;
  const properties = "properties" in payload ? payload.properties : undefined;
  const firstname = propertyString(properties, "firstname");
  const lastname = propertyString(properties, "lastname");
  const email = propertyString(properties, "email").trim().toLowerCase();
  if (!email) return null;

  return {
    id,
    email,
    name: [firstname, lastname].filter(Boolean).join(" ") || email,
    company: propertyString(properties, "company"),
    role: propertyString(properties, "jobtitle"),
    companySize: propertyString(properties, "company_size"),
    message: propertyString(properties, "message"),
    lifecycleStage: propertyString(properties, "lifecyclestage") || "lead",
    leadStatus: propertyString(properties, "hs_lead_status"),
    createdAt: propertyString(properties, "createdate"),
  };
}

function hubSpotToken() {
  return process.env.HUBSPOT_ACCESS_TOKEN ?? "";
}

export async function listHubSpotHandoffContacts(): Promise<
  { ok: true; contacts: HubSpotHandoffContact[] } | { ok: false; message: string }
> {
  const token = hubSpotToken();
  if (!token) {
    return { ok: false, message: "HubSpot is not connected yet. Contacts cannot be loaded." };
  }

  let response: Response;
  try {
    response = await fetch(CONTACT_SEARCH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        filterGroups: [
          {
            filters: [
              {
                propertyName: "lifecyclestage",
                operator: "IN",
                values: ["lead", "marketingqualifiedlead"],
              },
            ],
          },
        ],
        properties: HANDOFF_CONTACT_PROPERTIES.split(","),
        sorts: [{ propertyName: "createdate", direction: "DESCENDING" }],
        limit: 100,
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
  if (!Array.isArray(results)) {
    return { ok: false, message: "HubSpot did not return contacts." };
  }

  return {
    ok: true,
    contacts: results.flatMap((item) => {
      const contact = toHandoffContact(item);
      return contact ? [contact] : [];
    }),
  };
}

export async function getHubSpotHandoffContact(
  contactId: string,
): Promise<{ ok: true; contact: HubSpotHandoffContact } | { ok: false; message: string }> {
  const token = hubSpotToken();
  if (!token) {
    return { ok: false, message: "HubSpot is not connected yet. This contact cannot be loaded." };
  }

  const url = `${CONTACTS_URL}/${encodeURIComponent(contactId)}?properties=${HANDOFF_CONTACT_PROPERTIES}`;

  let response: Response;
  try {
    response = await fetch(url, {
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

  const contact = toHandoffContact(payload);
  if (!contact) return { ok: false, message: "HubSpot did not return this contact." };
  return { ok: true, contact };
}

async function hubSpotPost(token: string, url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = await readJson(response);
  return { response, payload };
}

export async function writeHubSpotHandoff(
  input: HubSpotHandoffWrite,
): Promise<HubSpotHandoffWriteResult> {
  const token = hubSpotToken();
  if (!token) {
    return { ok: false, message: "HubSpot is not connected yet. The handoff was not written." };
  }

  let updateResponse: Response;
  try {
    updateResponse = await fetch(`${CONTACTS_URL}/${encodeURIComponent(input.contactId)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        properties: {
          lifecyclestage: input.lifecycleStage,
          hs_lead_status: input.leadStatus,
        },
      }),
    });
  } catch {
    return { ok: false, message: "Could not reach HubSpot. Try again." };
  }

  const updatePayload = await readJson(updateResponse);
  if (!updateResponse.ok) {
    return { ok: false, message: hubSpotErrorMessage(updatePayload) };
  }

  let noteId: string | undefined;
  let dealId: string | undefined;
  const warnings: string[] = [];

  try {
    const note = await hubSpotPost(token, NOTES_URL, {
      properties: {
        hs_timestamp: new Date().toISOString(),
        hs_note_body: input.noteBody,
      },
      associations: [
        {
          to: { id: input.contactId },
          types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }],
        },
      ],
    });
    const createdNoteId =
      note.payload && typeof note.payload === "object" && "id" in note.payload
        ? note.payload.id
        : undefined;
    if (note.response.ok && typeof createdNoteId === "string") {
      noteId = createdNoteId;
    } else {
      warnings.push(hubSpotErrorMessage(note.payload));
    }
  } catch {
    warnings.push("The contact was updated, but the note did not reach HubSpot.");
  }

  if (input.createDeal) {
    try {
      const deal = await hubSpotPost(token, DEALS_URL, {
        properties: {
          dealname: input.dealName,
          pipeline: "default",
          dealstage: "appointmentscheduled",
          description: input.dealDescription,
        },
        associations: [
          {
            to: { id: input.contactId },
            types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 3 }],
          },
        ],
      });
      const createdDealId =
        deal.payload && typeof deal.payload === "object" && "id" in deal.payload
          ? deal.payload.id
          : undefined;
      if (deal.response.ok && typeof createdDealId === "string") {
        dealId = createdDealId;
      } else {
        warnings.push(
          "The contact was updated, but the deal was not created. Add crm.objects.deals.write to the HubSpot key.",
        );
      }
    } catch {
      warnings.push("The contact was updated, but the deal did not reach HubSpot.");
    }
  }

  return {
    ok: true,
    contactId: input.contactId,
    noteId,
    dealId,
    warning: warnings[0],
  };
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
