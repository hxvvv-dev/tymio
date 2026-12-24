-- One transaction, fake identities only; rollback removes all fixtures.
begin;
create temporary table parity_ids(label text,id uuid,session uuid);
insert into parity_ids values('a',gen_random_uuid(),gen_random_uuid()),('b',gen_random_uuid(),gen_random_uuid()),('c',gen_random_uuid(),gen_random_uuid());
grant select on parity_ids to authenticated;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at) select id,id||'@example.invalid',now(),'{"full_name":"Fixture"}',now(),now() from parity_ids;
insert into auth.sessions(id,user_id,created_at,updated_at) select session,id,now(),now() from parity_ids;
update public.tymio_subscriptions set plan='premium',status='trialing',period_end=now()+interval '7 days' where user_id in(select id from parity_ids);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='a';
select set_config('test.group',(public.tymio_command('calendar_create','{"name":"Fixture groupe","color":"#123456","shared":true}')->>'id'),true);
select set_config('test.pro',(public.tymio_command('calendar_create','{"name":"Fixture pro","color":"#123456","shared":false,"kind":"professional"}')->>'id'),true);
do $$begin
 if not exists(select 1 from jsonb_array_elements(public.tymio_state()->'calendars') c where c->>'id'=current_setting('test.pro') and c->>'kind'='professional') then raise exception 'professional kind missing';end if;
 perform public.tymio_command('calendar_invite',jsonb_build_object('calendarId',current_setting('test.group'),'tokenHash',repeat('a',64),'token',repeat('a',64),'email',(select id||'@example.invalid' from parity_ids where label='b')));
 if jsonb_array_length(public.tymio_command('calendar_list_invites',jsonb_build_object('calendarId',current_setting('test.group')))->'invitations')<>1 then raise exception 'invitation list missing';end if;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='c';
do $$begin
 begin perform public.tymio_command('calendar_join',jsonb_build_object('tokenHash',repeat('a',64)));raise exception 'targeted invitation leaked';exception when sqlstate 'PT400' then null;end;
 if jsonb_array_length(public.tymio_command('inbox_list')->'notifications')<>0 then raise exception 'inbox leak';end if;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='b';
do $$begin
 if jsonb_array_length(public.tymio_command('inbox_list')->'notifications')<>1 then raise exception 'target invitation absent';end if;
 perform public.tymio_command('calendar_join',jsonb_build_object('tokenHash',repeat('a',64)));
 begin perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-denied','calendarId',current_setting('test.group'),'version',0,'title','Denied','kind','task')));raise exception 'member wrote group';exception when sqlstate 'PT403' then null;end;
 begin perform public.tymio_command('calendar_invite',jsonb_build_object('calendarId',current_setting('test.group')));raise exception 'member invited';exception when sqlstate 'PT403' then null;end;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='a';
do $$begin
 begin perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-bad-assignee','calendarId',current_setting('test.group'),'version',0,'title','Denied','kind','task','assigneeIds',jsonb_build_array('supabase:'||(select id from parity_ids where label='c')))));raise exception 'foreign assignment allowed';exception when sqlstate 'PT400' then null;end;
 perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-assigned','calendarId',current_setting('test.group'),'version',0,'title','Shared','kind','task','repeat','none','status','todo','assigneeIds',jsonb_build_array('supabase:'||(select id from parity_ids where label='b')))));
 perform public.tymio_command('calendar_invite',jsonb_build_object('calendarId',current_setting('test.group'),'tokenHash',repeat('b',64),'token',repeat('b',64)));
 perform public.tymio_command('calendar_revoke',jsonb_build_object('calendarId',current_setting('test.group'),'tokenHash',repeat('b',64),'token',repeat('b',64)));
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='c';
do $$begin begin perform public.tymio_command('calendar_join',jsonb_build_object('tokenHash',repeat('b',64)));raise exception 'revoked invite accepted';exception when sqlstate 'PT400' then null;end;end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='b';
do $$declare result jsonb; eid text;begin
 if not exists(select 1 from jsonb_array_elements(public.tymio_command('inbox_list')->'notifications') n where n->>'item_id'='fixture-assigned') then raise exception 'assignment notification absent';end if;
 perform public.tymio_command('daily_sync',jsonb_build_object('sources',jsonb_build_array(jsonb_build_object('source_kind','task','source_id','fixture-assigned','source_key','task:fixture-assigned:','title','Shared','rank',10,'priority','normal'))));
 result:=public.tymio_command('daily_add','{"title":"Personal entry"}');
 select e->>'id' into eid from jsonb_array_elements(result->'entries') e where e->>'source_kind'='manual';
 begin perform public.tymio_command('daily_update',jsonb_build_object('id',eid,'done',true));raise exception 'missing version allowed';exception when sqlstate 'PT400' then null;end;
 perform public.tymio_command('daily_update',jsonb_build_object('id',eid,'version',1,'done',true));
 begin perform public.tymio_command('daily_update',jsonb_build_object('id',eid,'version',1,'done',false));raise exception 'stale checklist write allowed';exception when sqlstate 'PT409' then null;end;
 select e->>'id' into eid from jsonb_array_elements(result->'entries') e where e->>'source_id'='fixture-assigned';
 perform public.tymio_command('daily_update',jsonb_build_object('id',eid,'version',1,'title','My own label','done',true));
 if (select data->>'title' from public.tymio_items where id='fixture-assigned')<>'Shared' then raise exception 'checklist modified leader task';end if;
 begin perform tymio_private.command_core('settings','{"name":"Bypass"}');raise exception 'core bypass accessible';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='c';
do $$begin if (select count(*) from public.tymio_daily_entries)<>0 then raise exception 'daily list leaked';end if;end$$;
reset role;
update public.tymio_subscriptions set period_end=now()-interval '1 second' where user_id=(select id from parity_ids where label='b');
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from parity_ids where label='b';
do $$begin
 if (select count(*) from public.tymio_items)<>0 then raise exception 'expired direct read accepted';end if;
 if public.tymio_state() is null then raise exception 'free state blocked';end if;
 perform set_config('test.free_group',public.tymio_command('calendar_create','{"name":"Free shared calendar","shared":true,"color":"#125577"}')->>'id',true);
 perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-free-event','calendarId',current_setting('test.free_group'),'kind','event','title','Free appointment','version',0,'repeat','none','start','2031-01-06T10:00:00.000Z','end','2031-01-06T11:00:00.000Z')));
 if not exists(select 1 from jsonb_array_elements(public.tymio_state()->'items') i where i->>'id'='fixture-free-event') then raise exception 'free event missing';end if;
 perform public.tymio_command('calendar_invite',jsonb_build_object('calendarId',current_setting('test.free_group'),'tokenHash',repeat('c',64),'token',repeat('c',64)));
 begin perform public.tymio_command('save',jsonb_build_object('item',jsonb_build_object('id','fixture-free-task','calendarId',current_setting('test.free_group'),'kind','task','title','Paid task','version',0)));raise exception 'free task allowed';exception when sqlstate 'PT402' then null;end;
 begin perform public.tymio_command('daily_add','{"title":"Expired"}');raise exception 'expired mutation allowed';exception when sqlstate 'PT402' then null;end;
 if (select count(*) from public.tymio_subscriptions)<>1 then raise exception 'billing state unavailable';end if;
end$$;
reset role;
rollback;
select 'PASS: 3 users, groups, invitations, roles, assignments, inbox, daily concurrency, paid access and RLS; no fixtures retained' as result;
