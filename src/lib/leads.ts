"use server";

import { upsertHubSpotContact } from "@/lib/hubspot";
import { validateLead, type Budget, type CompanySize, type LeadDraft, type LeadErrors } from "@/lib/lead";
import { createSupabase } from "@/lib/supabase";
import { scoreLead, type Band, type ScoreFactor, type ScoredLead } from "@/lib/score";

export type SubmitResult =
  | { ok: true; lead: ScoredLead }
  | { ok: false; errors?: LeadErrors; message?: string };

type LeadRow = {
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
};

function toLead(row: LeadRow): ScoredLead {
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
  };
}

async function saveLead(draft: LeadDraft): Promise<SubmitResult> {
  const result = validateLead(draft);
  if (!result.ok) return result;

  const score = scoreLead(result.lead);
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("leads")
    .insert({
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
    })
    .select(
      "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors",
    )
    .single();

  if (error || !data) {
    return { ok: false, message: "Could not save this lead. Try again." };
  }

  return { ok: true, lead: toLead(data as LeadRow) };
}

export async function submitLead(draft: LeadDraft): Promise<SubmitResult> {
  return saveLead(draft);
}

export async function submitHubSpotLead(draft: LeadDraft): Promise<SubmitResult> {
  const result = validateLead(draft);
  if (!result.ok) return result;

  const score = scoreLead(result.lead);
  const pushed = await upsertHubSpotContact(result.lead, score);
  if (!pushed.ok) return pushed;

  const saved = await saveLead(result.lead);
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
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors",
    )
    .order("score", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) {
    return { ok: false, message: "Could not load the queue." };
  }

  return { ok: true, leads: (data as LeadRow[]).map(toLead) };
}

export async function getLead(
  id: string,
): Promise<{ ok: true; lead: ScoredLead } | { ok: false; message: string }> {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, message: "Could not load this lead." };
  }

  return { ok: true, lead: toLead(data as LeadRow) };
}
