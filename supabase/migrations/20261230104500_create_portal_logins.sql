-- Create confirmed portal logins without sending a signup email.

create or replace function private.insert_portal_login(
  login_email text,
  login_password text,
  login_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  normalized_email text := lower(trim(login_email));
begin
  if char_length(normalized_email) < 3 or position('@' in normalized_email) = 0 then
    raise exception 'Enter a work email.';
  end if;

  if char_length(login_password) < 8 then
    raise exception 'Use a password with at least 8 characters.';
  end if;

  if exists (
    select 1 from auth.users where lower(email) = normalized_email
  ) then
    raise exception 'That email already has a login.';
  end if;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    is_sso_user,
    is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000',
    new_id,
    'authenticated',
    'authenticated',
    normalized_email,
    extensions.crypt(login_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', coalesce(login_name, '')),
    now(),
    now(),
    '',
    '',
    '',
    '',
    false,
    false
  );

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    gen_random_uuid(),
    new_id,
    jsonb_build_object(
      'sub', new_id::text,
      'email', normalized_email,
      'email_verified', true
    ),
    'email',
    new_id::text,
    now(),
    now(),
    now()
  );

  return new_id;
end;
$$;

revoke all on function private.insert_portal_login(text, text, text) from public, anon, authenticated, service_role;

create or replace function public.create_first_admin(
  login_email text,
  login_password text,
  login_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles) then
    raise exception 'The first admin account is already in place.';
  end if;

  return private.insert_portal_login(login_email, login_password, login_name);
end;
$$;

create or replace function public.create_portal_login(
  login_email text,
  login_password text,
  login_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Only an admin can create a login.';
  end if;

  return private.insert_portal_login(login_email, login_password, login_name);
end;
$$;

revoke all on function public.create_first_admin(text, text, text) from public, anon, authenticated;
revoke all on function public.create_portal_login(text, text, text) from public, anon, authenticated;
grant execute on function public.create_first_admin(text, text, text) to anon, authenticated;
grant execute on function public.create_portal_login(text, text, text) to authenticated;
