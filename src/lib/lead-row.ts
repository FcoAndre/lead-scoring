import type { Budget, CompanySize } from "@/lib/lead";
import type { Band, ScoreFactor, ScoredLead } from "@/lib/score";

export const leadSelect =
  "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors, phone, country, website, industry, buying_role, timeline, preferred_channel, privacy_accepted, privacy_accepted_at, privacy_policy_version, privacy_policy_url, marketing_consent, marketing_consent_at, legal_basis, source_page, utm_source, utm_medium, utm_campaign, form_language, hubspot_contact_id";

export type LeadRow = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  company: string;
  role: string;
  company_size: CompanySize;
  budget: Budget;
  need: string;
  score: number;
  band: Band;
  explanation: string;
  factors: ScoreFactor[];
  phone: string | null;
  country: string | null;
  website: string | null;
  industry: string | null;
  buying_role: string | null;
  timeline: string | null;
  preferred_channel: string | null;
  privacy_accepted: boolean | null;
  privacy_accepted_at: string | null;
  privacy_policy_version: string | null;
  privacy_policy_url: string | null;
  marketing_consent: boolean | null;
  marketing_consent_at: string | null;
  legal_basis: string | null;
  source_page: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  form_language: string | null;
  hubspot_contact_id: string | null;
};

function optional(value: string | null | undefined) {
  return value?.trim() ? value : undefined;
}

export function toScoredLead(row: LeadRow): ScoredLead {
  return {
    id: row.id,
    createdAt: row.created_at,
    name: row.name,
    email: row.email,
    company: row.company,
    role: row.role,
    companySize: row.company_size,
    budget: row.budget,
    need: row.need,
    score: row.score,
    band: row.band,
    explanation: row.explanation,
    factors: row.factors,
    phone: optional(row.phone),
    country: optional(row.country),
    website: optional(row.website),
    industry: optional(row.industry),
    buyingRole: optional(row.buying_role),
    timeline: optional(row.timeline),
    preferredChannel: optional(row.preferred_channel),
    privacyAccepted: row.privacy_accepted ?? undefined,
    privacyAcceptedAt: optional(row.privacy_accepted_at),
    privacyPolicyVersion: optional(row.privacy_policy_version),
    privacyPolicyUrl: optional(row.privacy_policy_url),
    marketingConsent: row.marketing_consent ?? undefined,
    marketingConsentAt: optional(row.marketing_consent_at),
    legalBasis: optional(row.legal_basis),
    sourcePage: optional(row.source_page),
    utmSource: optional(row.utm_source),
    utmMedium: optional(row.utm_medium),
    utmCampaign: optional(row.utm_campaign),
    formLanguage: optional(row.form_language),
    hubspotContactId: optional(row.hubspot_contact_id),
  };
}
