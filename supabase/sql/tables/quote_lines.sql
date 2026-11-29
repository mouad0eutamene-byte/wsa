create table if not exists public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  position integer not null default 0,
  line_kind text not null check (line_kind in ('opening', 'kitchen_row', 'manual')),
  description text not null,
  quantity numeric(12,3) not null default 1 check (quantity >= 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) not null default 0 check (line_total >= 0),
  width_m numeric(12,3),
  height_m numeric(12,3),
  opening_model_id uuid references public.opening_models(id) on delete set null,
  kitchen_row_type text check (kitchen_row_type in ('bottom', 'upper', 'third_row')),
  length_m numeric(12,3),
  breakdown jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quote_lines_quote_id_idx on public.quote_lines (quote_id, position);

alter table public.quote_lines enable row level security;
revoke all on table public.quote_lines from anon, authenticated;
grant select, insert, update, delete on table public.quote_lines to service_role;
