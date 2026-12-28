-- The streak and playlist, kept under a code so they can be on more than one phone.
--
-- Only the server can reach any of this, with its own key. The app works the same
-- without it: Settings offers codes once this has been run.
--
-- Safe to run more than once. It changes nothing that was there before, and the last
-- statement only reports.

begin;

create table if not exists public.carried (
  id text primary key check (id ~ '^[0-9a-f]{64}$'), -- the code's fingerprint, never the code
  data jsonb check (octet_length(data::text) <= 100000), -- null once the code is turned off
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Wrong tries and new codes, by the hour. The address is scrambled, and gone in a day.
create table if not exists public.carry_tries (
  who text not null,
  hour timestamptz not null,
  wrong integer not null default 0,
  made integer not null default 0,
  primary key (who, hour)
);

alter table public.carried enable row level security;
alter table public.carry_tries enable row level security;
revoke all on public.carried, public.carry_tries from public, anon, authenticated;
grant select, insert, update, delete on public.carried, public.carry_tries to service_role;

create or replace function public.carry(p_do text, p_id text, p_who text, p_version integer, p_data jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  this_hour constant timestamptz := pg_catalog.date_trunc('hour', pg_catalog.now());
  tries public.carry_tries;
  saved public.carried;
begin
  if p_do = 'ready' then return '{"state": "ready"}'; end if;

  -- One at a time for each address, so many tries at once count as many.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_who, 0));
  delete from public.carry_tries where hour < this_hour - interval '1 day';
  select * into tries from public.carry_tries where who = p_who and hour = this_hour;
  if tries.wrong >= 20 then return '{"state": "wait"}'; end if;

  if p_do = 'new' then
    if tries.made >= 10 then return '{"state": "wait"}'; end if;
    insert into public.carry_tries (who, hour, made) values (p_who, this_hour, 1)
      on conflict (who, hour) do update set made = carry_tries.made + 1;
    insert into public.carried (id, data) values (p_id, p_data);
    return '{"state": "ok", "version": 1}';
  end if;

  select * into saved from public.carried where id = p_id for update;
  if not found then
    insert into public.carry_tries (who, hour, wrong) values (p_who, this_hour, 1)
      on conflict (who, hour) do update set wrong = carry_tries.wrong + 1;
    return '{"state": "unknown"}';
  end if;
  if saved.data is null then return '{"state": "ended"}'; end if;

  if p_do = 'open' then
    return pg_catalog.jsonb_build_object('state', 'ok', 'version', saved.version, 'data', saved.data);
  elsif p_do = 'save' then
    -- Another phone saved first: hand back its copy to be brought together.
    if saved.version is distinct from p_version then
      return pg_catalog.jsonb_build_object('state', 'changed', 'version', saved.version, 'data', saved.data);
    end if;
    update public.carried set data = p_data, version = saved.version + 1, updated_at = pg_catalog.now() where id = p_id;
    return pg_catalog.jsonb_build_object('state', 'ok', 'version', saved.version + 1);
  elsif p_do = 'end' then
    -- The copy goes; that the code was turned off stays, so the other phones hear of it.
    update public.carried set data = null, updated_at = pg_catalog.now() where id = p_id;
    return '{"state": "ended"}';
  end if;
  raise exception 'carry: %', p_do;
end $$;

revoke all on function public.carry(text, text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.carry(text, text, text, integer, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;

-- ── Check ─────────────────────────────────────────────────────────────────────
-- "Strangers" must say false, "Ora can" must say true.
select line from (
  select 1 as n, 'Ora can use codes: ' || (
    has_function_privilege('service_role', 'public.carry(text,text,text,integer,jsonb)', 'execute')
    and has_table_privilege('service_role', 'public.carried', 'insert'))::text as line
  union all
  select 2, 'Strangers can open codes: ' || (
    has_function_privilege('anon', 'public.carry(text,text,text,integer,jsonb)', 'execute')
    or has_function_privilege('authenticated', 'public.carry(text,text,text,integer,jsonb)', 'execute')
    or has_table_privilege('anon', 'public.carried', 'select, insert, update, delete')
    or has_table_privilege('authenticated', 'public.carried', 'select, insert, update, delete')
    or not (select relrowsecurity from pg_class where oid = 'public.carried'::regclass))::text
) report order by n;
