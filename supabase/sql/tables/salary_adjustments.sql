-- Bonuses (+) and deductions (-) linked strictly to a salary period.
create table if not exists public.salary_adjustments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  salary_period_id uuid not null references public.salary_periods(id) on delete restrict,
  kind text not null check (kind in ('bonus', 'deduction')),
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists salary_adjustments_worker_id_idx
  on public.salary_adjustments (worker_id);
create index if not exists salary_adjustments_salary_period_id_idx
  on public.salary_adjustments (salary_period_id);
create index if not exists salary_adjustments_date_idx
  on public.salary_adjustments (date);
create index if not exists salary_adjustments_kind_idx
  on public.salary_adjustments (kind);

alter table public.salary_adjustments enable row level security;
revoke all on table public.salary_adjustments from anon, authenticated;
grant select, insert, update, delete on table public.salary_adjustments to service_role;
