-- Links a task worker to a client kitchen project (ClientOrder id stored as text).
-- Reassignment preserves history: set is_current=false on the old row, insert a new one.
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

-- One current assignment per kitchen project.
create unique index if not exists worker_project_assignments_current_project_uidx
  on public.worker_project_assignments (project_id)
  where is_current = true;

alter table public.worker_project_assignments enable row level security;
revoke all on table public.worker_project_assignments from anon, authenticated;
grant select, insert, update, delete on table public.worker_project_assignments to service_role;
