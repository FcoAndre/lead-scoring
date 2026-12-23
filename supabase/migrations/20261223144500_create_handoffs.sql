-- Review decisions for the MQL handoff desk. One open review per email.

create table public.handoffs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  email text not null,
  hubspot_contact_id text,
  lead_id uuid references public.leads (id) on delete set null,
  status text not null default 'pending',
  decision text not null,
  lifecycle_stage text not null,
  lead_status text not null,
  confidence numeric(4, 3) not null,
  reasons jsonb not null default '[]'::jsonb,
  risks jsonb not null default '[]'::jsonb,
  handoff_note text not null,
  first_question text not null,
  create_deal boolean not null default false,
  sla_hours integer not null,
  sla_due_at timestamptz,
  proposal_source text not null default 'rules',
  hubspot_deal_id text,
  hubspot_note_id text,
  reviewer_note text not null default '',
  approved_at timestamptz,
  constraint handoffs_email_present check (char_length(email) between 3 and 320),
  constraint handoffs_status_check check (status in ('pending', 'approved', 'returned')),
  constraint handoffs_decision_check check (decision in ('nurture', 'mql', 'sql', 'unqualified')),
  constraint handoffs_lifecycle_check check (
    lifecycle_stage in ('lead', 'marketingqualifiedlead', 'salesqualifiedlead')
  ),
  constraint handoffs_lead_status_check check (
    lead_status in ('NEW', 'OPEN', 'IN_PROGRESS', 'UNQUALIFIED')
  ),
  constraint handoffs_confidence_check check (confidence >= 0 and confidence <= 1),
  constraint handoffs_sla_hours_check check (sla_hours >= 0),
  constraint handoffs_source_check check (proposal_source in ('rules', 'model')),
  constraint handoffs_reasons_array check (jsonb_typeof(reasons) = 'array'),
  constraint handoffs_risks_array check (jsonb_typeof(risks) = 'array')
);

create unique index handoffs_one_open_email_idx
  on public.handoffs (lower(email))
  where status in ('pending', 'returned');

create index handoffs_status_approved_at_idx
  on public.handoffs (status, approved_at desc);

create index handoffs_lead_id_idx
  on public.handoffs (lead_id);

create trigger handoffs_set_updated_at
before update on public.handoffs
for each row
execute function public.set_updated_at();

grant select, insert, update on table public.handoffs to anon, authenticated;
grant select, insert, update, delete on table public.handoffs to service_role;

alter table public.handoffs enable row level security;

create policy "public can read handoffs"
  on public.handoffs
  for select
  to anon, authenticated
  using (true);

create policy "public can insert handoffs"
  on public.handoffs
  for insert
  to anon, authenticated
  with check (true);

create policy "public can update handoffs"
  on public.handoffs
  for update
  to anon, authenticated
  using (true)
  with check (true);
