create table if not exists public.opening_models (
  id uuid primary key default gen_random_uuid(),
  product_key text not null unique,
  category text not null check (category in ('windows', 'doors', 'facades', 'addons')),
  name text not null,
  bars_along_width integer not null check (bars_along_width > 0),
  bars_along_height integer not null check (bars_along_height > 0),
  bar_price numeric(12,2) not null check (bar_price >= 0),
  infill_type text not null check (infill_type in ('glass', 'panel')),
  infill_price_per_m2 numeric(12,2) not null check (infill_price_per_m2 >= 0),
  accessories_default numeric(12,2) not null default 0 check (accessories_default >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opening_models_category_idx on public.opening_models (category);

alter table public.opening_models enable row level security;
revoke all on table public.opening_models from anon, authenticated;
grant select, insert, update, delete on table public.opening_models to service_role;
