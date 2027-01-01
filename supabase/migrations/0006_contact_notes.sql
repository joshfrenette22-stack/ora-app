begin;

create table public.contact_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  note text not null check (char_length(note) between 1 and 4000 and note ~ '[^[:space:]]')
);

-- Rate limits are kept separately so a saved note has no network identifier.
create table public.contact_daily (
  day date not null,
  who text not null check (who ~ '^[0-9a-f]{32}$'),
  sent integer not null check (sent between 1 and 5),
  primary key (day, who)
);

alter table public.contact_notes enable row level security;
alter table public.contact_daily enable row level security;
revoke all on public.contact_notes, public.contact_daily from public, anon, authenticated;
grant select, insert on public.contact_notes to service_role;
grant select, insert, update, delete on public.contact_daily to service_role;

create function public.submit_contact_note(p_who text, p_note text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  today constant date := (now() at time zone 'UTC')::date;
begin
  delete from public.contact_daily where day < today;

  -- The upsert locks this network's counter, even for simultaneous submissions.
  -- A failed note insert rolls the increment back in the same transaction.
  insert into public.contact_daily as counts (day, who, sent)
    values (today, p_who, 1)
    on conflict (day, who) do update set sent = counts.sent + 1
    where counts.sent < 5;
  if not found then return false; end if;

  insert into public.contact_notes (note) values (p_note);
  return true;
end $$;

revoke all on function public.submit_contact_note(text, text) from public, anon, authenticated;
grant execute on function public.submit_contact_note(text, text) to service_role;

notify pgrst, 'reload schema';

commit;
