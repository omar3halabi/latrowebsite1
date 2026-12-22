-- LATRO careers: run once in Supabase > SQL Editor.
-- Everything is private: only the website's server (secret key) can read or write.

create table if not exists public.job_applications (
  id          uuid primary key,
  created_at  timestamptz not null default now(),
  status      text not null default 'new'
              check (status in ('new','review','interview','accepted','rejected')),
  job_id      text not null,
  job_name    text not null,
  name        text not null,
  phone       text not null,
  email       text not null,
  city        text not null default '',
  salary      numeric not null,
  links       jsonb not null default '[]',
  files       jsonb not null default '[]',
  answers     jsonb not null default '[]',
  notes       text not null default '',
  ip_hash     text not null default ''
);
create index if not exists job_applications_created on public.job_applications (created_at desc);
create index if not exists job_applications_ip on public.job_applications (ip_hash, created_at);

-- RLS on with no policies = no public access at all.
alter table public.job_applications enable row level security;
revoke all on public.job_applications from anon, authenticated;
grant all on public.job_applications to service_role;

-- Private storage for CVs and portfolios (50 MB per file).
insert into storage.buckets (id, name, public, file_size_limit)
values ('job-applications', 'job-applications', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;
