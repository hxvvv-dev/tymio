begin;
alter table public.tymio_calendars add column kind text not null default 'personal' check(kind in ('personal','professional','group'));
update public.tymio_calendars set kind='group' where shared;
update public.tymio_members set role='reader' where role='editor' and calendar_id in(select id from public.tymio_calendars where shared);
alter table tymio_private.invitations add column token text, add column revoked boolean not null default false,
 add column target_user_id uuid references auth.users on delete cascade;
create index tymio_invitation_target on tymio_private.invitations(target_user_id);
create table public.tymio_inbox (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,
 kind text not null,title text not null,body text not null,calendar_id text references public.tymio_calendars on delete cascade,
 item_id text,invitation_token text,read_at timestamptz,created_at timestamptz not null default now()
);
create index tymio_inbox_user_date on public.tymio_inbox(user_id,created_at desc);
create index tymio_inbox_calendar on public.tymio_inbox(calendar_id);
create table public.tymio_daily_entries (
 id text primary key default gen_random_uuid()::text,user_id uuid not null references auth.users on delete cascade,
 source_kind text not null check(source_kind in ('event','task','document','manual')),source_id text not null,source_key text not null,
 title text not null check(length(title) between 1 and 180),day date not null,done integer not null default 0 check(done in (0,1)),
 rank integer not null default 40,time timestamptz,priority text not null default 'normal',version integer not null default 1,
 edited integer not null default 0 check(edited in (0,1)),unique(user_id,source_key)
);
create index tymio_daily_user_day on public.tymio_daily_entries(user_id,day);
alter table public.tymio_inbox enable row level security;
alter table public.tymio_daily_entries enable row level security;
revoke all on public.tymio_inbox,public.tymio_daily_entries from public,anon,authenticated;
grant select on public.tymio_inbox,public.tymio_daily_entries to authenticated;
grant all on public.tymio_inbox,public.tymio_daily_entries to service_role;
create or replace function tymio_private.paid_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.tymio_subscriptions where user_id=(select tymio_private.current_user_id()) and plan in ('premium','pro') and status in ('active','trialing') and period_end>now())
$$;
revoke all on function tymio_private.paid_access() from public,anon;
grant execute on function tymio_private.paid_access() to authenticated;
create policy inbox_read on public.tymio_inbox for select to authenticated using(user_id=(select tymio_private.current_user_id()) and (calendar_id is null or tymio_private.calendar_role(calendar_id) is not null or kind='invitation'));
create function tymio_private.daily_source_allowed(kind text,sid text) returns boolean language sql stable security definer set search_path='' as $$
 select kind='manual' or (kind in ('task','event') and exists(select 1 from public.tymio_items i join public.tymio_members m on m.calendar_id=i.calendar_id where i.id=sid and m.user_id=(select tymio_private.current_user_id()) and (coalesce(jsonb_array_length(i.data->'assigneeIds'),0)=0 or (i.data->'assigneeIds') ? ('supabase:'||(select tymio_private.current_user_id()))))) or (kind='document' and exists(select 1 from public.tymio_documents d where d.id=sid and d.user_id=(select tymio_private.current_user_id()) and not d.deleted))
$$;
revoke all on function tymio_private.daily_source_allowed(text,text) from public,anon;
grant execute on function tymio_private.daily_source_allowed(text,text) to authenticated;
create policy daily_read on public.tymio_daily_entries for select to authenticated using(user_id=(select tymio_private.current_user_id()) and tymio_private.daily_source_allowed(source_kind,source_id));
-- Even direct REST/table calls must respect a paid subscription or valid trial.
do $$declare t text;begin foreach t in array array['tymio_calendars','tymio_members','tymio_items','tymio_history','tymio_mailboxes','tymio_documents','tymio_document_files','tymio_inbox','tymio_daily_entries'] loop
 execute format('create policy subscription_required on public.%I as restrictive for select to authenticated using ((select tymio_private.paid_access()))',t);
end loop;end$$;
create policy tymio_storage_subscription on storage.objects as restrictive for select to authenticated using(bucket_id<>'tymio-documents' or (select tymio_private.paid_access()));
create or replace function tymio_private.calendar_role(cid text) returns text language sql stable security definer set search_path='' as $$
 select case when c.shared and m.role<>'owner' then 'reader' else m.role end from public.tymio_members m join public.tymio_calendars c on c.id=m.calendar_id where m.calendar_id=cid and m.user_id=(select tymio_private.current_user_id())
