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

alter table public.quotes enable row level security;
revoke all on table public.quotes from anon, authenticated;
grant select, insert, update, delete on table public.quotes to service_role;
