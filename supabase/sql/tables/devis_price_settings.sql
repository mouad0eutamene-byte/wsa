create table if not exists public.devis_price_settings (
  id uuid primary key default gen_random_uuid(),
  bar_price numeric(12,2) not null default 1350 check (bar_price >= 0),
  panel_price_per_m2 numeric(12,2) not null default 4600 check (panel_price_per_m2 >= 0),
  volet_price_per_m2 numeric(12,2) not null default 4500 check (volet_price_per_m2 >= 0),
  kitchen_bottom_price numeric(12,2) not null default 35000 check (kitchen_bottom_price >= 0),
  kitchen_top_price numeric(12,2) not null default 30000 check (kitchen_top_price >= 0),
  kitchen_doubleur_price numeric(12,2) not null default 15000 check (kitchen_doubleur_price >= 0),
  dimension_unit text not null default 'm' check (dimension_unit in ('m', 'cm')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.devis_price_settings enable row level security;
revoke all on table public.devis_price_settings from anon, authenticated;
grant select, insert, update, delete on table public.devis_price_settings to service_role;