$$;
create or replace function tymio_private.command_core(action text, body jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); cid text; iid text; old public.tymio_items; h public.tymio_history;
 inv tymio_private.invitations; item jsonb; after_value jsonb; before_value jsonb; hid uuid:=gen_random_uuid(); v integer; member_role text;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée. Connectez-vous à nouveau.'; end if;
 -- Serializes commands for this user, while row locks protect edits by other group members.
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if action='settings' then
  if jsonb_typeof(body) is distinct from 'object' or length(coalesce(body->>'name','')) not between 1 and 80 then raise sqlstate 'PT400' using message='Préférences invalides.'; end if;
  update public.tymio_profiles set name=body->>'name',settings=body where user_id=uid;
  return jsonb_build_object('settings',body);
 elsif action='calendar_create' then
  cid:=gen_random_uuid()::text;
  insert into public.tymio_calendars(id,user_id,name,color,shared) values(cid,uid,left(body->>'name',80),body->>'color',coalesce((body->>'shared')::boolean,true));
  insert into public.tymio_members values(cid,uid,'owner');
  return jsonb_build_object('id',cid);
 elsif action='calendar_join' then
  select * into inv from tymio_private.invitations where token_hash=body->>'tokenHash' and expires_at>now() and used_at is null for update;
  if not found then raise sqlstate 'PT400' using message='Cette invitation a expiré ou a déjà été utilisée.'; end if;
  if exists(select 1 from public.tymio_members where calendar_id=inv.calendar_id and user_id=uid) then raise sqlstate 'PT400' using message='Vous êtes déjà membre de ce calendrier.'; end if;
  insert into public.tymio_members values(inv.calendar_id,uid,inv.role);
  update tymio_private.invitations set used_by=uid,used_at=now() where token_hash=inv.token_hash;
  return '{"joined":true}';
 elsif action in ('calendar_invite','calendar_rename','calendar_delete','calendar_member') then
  cid:=body->>'calendarId';
  perform 1 from public.tymio_calendars where id=cid and user_id=uid for update;
  if not found then raise sqlstate 'PT403' using message='Seul le propriétaire peut modifier ce calendrier.'; end if;
  if action='calendar_invite' then
   insert into tymio_private.invitations values(body->>'tokenHash',cid,body->>'role',now()+interval '7 days',null,null);
  elsif action='calendar_rename' then update public.tymio_calendars set name=left(body->>'name',80) where id=cid;
  elsif action='calendar_delete' then
   if cid='personal-supabase:'||uid then raise sqlstate 'PT403' using message='Le calendrier personnel ne peut pas être supprimé.'; end if;
   delete from public.tymio_calendars where id=cid;
  elsif action='calendar_member' then
   if body->>'userId'=uid::text then raise sqlstate 'PT403' using message='Le propriétaire ne peut pas modifier son propre rôle.'; end if;
   if body->>'role'='remove' then delete from public.tymio_members where calendar_id=cid and user_id=(body->>'userId')::uuid and role<>'owner';
   else update public.tymio_members set role=body->>'role' where calendar_id=cid and user_id=(body->>'userId')::uuid and role<>'owner'; end if;
  end if;
  return '{"saved":true}';
 elsif action in ('save','delete','occurrence') then
  item:=body->'item';iid:=coalesce(item->>'id',body->>'id');
  if iid is null or length(iid) not between 1 and 160 or jsonb_typeof(coalesce(item->'version',body->'version')) is distinct from 'number' or coalesce(item->>'version',body->>'version') !~ '^[0-9]+$' then raise sqlstate 'PT400' using message='Identifiant ou version invalide.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('item:'||iid,0));
  select * into old from public.tymio_items where id=iid for update;
  if found then
   if coalesce(tymio_private.calendar_role(old.calendar_id),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Vous ne pouvez pas modifier cet élément.'; end if;
   if old.version<>coalesce((item->>'version')::integer,(body->>'version')::integer) then raise sqlstate 'PT409' using message='Cet élément a changé. Actualisez le calendrier.'; end if;
  elsif action<>'save' or (item->>'version')::integer<>0 then raise sqlstate 'PT409' using message='Cet élément n’existe plus.'; end if;
  before_value:=old.data;
  if action='delete' then
   delete from public.tymio_items where id=iid;
   insert into public.tymio_history(id,user_id,calendar_id,item_id,before_data,label) values(hid,uid,old.calendar_id,iid,old.data,'Suppression : '||(old.data->>'title'));
   return jsonb_build_object('historyId',hid);
  end if;
  cid:=item->>'calendarId';
  if coalesce(tymio_private.calendar_role(cid),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Vous ne pouvez pas écrire dans ce calendrier.'; end if;
  if length(coalesce(item->>'title','')) not between 1 and 180 or coalesce(item->>'kind','') not in ('event','task') or octet_length(item::text)>40000 then raise sqlstate 'PT400' using message='Élément invalide.'; end if;
  if action='occurrence' then
   if coalesce(jsonb_array_length(item->'exceptions'),0)>200 or item->>'repeat'='none' then raise sqlstate 'PT400' using message='Série invalide.'; end if;
   after_value:=body->'detached';
   if coalesce(tymio_private.calendar_role(after_value->>'calendarId'),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Calendrier interdit.'; end if;
   item:=jsonb_set(item,'{version}',to_jsonb(old.version+1));
   update public.tymio_items set data=item,version=old.version+1,updated_at=now() where id=iid;
   after_value:=after_value||jsonb_build_object('version',1,'repeat','none','repeatUntil',null,'exceptions','[]'::jsonb);
   insert into public.tymio_items(id,calendar_id,data,version) values(after_value->>'id',after_value->>'calendarId',after_value,1);
   insert into public.tymio_history(id,user_id,calendar_id,item_id,before_data,after_data,label) values(hid,uid,cid,iid,before_value,jsonb_build_object('occurrenceEdit',true,'series',item,'detached',after_value),'Modification d’une occurrence');
   return jsonb_build_object('item',after_value,'historyId',hid);
  end if;
  v:=coalesce(old.version,0)+1;item:=jsonb_set(item,'{version}',to_jsonb(v));
  insert into public.tymio_items(id,calendar_id,data,version) values(iid,cid,item,v)
  on conflict(id) do update set calendar_id=excluded.calendar_id,data=excluded.data,version=excluded.version,updated_at=now();
  insert into public.tymio_history(id,user_id,calendar_id,item_id,before_data,after_data,label) values(hid,uid,cid,iid,before_value,item,(case when old.id is null then 'Création : ' else 'Modification : ' end)||(item->>'title'));
  return jsonb_build_object('item',item,'historyId',hid);
 elsif action='undo' then
  select * into h from public.tymio_history where id=(body->>'id')::uuid and user_id=uid and not undone for update;
  if not found then raise sqlstate 'PT404' using message='Cette action ne peut plus être annulée.'; end if;
  if coalesce(tymio_private.calendar_role(h.calendar_id),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Calendrier interdit.'; end if;
  select * into old from public.tymio_items where id=h.item_id for update;
  if coalesce((h.after_data->>'occurrenceEdit')::boolean,false) then
   if old.data is distinct from h.after_data->'series' then raise sqlstate 'PT409' using message='La série a changé depuis.'; end if;
   select data into after_value from public.tymio_items where id=h.after_data->'detached'->>'id' for update;
   if after_value is distinct from h.after_data->'detached' then raise sqlstate 'PT409' using message='L’occurrence a changé depuis.'; end if;
   if coalesce(tymio_private.calendar_role(after_value->>'calendarId'),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Calendrier interdit.'; end if;
   delete from public.tymio_items where id=after_value->>'id';
  elsif old.data is distinct from h.after_data then raise sqlstate 'PT409' using message='Cet élément a changé depuis.'; end if;
  if h.before_data is null then delete from public.tymio_items where id=h.item_id;
  else
   cid:=h.before_data->>'calendarId';
   if coalesce(tymio_private.calendar_role(cid),'reader') not in ('owner','editor') then raise sqlstate 'PT403' using message='Calendrier interdit.'; end if;
   v:=coalesce(old.version,(h.before_data->>'version')::integer,0)+1;item:=jsonb_set(h.before_data,'{version}',to_jsonb(v));
   insert into public.tymio_items(id,calendar_id,data,version) values(h.item_id,cid,item,v)
   on conflict(id) do update set calendar_id=excluded.calendar_id,data=excluded.data,version=excluded.version,updated_at=now();
  end if;
  update public.tymio_history set undone=true where id=h.id;
  return '{"undone":true}';
 end if;
 raise sqlstate 'PT400' using message='Action inconnue.';
end $$;
create or replace function tymio_private.state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); result jsonb;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée. Connectez-vous à nouveau.'; end if;
 if not tymio_private.paid_access() then raise sqlstate 'PT402' using message='Un essai ou un abonnement actif est nécessaire.'; end if;
 select jsonb_build_object(
 'user',jsonb_build_object('id','supabase:'||uid,'name',p.name), 'settings',p.settings,
 'calendars',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'color',c.color,'kind',c.kind,'shared',case when c.shared then 1 else 0 end,'role',m.role,
 'members',(select jsonb_agg(jsonb_build_object('user_id','supabase:'||mm.user_id,'name',pp.name,'role',mm.role)) from public.tymio_members mm join public.tymio_profiles pp on pp.user_id=mm.user_id where mm.calendar_id=c.id)) order by c.shared,c.name)
 from public.tymio_calendars c join public.tymio_members m on m.calendar_id=c.id where m.user_id=uid),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(i.data||jsonb_build_object('id',i.id,'calendarId',i.calendar_id,'version',i.version)) from public.tymio_items i join public.tymio_members m on m.calendar_id=i.calendar_id where m.user_id=uid),'[]'::jsonb),
 'history',coalesce((select jsonb_agg(x) from (select id,label,at,case when undone then 1 else 0 end as undone from public.tymio_history where user_id=uid order by at desc limit 40)x),'[]'::jsonb)
 ) into result from public.tymio_profiles p where p.user_id=uid;
 return result;
