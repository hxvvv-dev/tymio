-- Free calendar access retains the existing membership and owner policies.
-- All task/document/daily access stays paid. No authorization role is broadened.
drop policy if exists subscription_required on public.tymio_calendars;
drop policy if exists subscription_required on public.tymio_members;
drop policy if exists subscription_required on public.tymio_items;
drop policy if exists subscription_required on public.tymio_history;
drop policy if exists subscription_required on public.tymio_inbox;
create policy subscription_required on public.tymio_items as restrictive for select to authenticated using (data->>'kind'='event' or (select tymio_private.paid_access()));
create policy subscription_required on public.tymio_history as restrictive for select to authenticated using ((select tymio_private.paid_access()) or (not jsonb_path_exists(coalesce(before_data,'{}'),'$.** ? (@.kind == "task")') and not jsonb_path_exists(coalesce(after_data,'{}'),'$.** ? (@.kind == "task")')));
create or replace function tymio_private.state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); result jsonb;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée. Connectez-vous à nouveau.'; end if;

 select jsonb_build_object(
 'user',jsonb_build_object('id','supabase:'||uid,'name',p.name), 'settings',p.settings,
 'calendars',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'color',c.color,'kind',c.kind,'shared',case when c.shared then 1 else 0 end,'role',m.role,
 'members',(select jsonb_agg(jsonb_build_object('user_id','supabase:'||mm.user_id,'name',pp.name,'role',mm.role)) from public.tymio_members mm join public.tymio_profiles pp on pp.user_id=mm.user_id where mm.calendar_id=c.id)) order by c.shared,c.name)
 from public.tymio_calendars c join public.tymio_members m on m.calendar_id=c.id where m.user_id=uid),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(i.data||jsonb_build_object('id',i.id,'calendarId',i.calendar_id,'version',i.version)) from public.tymio_items i join public.tymio_members m on m.calendar_id=i.calendar_id where m.user_id=uid and (i.data->>'kind'='event' or tymio_private.paid_access())),'[]'::jsonb),
 'history',coalesce((select jsonb_agg(x) from (select id,label,at,case when undone then 1 else 0 end as undone from public.tymio_history where user_id=uid and (tymio_private.paid_access() or not jsonb_path_exists(coalesce(before_data,'{}')||coalesce(after_data,'{}'),'$.** ? (@.kind == "task")')) order by at desc limit 40)x),'[]'::jsonb)
 ) into result from public.tymio_profiles p where p.user_id=uid;
 return result;
end $$;
create or replace function tymio_private.command(action text,body jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); cid text:=command.body->>'calendarId'; target uuid; inv tymio_private.invitations; result jsonb; source jsonb; entry public.tymio_daily_entries; item public.tymio_items; did text; today date; tz text;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée.';end if;
 if not tymio_private.paid_access() and (
 action like 'daily_%' or (action='calendar_create' and body->>'kind'='professional')
 or (action in ('save','occurrence') and (body#>>'{item,kind}'='task' or body#>>'{detached,kind}'='task' or exists(select 1 from public.tymio_items i where i.id in (body#>>'{item,id}',body#>>'{detached,id}') and i.data->>'kind'='task')))
 or (action='delete' and exists(select 1 from public.tymio_items i where i.id=body->>'id' and i.data->>'kind'='task'))
 or (action='undo' and exists(select 1 from public.tymio_history h where h.id::text=body->>'id' and h.user_id=uid and (jsonb_path_exists(coalesce(h.before_data,'{}'),'$.** ? (@.kind == "task")') or jsonb_path_exists(coalesce(h.after_data,'{}'),'$.** ? (@.kind == "task")'))))
 ) then raise sqlstate 'PT402' using message='Cette fonctionnalité nécessite une offre payante. Vos calendriers restent gratuits.';end if;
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
   if jsonb_typeof(command.body->'version') is distinct from 'number' or coalesce(command.body->>'version','') !~ '^[1-9][0-9]*$' then raise sqlstate 'PT400' using message='Version requise.';end if;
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
