-- Portal login, per-user module access, and tighter table grants.

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to postgres, service_role, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  email text not null,
  name text not null default '',
  role text not null default 'member',
  modules text[] not null default '{}'::text[],
  active boolean not null default true,
  constraint profiles_email_present check (char_length(email) between 3 and 320),
  constraint profiles_name_length check (char_length(name) <= 120),
  constraint profiles_role_check check (role in ('admin', 'member')),
  constraint profiles_modules_check check (
    modules <@ array['queue', 'email', 'handoff', 'sales', 'formbuilder']::text[]
  )
);

create unique index profiles_email_lower_idx on public.profiles (lower(email));

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and active = true
  );
$$;

create or replace function private.has_module(module_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and active = true
      and (
        role = 'admin'
        or module_name = any (modules)
      )
  );
$$;

create or replace function private.can_read_leads()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select private.has_module('queue'))
    or (select private.has_module('email'))
    or (select private.has_module('handoff'))
    or (select private.has_module('sales'));
$$;

revoke all on function private.is_admin() from public, anon, authenticated, service_role;
revoke all on function private.has_module(text) from public, anon, authenticated, service_role;
revoke all on function private.can_read_leads() from public, anon, authenticated, service_role;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.has_module(text) to authenticated;
grant execute on function private.can_read_leads() to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_first boolean;
begin
  perform pg_advisory_xact_lock(88110021);

  select not exists (select 1 from public.profiles) into is_first;

  insert into public.profiles (id, email, name, role, modules, active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    case when is_first then 'admin' else 'member' end,
    case
      when is_first then array['queue', 'email', 'handoff', 'sales', 'formbuilder']::text[]
      else '{}'::text[]
    end,
    true
  );

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to postgres, supabase_auth_admin, service_role;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

create or replace function public.portal_has_users()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles);
$$;

create or replace function public.confirm_first_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_id uuid;
begin
  if (select count(*) from public.profiles) <> 1 then
    return false;
  end if;

  select id into admin_id
  from public.profiles
  where role = 'admin'
  limit 1;

  if admin_id is null then
    return false;
  end if;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = admin_id;

  return true;
end;
$$;

create or replace function public.confirm_portal_user(target uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    return false;
  end if;

  if not exists (select 1 from public.profiles where id = target) then
    return false;
  end if;

  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = target;

  return true;
end;
$$;

revoke all on function public.portal_has_users() from public, anon, authenticated;
revoke all on function public.confirm_first_admin() from public, anon, authenticated;
revoke all on function public.confirm_portal_user(uuid) from public, anon, authenticated;
grant execute on function public.portal_has_users() to anon, authenticated;
grant execute on function public.confirm_first_admin() to anon, authenticated;
grant execute on function public.confirm_portal_user(uuid) to authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

alter table public.profiles enable row level security;

create policy "users can read own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

create policy "admins can insert profiles"
  on public.profiles
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "admins can update profiles"
  on public.profiles
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "public can insert leads" on public.leads;
drop policy if exists "public can read leads" on public.leads;
drop policy if exists "public can read forms" on public.forms;
drop policy if exists "public can insert forms" on public.forms;
drop policy if exists "public can update forms" on public.forms;
drop policy if exists "public can read form submissions" on public.form_submissions;
drop policy if exists "public can insert form submissions" on public.form_submissions;
drop policy if exists "public can read handoffs" on public.handoffs;
drop policy if exists "public can insert handoffs" on public.handoffs;
drop policy if exists "public can update handoffs" on public.handoffs;
drop policy if exists "public can read email runs" on public.email_runs;
drop policy if exists "public can insert email runs" on public.email_runs;
drop policy if exists "public can update email runs" on public.email_runs;

revoke all on table public.leads from anon, authenticated;
revoke all on table public.forms from anon, authenticated;
revoke all on table public.form_submissions from anon, authenticated;
revoke all on table public.handoffs from anon, authenticated;
revoke all on table public.email_runs from anon, authenticated;

grant insert on table public.leads to anon, authenticated;
grant select on table public.leads to authenticated;

grant select on table public.forms to anon, authenticated;
grant insert, update on table public.forms to authenticated;

grant insert on table public.form_submissions to anon, authenticated;
grant select on table public.form_submissions to authenticated;

grant select, insert, update on table public.handoffs to authenticated;
grant select, insert, update on table public.email_runs to authenticated;

create policy "public can insert leads"
  on public.leads
  for insert
  to anon, authenticated
  with check (true);

create policy "portal can read leads"
  on public.leads
  for select
  to authenticated
  using ((select private.can_read_leads()));

create policy "public can read published forms"
  on public.forms
  for select
  to anon
  using (published = true);

create policy "portal can read forms"
  on public.forms
  for select
  to authenticated
  using (published = true or (select private.has_module('formbuilder')));

create policy "form builder can insert forms"
  on public.forms
  for insert
  to authenticated
  with check ((select private.has_module('formbuilder')));

create policy "form builder can update forms"
  on public.forms
  for update
  to authenticated
  using ((select private.has_module('formbuilder')))
  with check ((select private.has_module('formbuilder')));

create policy "public can insert form submissions"
  on public.form_submissions
  for insert
  to anon, authenticated
  with check (true);

create policy "form builder can read submissions"
  on public.form_submissions
  for select
  to authenticated
  using ((select private.has_module('formbuilder')));

create policy "handoff or sales can read handoffs"
  on public.handoffs
  for select
  to authenticated
  using (
    (select private.has_module('handoff'))
    or (select private.has_module('sales'))
  );

create policy "handoff can insert handoffs"
  on public.handoffs
  for insert
  to authenticated
  with check ((select private.has_module('handoff')));

create policy "handoff can update handoffs"
  on public.handoffs
  for update
  to authenticated
  using ((select private.has_module('handoff')))
  with check ((select private.has_module('handoff')));

create policy "email desk can read runs"
  on public.email_runs
  for select
  to authenticated
  using ((select private.has_module('email')));

create policy "email desk can insert runs"
  on public.email_runs
  for insert
  to authenticated
  with check ((select private.has_module('email')));

create policy "email desk can update runs"
  on public.email_runs
  for update
  to authenticated
  using ((select private.has_module('email')))
  with check ((select private.has_module('email')));
