"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  parseEmailProposal,
  reviseEmail,
  type EmailDraft,
  type EmailProposal,
  type ProposalSource,
} from "@/lib/email-agent";
import { proposeEmailForReview } from "@/lib/email-model";
import { assertModule } from "@/lib/access";
import { getLead } from "@/lib/leads";
import { createSessionSupabase } from "@/lib/supabase/server";

export type EmailRunStatus = "draft" | "approved";

export type EmailRun = {
  id: string;
  createdAt: string;
  updatedAt: string;
  leadId: string | null;
  source: "lead" | "brief";
  brief: string;
  status: EmailRunStatus;
  action: EmailProposal["action"];
  proposal: EmailProposal;
  proposalSource: ProposalSource;
  revisionNote: string;
  approvedAt: string | null;
};

export type EmailRunListItem = {
  id: string;
  createdAt: string;
  source: "lead" | "brief";
  brief: string;
  status: EmailRunStatus;
  actionLabel: string;
  audience: string;
};

type EmailRunRow = {
  id: string;
  created_at: string;
  updated_at: string;
  lead_id: string | null;
  source: "lead" | "brief";
  brief: string;
  status: EmailRunStatus;
  action: EmailProposal["action"];
  proposal: unknown;
  proposal_source: ProposalSource;
  revision_note: string;
  approved_at: string | null;
};

const runColumns =
  "id, created_at, updated_at, lead_id, source, brief, status, action, proposal, proposal_source, revision_note, approved_at";

function toRun(row: EmailRunRow): EmailRun | null {
  const proposal = parseEmailProposal(row.proposal);
  if (!proposal) return null;

  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    leadId: row.lead_id,
    source: row.source,
    brief: row.brief,
    status: row.status,
    action: row.action,
    proposal,
    proposalSource: row.proposal_source,
    revisionNote: row.revision_note,
    approvedAt: row.approved_at,
  };
}

function refreshEmail(id?: string) {
  revalidatePath("/email");
  if (id) revalidatePath(`/email/${id}`);
}

async function insertRun(input: {
  leadId: string | null;
  source: "lead" | "brief";
  brief: string;
  proposal: EmailProposal;
  proposalSource: ProposalSource;
}) {
  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("email_runs")
    .insert({
      lead_id: input.leadId,
      source: input.source,
      brief: input.brief,
      status: "draft",
      action: input.proposal.action,
      proposal: input.proposal,
      proposal_source: input.proposalSource,
    })
    .select(runColumns)
    .single();

  if (error || !data) {
    return { ok: false as const, message: "Could not save this email run. Try again." };
  }

  const run = toRun(data as EmailRunRow);
  if (!run) return { ok: false as const, message: "The saved proposal could not be read." };
  return { ok: true as const, run };
}

export async function startLeadRun(leadId: string): Promise<{ ok: false; message: string } | never> {
  const access = await assertModule("email");
  if (!access.ok) return access;

  const leadResult = await getLead(leadId);
  if (!leadResult.ok) return leadResult;

  const proposed = await proposeEmailForReview({
    source: "lead",
    brief: "",
    lead: leadResult.lead,
  });
  const saved = await insertRun({
    leadId,
    source: "lead",
    brief: "",
    proposal: proposed.proposal,
    proposalSource: proposed.source,
  });
  if (!saved.ok) return saved;

  refreshEmail(saved.run.id);
  redirect(`/email/${saved.run.id}`);
}

export async function startBriefRun(
  brief: string,
): Promise<{ ok: false; message: string } | never> {
  const access = await assertModule("email");
  if (!access.ok) return access;

  const text = brief.trim();
  if (text.length < 2) {
    return { ok: false, message: "Write the result you want this email to achieve." };
  }

  const proposed = await proposeEmailForReview({ source: "brief", brief: text });
  const saved = await insertRun({
    leadId: null,
    source: "brief",
    brief: text,
    proposal: proposed.proposal,
    proposalSource: proposed.source,
  });
  if (!saved.ok) return saved;

  refreshEmail(saved.run.id);
  redirect(`/email/${saved.run.id}`);
}

export async function listEmailRuns(): Promise<
  { ok: true; runs: EmailRunListItem[] } | { ok: false; message: string }
