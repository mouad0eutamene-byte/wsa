-- Simplify devis: price settings + glass categories + quote_lines kinds.
-- Safe to re-run.

create table if not exists public.devis_price_settings (
  id uuid primary key default gen_random_uuid(),
  bar_price numeric(12,2) not null default 1350 check (bar_price >= 0),
  panel_price_per_m2 numeric(12,2) not null default 4600 check (panel_price_per_m2 >= 0),
  volet_price_per_m2 numeric(12,2) not null default 4500 check (volet_price_per_m2 >= 0),
  kitchen_bottom_price numeric(12,2) not null default 35000 check (kitchen_bottom_price >= 0),
  kitchen_top_price numeric(12,2) not null default 30000 check (kitchen_top_price >= 0),
  kitchen_doubleur_price numeric(12,2) not null default 15000 check (kitchen_doubleur_price >= 0),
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

alter table public.devis_price_settings enable row level security;
alter table public.glass_categories enable row level security;
revoke all on table public.devis_price_settings from anon, authenticated;
revoke all on table public.glass_categories from anon, authenticated;
grant select, insert, update, delete on table public.devis_price_settings to service_role;
grant select, insert, update, delete on table public.glass_categories to service_role;

-- Expand quote_lines.line_kind to support kitchen + volet
alter table public.quote_lines drop constraint if exists quote_lines_line_kind_check;
alter table public.quote_lines
  add constraint quote_lines_line_kind_check
  check (line_kind in ('opening', 'kitchen', 'volet', 'manual', 'kitchen_row'));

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

-- Prefer kitchen_pricing defaults if present
update public.devis_price_settings s
set
  kitchen_bottom_price = coalesce(k.bottom_price_per_ml, s.kitchen_bottom_price),
  kitchen_top_price = coalesce(k.upper_price_per_ml, s.kitchen_top_price),
  kitchen_doubleur_price = coalesce(k.third_row_price_per_ml, s.kitchen_doubleur_price),
  updated_at = now()
from (
  select bottom_price_per_ml, upper_price_per_ml, third_row_price_per_ml
  from public.kitchen_pricing
  limit 1
) k
where exists (select 1 from public.kitchen_pricing);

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
