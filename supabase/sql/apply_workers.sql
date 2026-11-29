-- Apply Workers schema for a workshop project.
-- Safe to re-run (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).
-- Client kitchen projects live in the app (localStorage ClientOrder); project_id is text.

create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null default '',
  worker_type text not null check (worker_type in ('salaried', 'task')),
  position text,
  specialty text,
  monthly_salary numeric(12,2) check (monthly_salary is null or monthly_salary > 0),
  is_active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workers_salaried_fields_chk check (
    (worker_type = 'salaried' and monthly_salary is not null)
    or (worker_type = 'task' and monthly_salary is null)
  )
);

create index if not exists workers_worker_type_idx on public.workers (worker_type);
create index if not exists workers_is_active_idx on public.workers (is_active);

create table if not exists public.salary_periods (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  month integer not null check (month between 1 and 12),
  year integer not null check (year between 2000 and 2100),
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

create table if not exists public.worker_payments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text not null default '',
  salary_period_id uuid references public.salary_periods(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.worker_payments
  add column if not exists updated_at timestamptz not null default now();

create index if not exists worker_payments_worker_id_idx on public.worker_payments (worker_id);
create index if not exists worker_payments_salary_period_id_idx on public.worker_payments (salary_period_id);
create index if not exists worker_payments_date_idx on public.worker_payments (date);

create table if not exists public.worker_project_assignments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  project_id text not null,
  project_label text not null default '',
  agreed_price numeric(12,2) not null check (agreed_price > 0),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed')),
  start_date date,
  end_date date,
  notes text not null default '',
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint worker_project_assignments_dates_chk check (
    end_date is null or start_date is null or end_date >= start_date
  )
);

create index if not exists worker_project_assignments_worker_id_idx
  on public.worker_project_assignments (worker_id);
create index if not exists worker_project_assignments_project_id_idx
  on public.worker_project_assignments (project_id);
create index if not exists worker_project_assignments_status_idx
  on public.worker_project_assignments (status);

create unique index if not exists worker_project_assignments_current_project_uidx
  on public.worker_project_assignments (project_id)
  where is_current = true;

-- Daily pointage (attendance), optional client/project link
create table if not exists public.worker_attendance (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  work_date date not null,
  status text not null check (status in ('present', 'absent', 'half_day', 'holiday')),
  project_id text,
  project_label text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint worker_attendance_worker_date_uidx unique (worker_id, work_date)
);

create index if not exists worker_attendance_worker_id_idx
  on public.worker_attendance (worker_id);
create index if not exists worker_attendance_work_date_idx
  on public.worker_attendance (work_date);
create index if not exists worker_attendance_project_id_idx
  on public.worker_attendance (project_id)
  where project_id is not null;
create index if not exists worker_attendance_status_idx
  on public.worker_attendance (status);

-- Auto absence deductions link back to the pointage row (added after attendance exists).
alter table public.salary_adjustments
  add column if not exists attendance_id uuid
    references public.worker_attendance(id) on delete set null;

create unique index if not exists salary_adjustments_attendance_id_uidx
  on public.salary_adjustments (attendance_id)
  where attendance_id is not null;

alter table public.workers enable row level security;
revoke all on table public.workers from anon, authenticated;
grant select, insert, update, delete on table public.workers to service_role;

alter table public.salary_periods enable row level security;
revoke all on table public.salary_periods from anon, authenticated;
grant select, insert, update, delete on table public.salary_periods to service_role;

alter table public.salary_adjustments enable row level security;
revoke all on table public.salary_adjustments from anon, authenticated;
grant select, insert, update, delete on table public.salary_adjustments to service_role;

alter table public.worker_advances enable row level security;
revoke all on table public.worker_advances from anon, authenticated;
grant select, insert, update, delete on table public.worker_advances to service_role;

alter table public.worker_payments enable row level security;
revoke all on table public.worker_payments from anon, authenticated;
grant select, insert, update, delete on table public.worker_payments to service_role;

alter table public.worker_project_assignments enable row level security;
revoke all on table public.worker_project_assignments from anon, authenticated;
grant select, insert, update, delete on table public.worker_project_assignments to service_role;

alter table public.worker_attendance enable row level security;
revoke all on table public.worker_attendance from anon, authenticated;
grant select, insert, update, delete on table public.worker_attendance to service_role;
