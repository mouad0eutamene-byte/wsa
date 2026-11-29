-- Link salary deductions to attendance for auto day-work discounts on absence.
-- Safe to re-run.
-- Prefer apply_workers.sql for full handoff installs (creates attendance + this FK).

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

alter table public.worker_attendance enable row level security;
revoke all on table public.worker_attendance from anon, authenticated;
grant select, insert, update, delete on table public.worker_attendance to service_role;

alter table public.salary_adjustments
  add column if not exists attendance_id uuid
    references public.worker_attendance(id) on delete set null;

create unique index if not exists salary_adjustments_attendance_id_uidx
  on public.salary_adjustments (attendance_id)
  where attendance_id is not null;
