-- Singleton platform branding + optional admin password hash.
-- When password_hash is null, AUTH_PASSWORD from env is used.

create table if not exists public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  company_name text not null default 'Aluminium Strong Algerie',
  acronym text not null default 'WSA',
  phone text not null default '',
  address text not null default '',
  tagline text not null default '',
  currency text not null default 'دج',
  logo_path text not null default '/wsa-logo.jpg',
  password_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;
revoke all on table public.platform_settings from anon, authenticated;
grant select, insert, update, delete on table public.platform_settings to service_role;

insert into public.platform_settings (
  company_name,
  acronym,
  phone,
  address,
  tagline,
  currency,
  logo_path
)
select
  'Aluminium Strong Algerie',
  'WSA',
  '0654054608',
  '',
  'ألمنيوم سترونج الجزائر — ورشة مطابخ ونجارة',
  'دج',
  '/wsa-logo.jpg'
where not exists (select 1 from public.platform_settings);
