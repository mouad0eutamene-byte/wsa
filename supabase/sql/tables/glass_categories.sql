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

alter table public.glass_categories enable row level security;
revoke all on table public.glass_categories from anon, authenticated;
grant select, insert, update, delete on table public.glass_categories to service_role;