end $$;
create function tymio_private.sync_daily_entries(uid uuid,sources jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
 return '{"synced":true}';
end$$;
revoke all on function tymio_private.sync_daily_entries(uuid,jsonb) from public,anon,authenticated;
grant execute on function tymio_private.sync_daily_entries(uuid,jsonb) to service_role;
create function public.tymio_daily_sync_service(user_id uuid,sources jsonb) returns jsonb language sql security invoker set search_path='' as $$select tymio_private.sync_daily_entries(user_id,sources)$$;
revoke all on function public.tymio_daily_sync_service(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tymio_daily_sync_service(uuid,jsonb) to service_role;
create or replace function tymio_private.command(action text,body jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); cid text:=command.body->>'calendarId'; target uuid; inv tymio_private.invitations; result jsonb; source jsonb; entry public.tymio_daily_entries; item public.tymio_items; did text; today date; tz text;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée.';end if;
 if not tymio_private.paid_access() then raise sqlstate 'PT402' using message='Un essai ou un abonnement actif est nécessaire.';end if;
 if jsonb_typeof(body)<>'object' or octet_length(body::text)>2000000 then raise sqlstate 'PT400' using message='Demande invalide.';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if action='calendar_create' then
  result:=tymio_private.command_core(action,body);update public.tymio_calendars set kind=case when shared then 'group' when command.body->>'kind'='professional' then 'professional' else 'personal' end where id=result->>'id';return result;
 elsif action in ('calendar_invite','calendar_list_invites','calendar_revoke') then
  perform 1 from public.tymio_calendars where id=cid and user_id=uid and shared for update;
  if not found then raise sqlstate 'PT403' using message='Seul le leader peut gérer les invitations du groupe.';end if;
  if action='calendar_list_invites' then
   return jsonb_build_object('invitations',coalesce((select jsonb_agg(x) from(select coalesce(token,token_hash) as token,expires_at,case when used_by is not null then 'supabase:'||used_by end as used_by,case when revoked then 1 else 0 end as revoked,case when target_user_id is not null then 'supabase:'||target_user_id end as target_user_id from tymio_private.invitations where calendar_id=cid order by expires_at desc limit 50)x),'[]'::jsonb));
  elsif action='calendar_revoke' then
   update tymio_private.invitations set revoked=true where calendar_id=cid and (token_hash=command.body->>'tokenHash' or token=command.body->>'token') and used_at is null;
   update public.tymio_inbox set invitation_token=null where calendar_id=cid and invitation_token=command.body->>'token';return '{"revoked":true}';
  end if;
  if coalesce(command.body->>'email','')<>'' then
   select id into target from auth.users where lower(email)=lower(trim(command.body->>'email')) and email_confirmed_at is not null;
   if target is null then raise sqlstate 'PT400' using message='Invitation directe indisponible. Partagez un code avec le destinataire.';end if;
   if exists(select 1 from public.tymio_members where calendar_id=cid and user_id=target) then raise sqlstate 'PT400' using message='Cette personne fait déjà partie du groupe.';end if;
  end if;
  if coalesce(command.body->>'tokenHash','') !~ '^[0-9a-f]{64}$' or length(coalesce(command.body->>'token','')) not between 32 and 200 then raise sqlstate 'PT400' using message='Code invalide.';end if;
  insert into tymio_private.invitations(token_hash,calendar_id,role,expires_at,token,target_user_id) values(command.body->>'tokenHash',cid,'reader',now()+interval '7 days',command.body->>'token',target);
  if target is not null then insert into public.tymio_inbox(user_id,kind,title,body,calendar_id,invitation_token) select target,'invitation','Invitation à '||c.name,p.name||' vous invite à rejoindre ce groupe.',cid,command.body->>'token' from public.tymio_calendars c join public.tymio_profiles p on p.user_id=uid where c.id=cid;end if;
  return '{"saved":true}';
 elsif action='calendar_join' then
  select * into inv from tymio_private.invitations where token_hash=command.body->>'tokenHash' and expires_at>now() and used_at is null and not revoked for update;
  if not found or (inv.target_user_id is not null and inv.target_user_id<>uid) then raise sqlstate 'PT400' using message='Invitation indisponible, expirée ou réservée à un autre compte.';end if;
  if exists(select 1 from public.tymio_members where calendar_id=inv.calendar_id and user_id=uid) then raise sqlstate 'PT400' using message='Vous êtes déjà membre du groupe.';end if;
  insert into public.tymio_members values(inv.calendar_id,uid,'reader');
  update tymio_private.invitations set used_by=uid,used_at=now() where token_hash=inv.token_hash;
  update public.tymio_inbox set invitation_token=null,read_at=now() where user_id=uid and invitation_token=inv.token;
  return jsonb_build_object('joined',true,'calendarId',inv.calendar_id);
 elsif action='calendar_member' then
  if command.body->>'role' not in ('reader','remove') then raise sqlstate 'PT400' using message='Les membres standards disposent uniquement de la lecture.';end if;
  return tymio_private.command_core(action,body);
 elsif action='inbox_list' then
  return jsonb_build_object('notifications',coalesce((select jsonb_agg(x) from(select * from public.tymio_inbox where user_id=uid and (calendar_id is null or tymio_private.calendar_role(calendar_id) is not null or kind='invitation') order by created_at desc limit 100)x),'[]'::jsonb));
 elsif action='inbox_read' then
  update public.tymio_inbox set read_at=now() where id::text=command.body->>'id' and user_id=uid;return '{"ok":true}';
 elsif action like 'daily_%' then
  select coalesce(settings->>'timezone','Europe/Paris') into tz from public.tymio_profiles where user_id=uid;
  today:=(now() at time zone tz)::date;
  if action='daily_sync' then
   perform tymio_private.sync_daily_entries(uid,command.body->'sources');
  elsif action='daily_add' then
   did:=gen_random_uuid()::text;
   insert into public.tymio_daily_entries(id,user_id,source_kind,source_id,source_key,title,day,edited) values(did,uid,'manual',did,'manual:'||did,trim(command.body->>'title'),today,1);
  elsif action='daily_update' then
   select * into entry from public.tymio_daily_entries where id=command.body->>'id' and user_id=uid and day=today and tymio_private.daily_source_allowed(source_kind,source_id) for update;
   if not found then raise sqlstate 'PT404' using message='Élément indisponible dans votre journée.';end if;
   if entry.version<>(command.body->>'version')::integer then raise sqlstate 'PT409' using message='Cet élément a changé.';end if;
   if body ? 'day' and (command.body->>'day')::date<today then raise sqlstate 'PT400' using message='Choisissez une date future.';end if;
   if entry.source_kind='task' then
    select * into item from public.tymio_items where id=entry.source_id for update;
    if found and tymio_private.calendar_role(item.calendar_id)='owner' and item.data->>'repeat'='none' then
     source:=item.data||jsonb_build_object('version',item.version,'title',coalesce(command.body->>'title',item.data->>'title'));
     if body ? 'done' then source:=source||jsonb_build_object('status',case when (command.body->>'done')::boolean then 'done' else 'todo' end);end if;
     if body ? 'day' then source:=source||jsonb_build_object('due',command.body->>'day','start',null,'end',null);end if;
     perform tymio_private.command_core('save',jsonb_build_object('item',source));
    end if;
   end if;
   update public.tymio_daily_entries set title=coalesce(command.body->>'title',title),day=coalesce((command.body->>'day')::date,day),done=case when body ? 'done' then (command.body->>'done')::boolean::integer else done end,edited=1,version=version+1 where id=entry.id;
  elsif action='daily_reorganize' then
   update public.tymio_daily_entries set rank=case when source_kind='event' then 10 when priority='high' then 0 when source_kind='document' then 20 else 30 end,edited=1,version=version+1 where user_id=uid and day=today;
  else raise sqlstate 'PT400' using message='Action inconnue.';end if;
  return jsonb_build_object('entries',coalesce((select jsonb_agg(x) from(select * from public.tymio_daily_entries where user_id=uid and day=today and tymio_private.daily_source_allowed(source_kind,source_id) order by done,rank,time nulls last,title)x),'[]'::jsonb));
 end if;
 if action in ('save','occurrence') then
  select jsonb_build_object('actorId','supabase:'||uid,'actorName',p.name,'groupName',c.name) into result from public.tymio_calendars c join public.tymio_profiles p on p.user_id=uid where c.id=command.body->'item'->>'calendarId' and c.shared;
  if result is not null then body:=jsonb_set(body,'{item,origin}',result);end if;
  if action='occurrence' then
   select jsonb_build_object('actorId','supabase:'||uid,'actorName',p.name,'groupName',c.name) into result from public.tymio_calendars c join public.tymio_profiles p on p.user_id=uid where c.id=command.body->'detached'->>'calendarId' and c.shared;
   if result is not null then body:=jsonb_set(body,'{detached,origin}',result);end if;
  end if;
 end if;
 return tymio_private.command_core(action,body);
end$$;
-- Keep legacy implementation private so no RPC can bypass subscription/role checks.
revoke all on function tymio_private.command_core(text,jsonb) from public,anon,authenticated;
revoke all on function tymio_private.command(text,jsonb),tymio_private.state() from public,anon;
grant execute on function tymio_private.command(text,jsonb),tymio_private.state() to authenticated;
create function tymio_private.validate_assignments() returns trigger language plpgsql security definer set search_path='' as $$
declare shared_group boolean; ids jsonb:=coalesce(new.data->'assigneeIds','[]'::jsonb);
begin
 if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>100 then raise sqlstate 'PT400' using message='Attributions invalides.';end if;
 select shared into shared_group from public.tymio_calendars where id=new.calendar_id;
 if jsonb_array_length(ids)>0 and not shared_group then raise sqlstate 'PT400' using message='Les attributions nécessitent un groupe.';end if;
 if exists(select 1 from jsonb_array_elements_text(ids) x where not exists(select 1 from public.tymio_members m where m.calendar_id=new.calendar_id and 'supabase:'||m.user_id=x.value)) then raise sqlstate 'PT400' using message='Une personne sélectionnée ne fait pas partie du groupe.';end if;
 return new;
end$$;
create trigger tymio_assignment_validation before insert or update on public.tymio_items for each row execute function tymio_private.validate_assignments();
create function tymio_private.notify_group_item() returns trigger language plpgsql security definer set search_path='' as $$
declare previous jsonb; current_item jsonb; old_cid text; new_cid text; actor uuid:=tymio_private.current_user_id(); r record; title text; event_kind text;
begin
 if tg_op<>'INSERT' then previous:=old.data;old_cid:=old.calendar_id;end if;
 if tg_op<>'DELETE' then current_item:=new.data;new_cid:=new.calendar_id;end if;
 title:=coalesce(current_item->>'title',previous->>'title','Événement');
 event_kind:=case tg_op when 'INSERT' then 'created' when 'DELETE' then 'deleted' else 'changed' end;
 for r in select distinct m.user_id,c.id,c.name from public.tymio_members m join public.tymio_calendars c on c.id=m.calendar_id where c.shared and m.user_id is distinct from actor and
 ((c.id=new_cid and (coalesce(jsonb_array_length(current_item->'assigneeIds'),0)=0 or (current_item->'assigneeIds') ? ('supabase:'||m.user_id))) or
 (c.id=old_cid and (coalesce(jsonb_array_length(previous->'assigneeIds'),0)=0 or (previous->'assigneeIds') ? ('supabase:'||m.user_id)))) loop
 insert into public.tymio_inbox(user_id,kind,title,body,calendar_id,item_id) values(r.user_id,event_kind,case tg_op when 'INSERT' then 'Nouvel événement : ' when 'DELETE' then 'Événement supprimé : ' else 'Événement modifié : ' end||title,coalesce((select name from public.tymio_profiles where user_id=actor),'Le leader')||' · Groupe '||r.name,r.id,coalesce(new.id,old.id));
 end loop;
 return null;
end$$;
create trigger tymio_group_notifications after insert or update or delete on public.tymio_items for each row execute function tymio_private.notify_group_item();
revoke all on function tymio_private.validate_assignments(),tymio_private.notify_group_item() from public,anon,authenticated;
commit;
