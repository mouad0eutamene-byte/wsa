create table if not exists public.worker_advances (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text not null default '',
  salary_period_id uuid references public.salary_periods(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.worker_advances
  add column if not exists updated_at timestamptz not null default now();

create index if not exists worker_advances_worker_id_idx on public.worker_advances (worker_id);
create index if not exists worker_advances_salary_period_id_idx on public.worker_advances (salary_period_id);
create index if not exists worker_advances_date_idx on public.worker_advances (date);

alter table public.worker_advances enable row level security;
revoke all on table public.worker_advances from anon, authenticated;
grant select, insert, update, delete on table public.worker_advances to service_role;
