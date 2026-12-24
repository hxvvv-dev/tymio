-- Run after migrations in one disposable SQL session. All fixtures roll back.
begin;
create temporary table tymio_privacy_ids(label text,id uuid,session uuid);
insert into tymio_privacy_ids values
 ('owner',gen_random_uuid(),gen_random_uuid()),
 ('old-reader',gen_random_uuid(),gen_random_uuid()),
 ('new-reader',gen_random_uuid(),gen_random_uuid()),
 ('old-group',gen_random_uuid(),null),
 ('new-group',gen_random_uuid(),null),
 ('event',gen_random_uuid(),null);
grant select on tymio_privacy_ids to authenticated;
insert into auth.users(id,email,raw_user_meta_data,created_at,updated_at)
select id,id::text||'@example.invalid',jsonb_build_object('full_name',label),now(),now()
from tymio_privacy_ids where session is not null;
insert into auth.sessions(id,user_id,created_at,updated_at)
select session,id,now(),now() from tymio_privacy_ids where session is not null;
insert into public.tymio_calendars(id,user_id,name,color,shared,kind)
select id::text,(select id from tymio_privacy_ids where label='owner'),label,'#000000',true,'group'
from tymio_privacy_ids where label in ('old-group','new-group');
insert into public.tymio_members(calendar_id,user_id,role)
select g.id::text,r.id,'reader' from tymio_privacy_ids g,tymio_privacy_ids r
where (g.label,r.label) in (('old-group','old-reader'),('new-group','new-reader'));
insert into public.tymio_members(calendar_id,user_id,role)
select g.id::text,o.id,'owner' from tymio_privacy_ids g,tymio_privacy_ids o
where g.label in ('old-group','new-group') and o.label='owner';

do $$begin
 begin
  insert into public.tymio_members(calendar_id,user_id,role)
  values('personal-supabase:'||(select id from tymio_privacy_ids where label='owner'),
         (select id from tymio_privacy_ids where label='old-reader'),'reader');
  raise exception 'private member accepted';
 exception when sqlstate 'PT403' then null; end;
 begin
  insert into tymio_private.invitations(token_hash,calendar_id,role,expires_at)
  values(gen_random_uuid()::text,'personal-supabase:'||(select id from tymio_privacy_ids where label='owner'),
         'reader',now()+interval '1 day');
  raise exception 'private invitation accepted';
 exception when sqlstate 'PT403' then null; end;
end$$;

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true)
from tymio_privacy_ids where label='owner';
select public.tymio_command('save',jsonb_build_object('item',jsonb_build_object(
 'id',(select id from tymio_privacy_ids where label='event'),
 'calendarId',(select id from tymio_privacy_ids where label='old-group'),
 'version',0,'title','Titre visible avant déplacement','kind','event')));
select public.tymio_command('save',jsonb_build_object('item',jsonb_build_object(
 'id',(select id from tymio_privacy_ids where label='event'),
 'calendarId','personal-supabase:'||(select id from tymio_privacy_ids where label='owner'),
 'version',1,'title','Nouveau titre privé','kind','event')));
select public.tymio_command('save',jsonb_build_object('item',jsonb_build_object(
 'id',(select id from tymio_privacy_ids where label='event'),
 'calendarId',(select id from tymio_privacy_ids where label='old-group'),
 'version',2,'title','Titre du groupe de départ','kind','event')));
select public.tymio_command('save',jsonb_build_object('item',jsonb_build_object(
 'id',(select id from tymio_privacy_ids where label='event'),
 'calendarId',(select id from tymio_privacy_ids where label='new-group'),
 'version',3,'title','Titre du groupe d’arrivée','kind','event')));

select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true)
from tymio_privacy_ids where label='old-reader';
do $$begin
 if not exists(select 1 from public.tymio_inbox where title='Événement retiré : Titre visible avant déplacement') then
  raise exception 'the source-group reader did not receive the visible title on a move to private';
 end if;
 if not exists(select 1 from public.tymio_inbox where title='Événement retiré : Titre du groupe de départ') then
  raise exception 'the source-group reader did not receive the visible title on a move to another group';
 end if;
 if exists(select 1 from public.tymio_inbox where title like '%Nouveau titre privé%' or title like '%Titre du groupe d’arrivée%') then
  raise exception 'the source-group reader received non-visible content';
 end if;
end$$;

select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true)
from tymio_privacy_ids where label='new-reader';
do $$begin
 if not exists(select 1 from public.tymio_inbox where title='Événement modifié : Titre du groupe d’arrivée') then
  raise exception 'the destination-group reader did not receive the current title';
 end if;
end$$;
rollback;
select 'PASS: invitations privées refusées et notifications limitées au groupe autorisé.' as result;
