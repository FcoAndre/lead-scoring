"use server";

import { revalidatePath } from "next/cache";
import {
  applyGuardrails,
  parseBudgetFromMessage,
  parseHandoffDecision,
  parseScoreFromMessage,
  type Decision,
  type HandoffContext,
  type HandoffDecision,
  type LeadStatus,
  type LifecycleStage,
  type ProposalSource,
} from "@/lib/handoff";
import { proposeHandoffForReview } from "@/lib/handoff-model";
import {
  getHubSpotHandoffContact,
  listHubSpotHandoffContacts,
  upsertHubSpotContact,
  writeHubSpotHandoff,
  type HubSpotHandoffContact,
} from "@/lib/hubspot";
import type { Budget, CompanySize } from "@/lib/lead";
import { createSupabase } from "@/lib/supabase";
import { scoreLead, type Band, type ScoreFactor, type ScoredLead } from "@/lib/score";

export type HandoffStatus = "pending" | "approved" | "returned";

export type InboxItem = {
  key: string;
  email: string;
  name: string;
  company: string;
  role: string;
  score?: number;
  band?: Band;
  lifecycleStage: string;
  leadStatus: string;
  source: "hubspot" | "queue";
};

export type HandoffRecord = HandoffDecision & {
  id: string;
  createdAt: string;
  email: string;
  hubspotContactId: string;
  leadId: string;
  status: HandoffStatus;
  proposalSource: ProposalSource;
  slaDueAt: string;
  hubspotDealId: string;
  hubspotNoteId: string;
  approvedAt: string;
  reviewerNote: string;
};

export type ReviewPayload = {
  key: string;
  context: HandoffContext;
  contact?: HubSpotHandoffContact;
  lead?: ScoredLead;
  proposal: HandoffDecision;
  source: ProposalSource;
  existing?: HandoffRecord;
};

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

type HandoffRow = {
  id: string;
  created_at: string;
  email: string;
  hubspot_contact_id: string | null;
  lead_id: string | null;
  status: HandoffStatus;
  decision: Decision;
  lifecycle_stage: LifecycleStage;
  lead_status: LeadStatus;
  confidence: number | string;
  reasons: unknown;
  risks: unknown;
  handoff_note: string;
  first_question: string;
  create_deal: boolean;
  sla_hours: number;
  sla_due_at: string | null;
  proposal_source: ProposalSource;
  hubspot_deal_id: string | null;
  hubspot_note_id: string | null;
  reviewer_note: string;
  approved_at: string | null;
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

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => (typeof item === "string" ? [item] : []));
}

function toHandoff(row: HandoffRow): HandoffRecord {
  return {
    id: row.id,
    createdAt: row.created_at,
    email: row.email,
    hubspotContactId: row.hubspot_contact_id ?? "",
    leadId: row.lead_id ?? "",
    status: row.status,
    decision: row.decision,
    lifecycleStage: row.lifecycle_stage,
    leadStatus: row.lead_status,
    confidence: Number(row.confidence),
    reasons: asStringArray(row.reasons),
    risks: asStringArray(row.risks),
    handoffNote: row.handoff_note,
    firstQuestion: row.first_question,
    createDeal: row.create_deal,
    slaHours: row.sla_hours,
    proposalSource: row.proposal_source,
    slaDueAt: row.sla_due_at ?? "",
    hubspotDealId: row.hubspot_deal_id ?? "",
    hubspotNoteId: row.hubspot_note_id ?? "",
    approvedAt: row.approved_at ?? "",
    reviewerNote: row.reviewer_note,
  };
}

function contextFromLead(lead: ScoredLead, contact?: HubSpotHandoffContact): HandoffContext {
  return {
    name: lead.name,
    email: lead.email.toLowerCase(),
    company: lead.company,
    role: lead.role,
    need: lead.need,
    budget: lead.budget,
    companySize: lead.companySize,
    score: lead.score,
    band: lead.band,
    factors: lead.factors,
    lifecycleStage: contact?.lifecycleStage,
    leadStatus: contact?.leadStatus,
  };
}

