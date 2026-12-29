-- Forms stay private until the builder publishes them.
-- Existing forms are already public, so keep those live.

alter table public.forms
  add column if not exists published boolean not null default false;

update public.forms
set published = true
where published = false;

comment on column public.forms.published is 'True when the form is available at its public link.';
