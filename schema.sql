-- ──────────────────────────────────────────────────────────────
-- Habit Journal — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query
-- ──────────────────────────────────────────────────────────────

-- ── habits ───────────────────────────────────────────────────
create table if not exists habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  icon        text,
  sort_order  integer not null default 0,
  active_from date not null,
  active_to   date,
  created_at  timestamptz default now()
);

alter table habits enable row level security;

create policy "habits: own rows only"
  on habits for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── daily_entries ────────────────────────────────────────────
create table if not exists daily_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  entry_date      date not null,
  moment          text,
  task_1          text,
  task_2          text,
  task_3          text,
  task_1_done     boolean default false,
  task_2_done     boolean default false,
  task_3_done     boolean default false,
  weight_kg       numeric(5,2),
  sleep_score     integer check (sleep_score between 0 and 100),
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  unique(user_id, entry_date)
);

alter table daily_entries enable row level security;

create policy "daily_entries: own rows only"
  on daily_entries for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Auto-update updated_at on daily_entries
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger daily_entries_updated_at
  before update on daily_entries
  for each row execute procedure set_updated_at();

-- ── habit_completions ────────────────────────────────────────
create table if not exists habit_completions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  habit_id    uuid not null references habits(id) on delete cascade,
  entry_date  date not null,
  done        boolean not null default true,
  unique(user_id, habit_id, entry_date)
);

alter table habit_completions enable row level security;

create policy "habit_completions: own rows only"
  on habit_completions for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── monthly_goals ────────────────────────────────────────────
create table if not exists monthly_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  year_month  char(7) not null,   -- 'YYYY-MM'
  goal_1      text,
  goal_2      text,
  goal_3      text,
  goal_4      text,
  goal_5      text,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now(),
  unique(user_id, year_month)
);

alter table monthly_goals enable row level security;

create policy "monthly_goals: own rows only"
  on monthly_goals for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create trigger monthly_goals_updated_at
  before update on monthly_goals
  for each row execute procedure set_updated_at();

-- ── Indexes for common query patterns ────────────────────────
create index if not exists idx_daily_entries_user_date
  on daily_entries(user_id, entry_date);

create index if not exists idx_habit_completions_user_date
  on habit_completions(user_id, entry_date);

create index if not exists idx_habit_completions_user_habit
  on habit_completions(user_id, habit_id);

create index if not exists idx_habits_user_active
  on habits(user_id, active_from, active_to);
