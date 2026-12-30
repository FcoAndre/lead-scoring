"use server";

import { upsertHubSpotContact } from "@/lib/hubspot";
import {
  validateForm2Lead,
  validateLead,
  type Form2Draft,
  type Form2Errors,
  type LeadDraft,
  type LeadErrors,
} from "@/lib/lead";
import { leadSelect, toScoredLead, type LeadRow } from "@/lib/lead-row";
import { assertAnyModule } from "@/lib/access";
import { createPublicSupabase } from "@/lib/supabase";
import { createSessionSupabase } from "@/lib/supabase/server";
import { scoreLead, type ScoredLead } from "@/lib/score";

export type SubmitResult =
  | { ok: true; lead: ScoredLead }
  | { ok: false; errors?: LeadErrors | Form2Errors; message?: string };

async function saveLead(
  draft: LeadDraft,
  extra?: Record<string, unknown>,
): Promise<SubmitResult> {
  const result = validateLead(draft);
  if (!result.ok) return result;

  const score = scoreLead(result.lead);
  const supabase = createPublicSupabase();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const { error } = await supabase.from("leads").insert({
    id,
    created_at: createdAt,
    name: result.lead.name,
    email: result.lead.email,
    company: result.lead.company,
    role: result.lead.role,
    company_size: result.lead.companySize,
    budget: result.lead.budget,
    need: result.lead.need,
    score: score.score,
    band: score.band,
    explanation: score.explanation,
    factors: score.factors,
    ...extra,
  });

  if (error) {
    return { ok: false, message: "Could not save this lead. Try again." };
  }

  return {
    ok: true,
    lead: {
      ...draft,
      ...result.lead,
      id,
      createdAt,
      ...score,
    },
  };
}

export async function submitLead(draft: LeadDraft): Promise<SubmitResult> {
  return saveLead(draft);
}

export async function submitHubSpotLead(draft: Form2Draft): Promise<SubmitResult> {
  const result = validateForm2Lead(draft);
  if (!result.ok) return result;

  const score = scoreLead(result.lead);
  const pushed = await upsertHubSpotContact(result.lead, score);
  if (!pushed.ok) return pushed;

  const submittedAt = new Date().toISOString();
  const saved = await saveLead(result.lead, {
    country: result.lead.country,
    privacy_accepted: true,
    privacy_accepted_at: submittedAt,
    privacy_policy_version: result.lead.privacyPolicyVersion,
    privacy_policy_url: result.lead.privacyPolicyUrl,
    marketing_consent: result.lead.marketingConsent,
    marketing_consent_at: submittedAt,
    legal_basis: result.lead.legalBasis,
    source_page: result.lead.sourcePage,
    utm_source: result.lead.utmSource || null,
    utm_medium: result.lead.utmMedium || null,
    utm_campaign: result.lead.utmCampaign || null,
    form_language: result.lead.formLanguage,
    hubspot_contact_id: pushed.contactId,
  });
  if (!saved.ok) {
    return {
      ok: false,
      message: "The contact reached HubSpot, but the queue did not save this lead. Try again.",
    };
  }

  return saved;
}

export async function listLeads(): Promise<
  { ok: true; leads: ScoredLead[] } | { ok: false; message: string }
> {
  const access = await assertAnyModule(["queue", "email", "handoff", "sales"]);
  if (!access.ok) return access;

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(leadSelect)
    .order("score", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) {
    return { ok: false, message: "Could not load the queue." };
  }

  return { ok: true, leads: (data as LeadRow[]).map(toScoredLead) };
}

export async function getLead(
  id: string,
): Promise<{ ok: true; lead: ScoredLead } | { ok: false; message: string }> {
  const access = await assertAnyModule(["queue", "email", "handoff", "sales"]);
  if (!access.ok) return access;

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(leadSelect)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, message: "Could not load this lead." };
  }

  return { ok: true, lead: toScoredLead(data as LeadRow) };
}
