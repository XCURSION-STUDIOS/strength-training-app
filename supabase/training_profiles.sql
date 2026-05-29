create table if not exists public.training_profiles (
  id text primary key,
  profile jsonb not null,
  plan jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.training_profiles enable row level security;

create policy "Local prototype can upsert profile"
on public.training_profiles
for all
to anon
using (id = 'local-device')
with check (id = 'local-device');
