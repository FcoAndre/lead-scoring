-- Forms created in the marketing hub, plus the answers people send through the public link.

create table public.forms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  slug text not null,
  title text not null,
  description text not null default '',
  fields jsonb not null default '[]'::jsonb,
  constraint forms_slug_key unique (slug),
  constraint forms_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint forms_title_length check (char_length(title) between 2 and 120),
  constraint forms_fields_array check (jsonb_typeof(fields) = 'array')
);

create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  form_id uuid not null references public.forms (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  constraint form_submissions_answers_object check (jsonb_typeof(answers) = 'object')
);

create index form_submissions_form_id_created_at_idx
  on public.form_submissions (form_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger forms_set_updated_at
before update on public.forms
for each row
execute function public.set_updated_at();

grant select, insert, update on table public.forms to anon, authenticated;
grant select, insert on table public.form_submissions to anon, authenticated;
grant select, insert, update, delete on table public.forms to service_role;
grant select, insert, update, delete on table public.form_submissions to service_role;

alter table public.forms enable row level security;
alter table public.form_submissions enable row level security;

create policy "public can read forms"
  on public.forms
  for select
  to anon, authenticated
  using (true);

create policy "public can insert forms"
  on public.forms
  for insert
  to anon, authenticated
  with check (true);

create policy "public can update forms"
  on public.forms
  for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "public can read form submissions"
  on public.form_submissions
  for select
  to anon, authenticated
  using (true);

create policy "public can insert form submissions"
  on public.form_submissions
  for insert
  to anon, authenticated
  with check (true);
