-- Bonuses (+) and deductions (-) linked strictly to a salary period.
-- attendance_id (optional) links auto absence/half-day day-rate deductions.
-- Requires public.workers and public.salary_periods.
-- attendance_id FK requires public.worker_attendance (added via ALTER below).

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

-- attendance_id FK needs worker_attendance; skip until that table exists
-- (apply_workers.sql / migrate_absence_attendance_deduction.sql add it in order).
do $$
begin
  if to_regclass('public.worker_attendance') is not null then
    alter table public.salary_adjustments
      add column if not exists attendance_id uuid
        references public.worker_attendance(id) on delete set null;
    execute $idx$
      create unique index if not exists salary_adjustments_attendance_id_uidx
        on public.salary_adjustments (attendance_id)
        where attendance_id is not null
    $idx$;
  end if;
end $$;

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
