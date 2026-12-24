-- Safe transactional fixtures: all records disappear at ROLLBACK.
-- Run after migrations, in one SQL session. No real emails or auth signup requests.
begin;
create temporary table tymio_test_ids(label text,id uuid,session uuid);
insert into tymio_test_ids values ('a',gen_random_uuid(),gen_random_uuid()),('b',gen_random_uuid(),gen_random_uuid());
grant select on tymio_test_ids to authenticated;
insert into auth.users(id,email,raw_user_meta_data,created_at,updated_at) select id,id::text||'@example.invalid','{"full_name":"Fixture Tymio"}',now(),now() from tymio_test_ids;
insert into auth.sessions(id,user_id,created_at,updated_at) select session,id,now(),now() from tymio_test_ids;
update public.tymio_subscriptions set plan='premium',status='active',period_end=now()+interval '1 day' where user_id in(select id from tymio_test_ids);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from tymio_test_ids where label='a';
select public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-event-tymio','calendarId','personal-supabase:'||(select id from tymio_test_ids where label='a'),'version',0,'title','Fixture privée','kind','task')));
do $$begin
 if (select count(*) from public.tymio_items)<>1 then raise exception 'own item unavailable';end if;
 begin perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-event-tymio','calendarId','personal-supabase:'||(select id from tymio_test_ids where label='a'),'version',0,'title','Old version','kind','task')));raise exception 'stale version accepted';exception when sqlstate 'PT409' then null;end;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from tymio_test_ids where label='b';
do $$begin
 if (select count(*) from public.tymio_items)<>0 then raise exception 'RLS data leak';end if;
 if (select count(*) from public.tymio_profiles)<>1 then raise exception 'profile leak';end if;
 begin perform public.tymio_command('delete','{"id":"fixture-event-tymio","version":1}');raise exception 'foreign deletion accepted';exception when sqlstate 'PT403' then null;end;
 begin insert into public.tymio_subscriptions(user_id,plan) values((select id from tymio_test_ids where label='b'),'pro');raise exception 'paid escalation accepted';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',gen_random_uuid(),'role','authenticated')::text,true) from tymio_test_ids where label='b';
do $$begin begin perform public.tymio_state();raise exception 'revoked session accepted';exception when sqlstate 'PT401' then null;end;end$$;
reset role;
rollback;
select 'PASS: isolation, versions, droits et révocation de session ; fixtures annulées.' as result;
