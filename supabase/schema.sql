-- SheetAnalyst AI database schema
-- Run this in the Supabase SQL Editor for a new free-tier project.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  company_name text,
  default_report_locale text not null default 'ja-JP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  source_type text not null default 'csv' check (source_type in ('csv', 'excel', 'google_sheets', 'manual')),
  last_analyzed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.analysis_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  dataset_name text,
  row_count integer not null default 0 check (row_count >= 0),
  column_count integer not null default 0 check (column_count >= 0),
  summary text not null,
  insights jsonb not null default '[]'::jsonb,
  metrics jsonb not null default '[]'::jsonb,
  anomalies jsonb not null default '[]'::jsonb,
  recommended_actions jsonb not null default '[]'::jsonb,
  posted_to_slack_at timestamptz,
  posted_to_teams_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.analysis_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  target_columns jsonb not null default '[]'::jsonb,
  prompt text not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.analysis_reports enable row level security;
alter table public.analysis_templates enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
on public.projects for select
using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
on public.projects for insert
with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
on public.projects for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
on public.projects for delete
using (auth.uid() = user_id);

drop policy if exists "reports_select_own" on public.analysis_reports;
create policy "reports_select_own"
on public.analysis_reports for select
using (auth.uid() = user_id);

drop policy if exists "reports_insert_own" on public.analysis_reports;
create policy "reports_insert_own"
on public.analysis_reports for insert
with check (auth.uid() = user_id);

drop policy if exists "reports_update_own" on public.analysis_reports;
create policy "reports_update_own"
on public.analysis_reports for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "reports_delete_own" on public.analysis_reports;
create policy "reports_delete_own"
on public.analysis_reports for delete
using (auth.uid() = user_id);

drop policy if exists "templates_select_public" on public.analysis_templates;
create policy "templates_select_public"
on public.analysis_templates for select
using (is_public = true);

create index if not exists projects_user_id_created_at_idx on public.projects(user_id, created_at desc);
create index if not exists reports_user_id_created_at_idx on public.analysis_reports(user_id, created_at desc);
create index if not exists reports_project_id_created_at_idx on public.analysis_reports(project_id, created_at desc);
