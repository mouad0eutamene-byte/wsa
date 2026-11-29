create table if not exists public.kitchen_pricing (
  id uuid primary key default gen_random_uuid(),
  bottom_price_per_ml numeric(12,2) not null check (bottom_price_per_ml >= 0),
  upper_price_per_ml numeric(12,2) not null check (upper_price_per_ml >= 0),
  third_row_price_per_ml numeric(12,2) not null check (third_row_price_per_ml >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.kitchen_pricing enable row level security;
revoke all on table public.kitchen_pricing from anon, authenticated;
grant select, insert, update, delete on table public.kitchen_pricing to service_role;
