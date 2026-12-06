-- =============================================================================
-- Noteify 2.0 — Initial PostgreSQL Schema, RLS Policies, FTS & Realtime
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  push_reminders_enabled boolean not null default true,
  email_reminders_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  color text not null default '#D97757',
  icon text not null default 'folder',
  sort_order int not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_categories_user on public.categories(user_id);

-- 3. Tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#6E8B74',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_tags_user on public.tags(user_id);

-- 4. Activities (Deadlines + Rich Notes)
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (char_length(title) between 1 and 140),
  rich_notes text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  deadline timestamptz not null,
  recurrence_rule jsonb,
  completed boolean not null default false,
  completed_at timestamptz,
  archived boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(rich_notes, '')), 'B')
  ) stored
);

create index if not exists idx_activities_user_deadline on public.activities(user_id, deadline);
create index if not exists idx_activities_search on public.activities using gin(search_tsv);

-- 5. Activity <-> Tag Join Table
create table if not exists public.activity_tags (
  activity_id uuid not null references public.activities(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (activity_id, tag_id)
);

-- 6. Subtasks
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  completed boolean not null default false,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_subtasks_activity on public.subtasks(activity_id);

-- 7. Reminders
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  label text not null,
  value int not null default 1,
  unit text not null default 'hours' check (unit in ('minutes', 'hours', 'days')),
  offset_minutes int not null default 60,
  channels text[] not null default array['local', 'push', 'web_push'],
  trigger_at timestamptz not null,
  sent_at timestamptz,
  enabled boolean not null default true
);

create index if not exists idx_reminders_due
  on public.reminders(trigger_at)
  where enabled = true and sent_at is null;

-- 8. Push Subscriptions (Expo/FCM Tokens & VAPID Web Push Endpoints)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('expo', 'fcm', 'apns', 'web_push')),
  token_or_endpoint text not null,
  web_push_keys jsonb,
  device_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token_or_endpoint)
);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.activities enable row level security;
alter table public.activity_tags enable row level security;
alter table public.subtasks enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "Users manage own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own tags"
  on public.tags for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own activities"
  on public.activities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own activity_tags"
  on public.activity_tags for all
  using (
    exists (
      select 1 from public.activities a
      where a.id = activity_tags.activity_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_tags.activity_id and a.user_id = auth.uid()
    )
  );

create policy "Users manage own subtasks"
  on public.subtasks for all
  using (
    exists (
      select 1 from public.activities a
      where a.id = subtasks.activity_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.activities a
      where a.id = subtasks.activity_id and a.user_id = auth.uid()
    )
  );

create policy "Users manage own reminders"
  on public.reminders for all
  using (
    exists (
      select 1 from public.activities a
      where a.id = reminders.activity_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.activities a
      where a.id = reminders.activity_id and a.user_id = auth.uid()
    )
  );

create policy "Users manage own push_subscriptions"
  on public.push_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Enable Supabase Realtime on synced tables
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.tags;
alter publication supabase_realtime add table public.activities;
