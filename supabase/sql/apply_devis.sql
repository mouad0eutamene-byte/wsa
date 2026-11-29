-- Apply Devis schema + seed for a fresh workshop project.
-- Safe to re-run. Catalog products live in app code; prices live in DB.

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique,
  linked_order_id text not null default '',
  client_name text not null,
  phone text not null default '',
  address text not null default '',
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'rejected')),
  notes text not null default '',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.opening_models (
  id uuid primary key default gen_random_uuid(),
  product_key text not null unique,
  category text not null default 'windows',
  name text not null,
  bars_along_width integer not null default 1 check (bars_along_width > 0),
  bars_along_height integer not null default 1 check (bars_along_height > 0),
  bar_price numeric(12,2) not null default 0 check (bar_price >= 0),
  infill_type text not null default 'glass' check (infill_type in ('glass', 'panel')),
  infill_price_per_m2 numeric(12,2) not null default 0 check (infill_price_per_m2 >= 0),
  accessories_default numeric(12,2) not null default 0 check (accessories_default >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  position integer not null default 0,
  line_kind text not null check (line_kind in ('opening', 'kitchen', 'volet', 'manual', 'kitchen_row')),
  description text not null,
  quantity numeric(12,3) not null default 1 check (quantity >= 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) not null default 0 check (line_total >= 0),
  width_m numeric(12,3),
  height_m numeric(12,3),
  opening_model_id uuid references public.opening_models(id) on delete set null,
  kitchen_row_type text,
  length_m numeric(12,3),
  breakdown jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quote_lines_quote_id_idx on public.quote_lines (quote_id, position);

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

create table if not exists public.glass_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name_ar text not null,
  price_per_m2 numeric(12,2) not null check (price_per_m2 >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists glass_categories_sort_idx on public.glass_categories (sort_order, name_ar);

alter table public.quotes enable row level security;
alter table public.opening_models enable row level security;
alter table public.quote_lines enable row level security;
alter table public.devis_price_settings enable row level security;
alter table public.glass_categories enable row level security;

revoke all on table public.quotes from anon, authenticated;
revoke all on table public.opening_models from anon, authenticated;
revoke all on table public.quote_lines from anon, authenticated;
revoke all on table public.devis_price_settings from anon, authenticated;
revoke all on table public.glass_categories from anon, authenticated;

grant select, insert, update, delete on table public.quotes to service_role;
grant select, insert, update, delete on table public.opening_models to service_role;
grant select, insert, update, delete on table public.quote_lines to service_role;
grant select, insert, update, delete on table public.devis_price_settings to service_role;
grant select, insert, update, delete on table public.glass_categories to service_role;

insert into public.devis_price_settings (
  bar_price,
  panel_price_per_m2,
  volet_price_per_m2,
  kitchen_bottom_price,
  kitchen_top_price,
  kitchen_doubleur_price
)
select 1350, 4600, 4500, 35000, 30000, 15000
where not exists (select 1 from public.devis_price_settings);

insert into public.glass_categories (key, name_ar, price_per_m2, sort_order)
values
  ('simple', 'زجاج عادي', 1500, 1),
  ('double', 'زجاج مزدوج', 2500, 2),
  ('frosted', 'زجاج صقيل', 2000, 3),
  ('tinted', 'زجاج ملون', 2200, 4)
on conflict (key) do update
set
  name_ar = excluded.name_ar,
  price_per_m2 = excluded.price_per_m2,
  sort_order = excluded.sort_order,
  updated_at = now();

notify pgrst, 'reload schema';