function contextFromContact(contact: HubSpotHandoffContact, lead?: ScoredLead): HandoffContext {
  if (lead) return contextFromLead(lead, contact);
  const parsedScore = parseScoreFromMessage(contact.message);
  return {
    name: contact.name,
    email: contact.email,
    company: contact.company,
    role: contact.role,
    need: contact.message,
    budget: parseBudgetFromMessage(contact.message) ?? "",
    companySize: contact.companySize,
    score: parsedScore?.score,
    band: parsedScore?.band,
    lifecycleStage: contact.lifecycleStage,
    leadStatus: contact.leadStatus,
  };
}

async function latestLeadsByEmail() {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors",
    )
    .order("created_at", { ascending: false });

  if (error || !data) return { ok: false as const, message: "Could not load scored leads." };

  const latest = new Map<string, ScoredLead>();
  for (const row of data as LeadRow[]) {
    const email = row.email.trim().toLowerCase();
    if (!latest.has(email)) latest.set(email, toLead(row));
  }
  return { ok: true as const, leads: latest };
}

async function listOpenHandoffs() {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("handoffs")
    .select(
      "id, created_at, email, hubspot_contact_id, lead_id, status, decision, lifecycle_stage, lead_status, confidence, reasons, risks, handoff_note, first_question, create_deal, sla_hours, sla_due_at, proposal_source, hubspot_deal_id, hubspot_note_id, reviewer_note, approved_at",
    )
    .in("status", ["pending", "returned", "approved"])
    .order("created_at", { ascending: false });

  if (error || !data) return { ok: false as const, message: "Could not load handoff reviews." };
  return { ok: true as const, rows: (data as HandoffRow[]).map(toHandoff) };
}

function approvedEmails(rows: HandoffRecord[]) {
  return new Set(
    rows.filter((row) => row.status === "approved").map((row) => row.email.trim().toLowerCase()),
  );
}

export async function listHandoffInbox(): Promise<
  { ok: true; items: InboxItem[]; notice?: string } | { ok: false; message: string }
> {
  try {
    const [leadsResult, handoffsResult, contactsResult] = await Promise.all([
      latestLeadsByEmail(),
      listOpenHandoffs(),
      listHubSpotHandoffContacts(),
    ]);

    if (!leadsResult.ok) return leadsResult;
    if (!handoffsResult.ok) return handoffsResult;

    const closed = approvedEmails(handoffsResult.rows);
    const items: InboxItem[] = [];
    const seen = new Set<string>();

    if (contactsResult.ok) {
      for (const contact of contactsResult.contacts) {
        if (contact.leadStatus === "UNQUALIFIED") continue;
        if (closed.has(contact.email)) continue;
        const lead = leadsResult.leads.get(contact.email);
        items.push({
          key: contact.id,
          email: contact.email,
          name: lead?.name ?? contact.name,
          company: lead?.company || contact.company,
          role: lead?.role || contact.role,
          score: lead?.score,
          band: lead?.band,
          lifecycleStage: contact.lifecycleStage,
          leadStatus: contact.leadStatus,
          source: "hubspot",
        });
        seen.add(contact.email);
      }
    }

    for (const lead of leadsResult.leads.values()) {
      const email = lead.email.trim().toLowerCase();
      if (seen.has(email) || closed.has(email)) continue;
      items.push({
        key: `lead-${lead.id}`,
        email,
        name: lead.name,
        company: lead.company,
        role: lead.role,
        score: lead.score,
        band: lead.band,
        lifecycleStage: "lead",
        leadStatus: "",
        source: "queue",
      });
    }

    items.sort((left, right) => (right.score ?? -1) - (left.score ?? -1));

    return {
      ok: true,
      items,
      notice: contactsResult.ok
        ? undefined
        : "HubSpot contacts could not be loaded. The inbox is showing scored queue leads.",
    };
  } catch {
    return { ok: false, message: "Could not load the handoff inbox." };
  }
}

async function loadLeadById(id: string) {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, created_at, name, email, company, role, company_size, budget, need, score, band, explanation, factors",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return toLead(data as LeadRow);
}

