begin;
create table tymio_private.daily_runs(user_id uuid primary key references auth.users on delete cascade,day date,last_attempt timestamptz not null default now());
alter table tymio_private.daily_runs enable row level security;
revoke all on tymio_private.daily_runs from public,anon,authenticated;
grant all on tymio_private.daily_runs to service_role;
create function tymio_private.daily_due_users(batch_size integer) returns table(user_id uuid,settings jsonb) language plpgsql security definer set search_path='' as $$
declare r record;
begin
 for r in select p.user_id,p.settings from public.tymio_profiles p join public.tymio_subscriptions s on s.user_id=p.user_id left join tymio_private.daily_runs d on d.user_id=p.user_id
 where p.deletion_requested_at is null and s.plan in ('premium','pro') and s.status in ('active','trialing') and s.period_end>now()
 and extract(hour from now() at time zone coalesce(p.settings->>'timezone','Europe/Paris'))>=5
 and d.day is distinct from (now() at time zone coalesce(p.settings->>'timezone','Europe/Paris'))::date
 and (d.last_attempt is null or d.last_attempt<now()-interval '1 minute')
 order by d.last_attempt nulls first,p.user_id limit least(greatest(batch_size,1),20) for update of p skip locked loop
 insert into tymio_private.daily_runs(user_id,last_attempt) values(r.user_id,now()) on conflict on constraint daily_runs_pkey do update set last_attempt=excluded.last_attempt;
 user_id:=r.user_id;settings:=r.settings;return next;
 end loop;
end$$;
revoke all on function tymio_private.daily_due_users(integer) from public,anon,authenticated;
grant execute on function tymio_private.daily_due_users(integer) to service_role;
create function public.tymio_daily_due_users(batch_size integer default 20) returns table(user_id uuid,settings jsonb) language sql security invoker set search_path='' as $$select * from tymio_private.daily_due_users(batch_size)$$;
revoke all on function public.tymio_daily_due_users(integer) from public,anon,authenticated;
grant execute on function public.tymio_daily_due_users(integer) to service_role;
create or replace function tymio_private.sync_daily_entries(uid uuid,sources jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare source jsonb;today date;tz text;
begin
 if not exists(select 1 from public.tymio_profiles p join public.tymio_subscriptions s on s.user_id=p.user_id where p.user_id=uid and p.deletion_requested_at is null and s.plan in ('premium','pro') and s.status in ('active','trialing') and s.period_end>now()) then raise sqlstate 'PT402' using message='Abonnement requis.';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select coalesce(settings->>'timezone','Europe/Paris') into tz from public.tymio_profiles where user_id=uid;
 today:=(now() at time zone tz)::date;
   if jsonb_typeof(sources)<>'array' or jsonb_array_length(sources)>5000 then raise sqlstate 'PT400' using message='Liste du jour invalide.';end if;
   for source in select value from jsonb_array_elements(sources) loop
    -- The caller can change their checklist, but cannot attach another user's source.
    if source->>'source_kind' in ('event','task') then
     if not exists(select 1 from public.tymio_items i where i.id=source->>'source_id' and exists(select 1 from public.tymio_members m where m.calendar_id=i.calendar_id and m.user_id=uid) and (coalesce(jsonb_array_length(i.data->'assigneeIds'),0)=0 or (i.data->'assigneeIds') ? ('supabase:'||uid))) then continue;end if;
    elsif source->>'source_kind'='document' then
     if not exists(select 1 from public.tymio_documents where id=source->>'source_id' and user_id=uid and not deleted) then continue;end if;
    else continue;end if;
    if length(coalesce(source->>'source_key','')) not between 1 and 400 then raise sqlstate 'PT400' using message='Source invalide.';end if;
    insert into public.tymio_daily_entries(user_id,source_kind,source_id,source_key,title,day,rank,time,priority) values(uid,source->>'source_kind',source->>'source_id',source->>'source_key',left(source->>'title',180),today,(source->>'rank')::integer,(source->>'time')::timestamptz,source->>'priority')
    on conflict(user_id,source_key) do update set title=excluded.title,day=excluded.day,rank=excluded.rank,time=excluded.time,priority=excluded.priority,version=tymio_daily_entries.version+1 where tymio_daily_entries.edited=0 and (tymio_daily_entries.title,tymio_daily_entries.day,tymio_daily_entries.rank,tymio_daily_entries.time,tymio_daily_entries.priority) is distinct from (excluded.title,excluded.day,excluded.rank,excluded.time,excluded.priority);
   end loop;
 insert into tymio_private.daily_runs(user_id,day,last_attempt) values(uid,today,now()) on conflict(user_id) do update set day=excluded.day,last_attempt=excluded.last_attempt;
 return '{"synced":true}';
end$$;

commit;
