-- Only the server may write saint pages.
--
-- The app saves them with the server's own key (SUPABASE_SERVICE_ROLE_KEY).
-- Reading saint pages stays open to everyone.
--
-- Safe to run before or after the matching app version goes live, and more than
-- once. The last statement changes nothing: it reports who can write what.

revoke execute on function public.upsert_saint_profile(
  text, text, text, text, text, text, text, text, text, jsonb
) from public, anon, authenticated;

grant execute on function public.upsert_saint_profile(
  text, text, text, text, text, text, text, text, text, jsonb
) to service_role;

-- Row security already blocks these; this takes the bare table rights away too.
revoke insert, update, delete, truncate on public.saint_profiles from anon, authenticated;

-- ── Check ─────────────────────────────────────────────────────────────────────
-- "saint pages: public can write" must say false.
select * from (
  select 1 as n, 'saint pages: public can write' as item,
         (has_function_privilege('anon', 'public.upsert_saint_profile(text,text,text,text,text,text,text,text,text,jsonb)', 'execute')
          or has_table_privilege('anon', 'public.saint_profiles', 'insert, update, delete'))::text as answer
  union all
  select 2, 'saint pages: server can write',
         has_function_privilege('service_role', 'public.upsert_saint_profile(text,text,text,text,text,text,text,text,text,jsonb)', 'execute')::text
  union all
  select 3, 'saint pages: saved / changed in the last 30 days / checked by a person',
         count(*) || ' / ' || count(*) filter (where updated_at > now() - interval '30 days') || ' / ' || count(*) filter (where verified)
  from public.saint_profiles
  union all
  select 4, 'audio store: rule "' || policyname || '" for ' || cmd, coalesce(qual, '') || ' ' || coalesce(with_check, '')
  from pg_policies where schemaname = 'storage' and tablename = 'objects'
  union all
  select 5, 'table ' || c.relname || ': row security on', c.relrowsecurity::text
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  union all
  select 6, 'table ' || tablename || ': rule "' || policyname || '" for ' || cmd || ' to ' || array_to_string(roles, ', '),
         coalesce(qual, '') || ' ' || coalesce(with_check, '')
  from pg_policies where schemaname = 'public'
  union all
  select 7, 'function the public can call: ' || p.proname, case when p.prosecdef then 'runs with owner rights' else 'runs as the visitor' end
  from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
  union all
  (select 8, 'new audio clips on ' || created_at::date, count(*)::text
   from storage.objects where bucket_id = 'tts-cache' and name like '%.mp3' and created_at > now() - interval '60 days'
   group by created_at::date)
) report
order by n, item;
