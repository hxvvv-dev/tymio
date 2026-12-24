begin;
create temporary table scheduler_ids(label text,id uuid,session uuid);
insert into scheduler_ids values('a',gen_random_uuid(),gen_random_uuid()),('b',gen_random_uuid(),gen_random_uuid()),('expired',gen_random_uuid(),gen_random_uuid());
grant select on scheduler_ids to authenticated,service_role;
insert into auth.users(id,email,raw_user_meta_data,created_at,updated_at) select id,id||'@example.invalid','{}',now(),now() from scheduler_ids;
insert into auth.sessions(id,user_id,created_at,updated_at) select session,id,now(),now() from scheduler_ids;
update public.tymio_profiles set settings=jsonb_build_object('timezone',(select name from pg_timezone_names where extract(hour from now() at time zone name)>=5 order by name limit 1)) where user_id in(select id from scheduler_ids);
update public.tymio_subscriptions set plan='premium',status='active',period_end=now()+interval '1 day' where user_id in(select id from scheduler_ids where label<>'expired');
set local role service_role;
do $$declare n integer;begin
 select count(*) into n from public.tymio_daily_due_users(20);if n<>2 then raise exception 'scheduler must select only paid accounts, got %',n;end if;
 select count(*) into n from public.tymio_daily_due_users(20);if n<>0 then raise exception 'scheduler lease did not prevent duplicate claim';end if;
 perform public.tymio_daily_sync_service((select id from scheduler_ids where label='a'),'[]');
 begin perform public.tymio_daily_sync_service((select id from scheduler_ids where label='expired'),'[]');raise exception 'expired generation allowed';exception when sqlstate 'PT402' then null;end;
end$$;
reset role;
update tymio_private.daily_runs set last_attempt=now()-interval '2 minutes' where user_id in(select id from scheduler_ids);
set local role service_role;
do $$declare n integer;begin select count(*) into n from public.tymio_daily_due_users(20);if n<>1 then raise exception 'completed day regenerated or unfinished account lost';end if;end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from scheduler_ids where label='a';
do $$begin
 begin perform public.tymio_daily_due_users(20);raise exception 'user accessed service scheduler';exception when insufficient_privilege then null;end;
 begin perform public.tymio_daily_sync_service((select id from scheduler_ids where label='b'),'[]');raise exception 'user generated another account';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS: daily service access, paid filtering, retry lease and one generation per local day; fixtures removed' as result;
