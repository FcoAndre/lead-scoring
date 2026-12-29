alter table public.leads
  add column if not exists phone text,
  add column if not exists country text,
  add column if not exists website text,
  add column if not exists industry text,
  add column if not exists buying_role text,
  add column if not exists timeline text,
  add column if not exists preferred_channel text,
  add column if not exists privacy_accepted boolean,
  add column if not exists privacy_accepted_at timestamptz,
  add column if not exists privacy_policy_version text,
  add column if not exists privacy_policy_url text,
  add column if not exists marketing_consent boolean,
  add column if not exists marketing_consent_at timestamptz,
  add column if not exists legal_basis text,
  add column if not exists source_page text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists form_language text,
  add column if not exists hubspot_contact_id text;

alter table public.leads
  drop constraint if exists leads_buying_role_check,
  drop constraint if exists leads_timeline_check,
  drop constraint if exists leads_preferred_channel_check,
  drop constraint if exists leads_legal_basis_check;

alter table public.leads
  add constraint leads_buying_role_check
    check (
      buying_role is null
      or buying_role in (
        'DECISION_MAKER',
        'BUDGET_HOLDER',
        'CHAMPION',
        'INFLUENCER',
        'END_USER',
        'OTHER'
      )
    ),
  add constraint leads_timeline_check
    check (
      timeline is null
      or timeline in ('now', 'this-quarter', 'later')
    ),
  add constraint leads_preferred_channel_check
    check (
      preferred_channel is null
      or preferred_channel in ('email', 'phone', 'meeting')
    ),
  add constraint leads_legal_basis_check
    check (
      legal_basis is null
      or legal_basis in (
        'Legitimate interest – prospect/lead',
        'Freely given consent from contact'
      )
    );