export async function getHandoffReview(
  key: string,
): Promise<{ ok: true; review: ReviewPayload } | { ok: false; message: string }> {
  try {
    const leadsResult = await latestLeadsByEmail();
    if (!leadsResult.ok) return leadsResult;

    let contact: HubSpotHandoffContact | undefined;
    let lead: ScoredLead | undefined;

    if (key.startsWith("lead-")) {
      lead = (await loadLeadById(key.slice(5))) ?? undefined;
      if (!lead) return { ok: false, message: "This lead was not found." };
      const contacts = await listHubSpotHandoffContacts();
      if (contacts.ok) {
        contact = contacts.contacts.find((item) => item.email === lead?.email.toLowerCase());
      }
    } else {
      const loaded = await getHubSpotHandoffContact(key);
      if (!loaded.ok) return loaded;
      contact = loaded.contact;
      lead = leadsResult.leads.get(contact.email);
    }

    if (!contact && !lead) return { ok: false, message: "This review was not found." };
    const context = contact ? contextFromContact(contact, lead) : contextFromLead(lead!);
    const proposed = await proposeHandoffForReview(context);
    const handoffs = await listOpenHandoffs();
    const existing = handoffs.ok
      ? handoffs.rows.find(
          (row) => row.email === context.email && (row.status === "pending" || row.status === "returned"),
        )
      : undefined;

    return {
      ok: true,
      review: {
        key: contact?.id ?? key,
        context,
        contact,
        lead,
        proposal: existing
          ? {
              decision: existing.decision,
              lifecycleStage: existing.lifecycleStage,
              leadStatus: existing.leadStatus,
              confidence: existing.confidence,
              reasons: existing.reasons,
              risks: existing.risks,
              handoffNote: existing.handoffNote,
              firstQuestion: existing.firstQuestion,
              createDeal: existing.createDeal,
              slaHours: existing.slaHours,
            }
          : proposed.proposal,
        source: existing?.proposalSource ?? proposed.source,
        existing,
      },
    };
  } catch {
    return { ok: false, message: "Could not load this review." };
  }
}

