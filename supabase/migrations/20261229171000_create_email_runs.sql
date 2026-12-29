-- Agentic email runs. The hub stores the proposal; a person approves the draft.

create table public.email_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  lead_id uuid references public.leads (id) on delete set null,
  source text not null,
  brief text not null default '',
  status text not null default 'draft',
  action text not null,
  proposal jsonb not null default '{}'::jsonb,
  proposal_source text not null default 'rules',
  revision_note text not null default '',
  approved_at timestamptz,
  constraint email_runs_source_check check (source in ('lead', 'brief')),
  constraint email_runs_status_check check (status in ('draft', 'approved')),
  constraint email_runs_action_check check (action in ('reply_now', 'nurture', 'reactivate', 'ask')),
  constraint email_runs_proposal_source_check check (proposal_source in ('rules', 'model')),
  constraint email_runs_proposal_object check (jsonb_typeof(proposal) = 'object'),
  constraint email_runs_brief_length check (char_length(brief) <= 4000)
);

create index email_runs_created_at_idx
  on public.email_runs (created_at desc);

create index email_runs_lead_id_idx
  on public.email_runs (lead_id);

create trigger email_runs_set_updated_at
before update on public.email_runs
for each row
execute function public.set_updated_at();

grant select, insert, update on table public.email_runs to anon, authenticated;
grant select, insert, update, delete on table public.email_runs to service_role;

alter table public.email_runs enable row level security;

create policy "public can read email runs"
  on public.email_runs
  for select
  to anon, authenticated
  using (true);

create policy "public can insert email runs"
  on public.email_runs
  for insert
  to anon, authenticated
  with check (true);

create policy "public can update email runs"
  on public.email_runs
  for update
  to anon, authenticated
  using (true)
  with check (true);