> {
  const access = await assertModule("email");
  if (!access.ok) return access;

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("email_runs")
    .select(runColumns)
    .order("created_at", { ascending: false })
    .limit(12);

  if (error || !data) {
    return { ok: false, message: "Could not load email runs." };
  }

  const runs = (data as EmailRunRow[]).flatMap((row) => {
    const run = toRun(row);
    if (!run) return [];
    return [
      {
        id: run.id,
        createdAt: run.createdAt,
        source: run.source,
        brief: run.brief,
        status: run.status,
        actionLabel: run.proposal.actionLabel,
        audience: run.proposal.audience,
      },
    ];
  });

  return { ok: true, runs };
}

export async function getEmailRun(
  id: string,
): Promise<{ ok: true; run: EmailRun } | { ok: false; message: string }> {
  const access = await assertModule("email");
  if (!access.ok) return access;

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase.from("email_runs").select(runColumns).eq("id", id).maybeSingle();

  if (error || !data) {
    return { ok: false, message: "Could not load this email run." };
  }

  const run = toRun(data as EmailRunRow);
  if (!run) return { ok: false, message: "The saved proposal could not be read." };
  return { ok: true, run };
}

async function updateRun(
  id: string,
  patch: Record<string, unknown>,
): Promise<{ ok: true; run: EmailRun } | { ok: false; message: string }> {
  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("email_runs")
    .update(patch)
    .eq("id", id)
    .select(runColumns)
    .single();

  if (error || !data) {
    return { ok: false, message: "Could not update this email run. Try again." };
  }

  const run = toRun(data as EmailRunRow);
  if (!run) return { ok: false, message: "The saved proposal could not be read." };
  refreshEmail(id);
  return { ok: true, run };
}

export async function answerEmailRun(id: string, answers: string) {
  const current = await getEmailRun(id);
  if (!current.ok) return current;
  if (current.run.status === "approved") {
    return { ok: false as const, message: "This draft is already approved." };
  }

  const text = answers.trim();
  if (text.length < 8) {
    return { ok: false as const, message: "Answer the questions in at least one sentence." };
  }

  const leadResult = current.run.leadId ? await getLead(current.run.leadId) : null;
  const brief = current.run.brief.trim().length < 24 ? text : [current.run.brief, text].filter(Boolean).join("\n");
  const proposed = await proposeEmailForReview({
    source: current.run.source,
    brief,
    lead: leadResult?.ok
      ? { ...leadResult.lead, need: `${leadResult.lead.need} ${text}`.trim() }
      : undefined,
  });

  return updateRun(id, {
    brief,
    action: proposed.proposal.action,
    proposal: proposed.proposal,
    proposal_source: proposed.source,
    revision_note: text,
  });
}

export async function reviseEmailRun(id: string, instruction: string, emails: EmailDraft[]) {
  const current = await getEmailRun(id);
  if (!current.ok) return current;
  if (current.run.status === "approved") {
    return { ok: false as const, message: "This draft is already approved." };
  }

  const text = instruction.trim();
  if (text.length < 3) {
    return { ok: false as const, message: "Say what should change in the draft." };
  }

  const revised = reviseEmail({ ...current.run.proposal, emails }, text);
  return updateRun(id, {
    action: revised.action,
    proposal: revised,
    revision_note: text,
  });
}

export async function saveEmailDraft(id: string, emails: EmailDraft[]) {
  const current = await getEmailRun(id);
  if (!current.ok) return current;
  if (current.run.status === "approved") {
    return { ok: false as const, message: "This draft is already approved." };
  }

  return updateRun(id, {
    proposal: { ...current.run.proposal, emails, cta: emails[0]?.cta ?? current.run.proposal.cta },
  });
}

export async function approveEmailRun(id: string, emails: EmailDraft[]) {
  const current = await getEmailRun(id);
  if (!current.ok) return current;
  if (current.run.proposal.action === "ask" || emails.length === 0) {
    return { ok: false as const, message: "Answer the questions before approving a draft." };
  }

  return updateRun(id, {
    status: "approved",
    approved_at: new Date().toISOString(),
    proposal: { ...current.run.proposal, emails, cta: emails[0]?.cta ?? current.run.proposal.cta },
  });
}
