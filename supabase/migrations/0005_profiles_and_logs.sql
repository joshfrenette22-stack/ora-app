-- Baseline from the public catalog on 2026-12-31. Existing tables, including
-- their grants and policies, are left alone. A fresh install needs auth.users.
begin;

do $baseline$
begin
  if to_regclass('public.profiles') is null then
    create table if not exists public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      display_name text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    alter table public.profiles enable row level security;
    create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
    create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);
    create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
    create policy "profiles select own" on public.profiles for select to authenticated using (id = auth.uid());
    create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
    create policy "profiles update own" on public.profiles for update to authenticated
      using (id = auth.uid()) with check (id = auth.uid());
    grant select, insert, update on public.profiles to authenticated;
    grant select, insert, update, delete on public.profiles to service_role;
  end if;

  if to_regclass('public.prayer_logs') is null then
    create table if not exists public.prayer_logs (
      id uuid primary key default gen_random_uuid(),
      user_id uuid references auth.users(id) on delete set null,
      prayer_type text not null,
      prayer_name text,
      segments_count integer not null default 1,
      duration_seconds integer,
      created_at timestamptz not null default now()
    );
    create index idx_prayer_logs_created on public.prayer_logs (created_at desc);
    create index idx_prayer_logs_user on public.prayer_logs (user_id, created_at desc);
    alter table public.prayer_logs enable row level security;
    -- The first permissive policy also allows arbitrary user_id values on live.
    -- Preserve it here as requested. Tightening it needs separate approval.
    create policy "Anyone can log a prayer" on public.prayer_logs for insert with check (true);
    create policy "Users can read own logs" on public.prayer_logs for select using (auth.uid() = user_id);
    create policy "prayer_logs insert own or anon" on public.prayer_logs for insert to anon, authenticated
      with check (user_id is null or user_id = auth.uid());
    grant insert on public.prayer_logs to anon, authenticated;
    grant select on public.prayer_logs to authenticated;
    grant select, insert, update, delete on public.prayer_logs to service_role;
  end if;
end
$baseline$;

notify pgrst, 'reload schema';
commit;
