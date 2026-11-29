create table if not exists public.salary_periods (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  month integer not null check (month between 1 and 12),
  year integer not null check (year between 2000 and 2100),
  -- Snapshot of workers.monthly_salary at period creation (base_salary).
  monthly_salary_snapshot numeric(12,2) not null check (monthly_salary_snapshot > 0),
  total_bonuses numeric(12,2) not null default 0 check (total_bonuses >= 0),
  total_deductions numeric(12,2) not null default 0 check (total_deductions >= 0),
  net_salary numeric(12,2) not null default 0,
  total_advances numeric(12,2) not null default 0 check (total_advances >= 0),
  total_payments numeric(12,2) not null default 0 check (total_payments >= 0),
  remaining_amount numeric(12,2) not null default 0,
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint salary_periods_worker_month_year_uidx unique (worker_id, month, year)
);

-- Safe upgrades for existing deployments
alter table public.salary_periods
  add column if not exists total_bonuses numeric(12,2) not null default 0;
alter table public.salary_periods
  add column if not exists total_deductions numeric(12,2) not null default 0;
alter table public.salary_periods
  add column if not exists net_salary numeric(12,2) not null default 0;

update public.salary_periods
set net_salary = monthly_salary_snapshot + coalesce(total_bonuses, 0) - coalesce(total_deductions, 0)
where net_salary = 0
  and monthly_salary_snapshot + coalesce(total_bonuses, 0) - coalesce(total_deductions, 0) <> 0;

create index if not exists salary_periods_worker_id_idx on public.salary_periods (worker_id);
create index if not exists salary_periods_year_month_idx on public.salary_periods (year, month);

alter table public.salary_periods enable row level security;
revoke all on table public.salary_periods from anon, authenticated;
grant select, insert, update, delete on table public.salary_periods to service_role;