function noteBody(context: HandoffContext, decision: HandoffDecision, reviewerNote: string) {
  return [
    `Handoff decision: ${decision.decision.toUpperCase()}`,
    `Lifecycle: ${decision.lifecycleStage}`,
    `Lead status: ${decision.leadStatus}`,
    `Confidence: ${Math.round(decision.confidence * 100)}%`,
    "",
    decision.handoffNote,
    "",
    `First question: ${decision.firstQuestion}`,
    decision.reasons.length ? `Reasons: ${decision.reasons.join(" ")}` : "",
    reviewerNote ? `Reviewer note: ${reviewerNote}` : "",
    typeof context.score === "number" ? `Score: ${context.score}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function approveHandoff(input: {
  key: string;
  decision: unknown;
  reviewerNote?: string;
}): Promise<{ ok: true; warning?: string } | { ok: false; message: string }> {
  const loaded = await getHandoffReview(input.key);
  if (!loaded.ok) return loaded;

  const parsed = parseHandoffDecision(input.decision) ?? loaded.review.proposal;
  const decision = applyGuardrails(loaded.review.context, parsed);
  const reviewerNote = input.reviewerNote?.trim() ?? "";
  let contactId = loaded.review.contact?.id ?? "";

  if (!process.env.HUBSPOT_ACCESS_TOKEN) {
    return { ok: false, message: "HubSpot is not connected yet. The handoff was not written." };
  }

  if (!contactId && loaded.review.lead) {
    const pushed = await upsertHubSpotContact(loaded.review.lead, scoreLead(loaded.review.lead));
    if (!pushed.ok) return pushed;
    contactId = pushed.contactId;
  }

  if (!contactId) {
    return { ok: false, message: "This review has no HubSpot contact to update." };
  }

  const written = await writeHubSpotHandoff({
    contactId,
    lifecycleStage: decision.lifecycleStage,
    leadStatus: decision.leadStatus,
    noteBody: noteBody(loaded.review.context, decision, reviewerNote),
    createDeal: decision.createDeal,
    dealName: `${loaded.review.context.company || loaded.review.context.name} — conversation`,
    dealDescription: decision.handoffNote,
  });
  if (!written.ok) return written;

  const slaDueAt =
    decision.slaHours > 0 ? new Date(Date.now() + decision.slaHours * 60 * 60 * 1000).toISOString() : null;

  try {
    const supabase = createSupabase();
    const row = {
      email: loaded.review.context.email,
      hubspot_contact_id: contactId,
      lead_id: loaded.review.lead?.id ?? null,
      status: "approved",
      decision: decision.decision,
      lifecycle_stage: decision.lifecycleStage,
      lead_status: decision.leadStatus,
      confidence: decision.confidence,
      reasons: decision.reasons,
      risks: decision.risks,
      handoff_note: decision.handoffNote,
      first_question: decision.firstQuestion,
      create_deal: decision.createDeal,
      sla_hours: decision.slaHours,
      sla_due_at: slaDueAt,
      proposal_source: loaded.review.source,
      hubspot_deal_id: written.dealId ?? null,
      hubspot_note_id: written.noteId ?? null,
      reviewer_note: reviewerNote,
      approved_at: new Date().toISOString(),
    };

    if (loaded.review.existing) {
      const { error } = await supabase.from("handoffs").update(row).eq("id", loaded.review.existing.id);
      if (error) return { ok: false, message: "HubSpot was updated, but the review was not saved." };
    } else {
      const { error } = await supabase.from("handoffs").insert(row);
      if (error) return { ok: false, message: "HubSpot was updated, but the review was not saved." };
    }
  } catch {
    return { ok: false, message: "HubSpot was updated, but the review was not saved." };
  }

  revalidatePath("/handoff");
  revalidatePath("/sales");
  revalidatePath(`/handoff/${input.key}`);
  return { ok: true, warning: written.warning };
}

export async function returnHandoff(
  key: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const loaded = await getHandoffReview(key);
  if (!loaded.ok) return loaded;

  try {
    const supabase = createSupabase();
    const row = {
      email: loaded.review.context.email,
      hubspot_contact_id: loaded.review.contact?.id ?? null,
      lead_id: loaded.review.lead?.id ?? null,
      status: "returned",
      decision: loaded.review.proposal.decision,
      lifecycle_stage: loaded.review.proposal.lifecycleStage,
      lead_status: loaded.review.proposal.leadStatus,
      confidence: loaded.review.proposal.confidence,
      reasons: loaded.review.proposal.reasons,
      risks: loaded.review.proposal.risks,
      handoff_note: loaded.review.proposal.handoffNote,
      first_question: loaded.review.proposal.firstQuestion,
      create_deal: loaded.review.proposal.createDeal,
      sla_hours: loaded.review.proposal.slaHours,
      proposal_source: loaded.review.source,
    };

    if (loaded.review.existing) {
      const { error } = await supabase.from("handoffs").update(row).eq("id", loaded.review.existing.id);
      if (error) return { ok: false, message: "Could not send this review back." };
    } else {
      const { error } = await supabase.from("handoffs").insert(row);
      if (error) return { ok: false, message: "Could not send this review back." };
    }
  } catch {
    return { ok: false, message: "Could not send this review back." };
  }

  revalidatePath("/handoff");
  return { ok: true };
}

export type SalesItem = HandoffRecord & {
  name: string;
  company: string;
  role: string;
  score?: number;
  band?: Band;
  need: string;
};

export async function listSalesHandoffs(): Promise<
  { ok: true; items: SalesItem[] } | { ok: false; message: string }
> {
  try {
    const supabase = createSupabase();
    const { data, error } = await supabase
      .from("handoffs")
      .select(
        "id, created_at, email, hubspot_contact_id, lead_id, status, decision, lifecycle_stage, lead_status, confidence, reasons, risks, handoff_note, first_question, create_deal, sla_hours, sla_due_at, proposal_source, hubspot_deal_id, hubspot_note_id, reviewer_note, approved_at",
      )
      .eq("status", "approved")
      .eq("decision", "sql")
      .order("approved_at", { ascending: false });

    if (error || !data) return { ok: false, message: "Could not load the sales queue." };

    const leadsResult = await latestLeadsByEmail();
    const leads = leadsResult.ok ? leadsResult.leads : new Map<string, ScoredLead>();

    return {
      ok: true,
      items: (data as HandoffRow[]).map((row) => {
        const handoff = toHandoff(row);
        const lead = leads.get(handoff.email);
        return {
          ...handoff,
          name: lead?.name ?? handoff.email,
          company: lead?.company ?? "",
          role: lead?.role ?? "",
          score: lead?.score,
          band: lead?.band,
          need: lead?.need ?? handoff.handoffNote,
        };
      }),
    };
  } catch {
    return { ok: false, message: "Could not load the sales queue." };
  }
}
