begin;

delete from public.tymio_inbox n using public.tymio_calendars c
where n.calendar_id=c.id and not c.shared;
delete from tymio_private.invitations i using public.tymio_calendars c
where i.calendar_id=c.id and not c.shared;
delete from public.tymio_members m using public.tymio_calendars c
where m.calendar_id=c.id and not c.shared and m.user_id<>c.user_id;

-- Previous change notifications did not record which snapshot the recipient could see.
update public.tymio_inbox
set title='Événement modifié', body='Une modification a été enregistrée dans ce groupe.'
where kind='changed' and calendar_id is not null;

create function tymio_private.reject_private_calendar_member() returns trigger
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.tymio_calendars c where c.id=new.calendar_id and not c.shared and c.user_id<>new.user_id)
 then raise sqlstate 'PT403' using message='Calendrier privé.'; end if;
 return new;
end$$;
revoke all on function tymio_private.reject_private_calendar_member() from public,anon,authenticated;
create trigger tymio_private_calendar_member
before insert or update of calendar_id,user_id on public.tymio_members
for each row execute function tymio_private.reject_private_calendar_member();

create function tymio_private.reject_private_calendar_invitation() returns trigger
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.tymio_calendars c where c.id=new.calendar_id and not c.shared)
 then raise sqlstate 'PT403' using message='Calendrier privé.'; end if;
 return new;
end$$;
revoke all on function tymio_private.reject_private_calendar_invitation() from public,anon,authenticated;
create trigger tymio_private_calendar_invitation
before insert or update of calendar_id on tymio_private.invitations
for each row execute function tymio_private.reject_private_calendar_invitation();

create or replace function tymio_private.notify_group_item() returns trigger language plpgsql security definer set search_path='' as $$
declare previous jsonb; current_item jsonb; old_cid text; new_cid text; actor uuid:=tymio_private.current_user_id(); r record; title text; event_kind text;
begin
 if tg_op<>'INSERT' then previous:=old.data;old_cid:=old.calendar_id;end if;
 if tg_op<>'DELETE' then current_item:=new.data;new_cid:=new.calendar_id;end if;
 event_kind:=case tg_op when 'INSERT' then 'created' when 'DELETE' then 'deleted' else 'changed' end;
 for r in select distinct m.user_id,c.id,c.name from public.tymio_members m join public.tymio_calendars c on c.id=m.calendar_id where c.shared and m.user_id is distinct from actor and
 ((c.id=new_cid and (coalesce(jsonb_array_length(current_item->'assigneeIds'),0)=0 or (current_item->'assigneeIds') ? ('supabase:'||m.user_id))) or
 (c.id=old_cid and (coalesce(jsonb_array_length(previous->'assigneeIds'),0)=0 or (previous->'assigneeIds') ? ('supabase:'||m.user_id)))) loop
  title:=coalesce(case when r.id=new_cid then current_item->>'title' else previous->>'title' end,'Événement');
  insert into public.tymio_inbox(user_id,kind,title,body,calendar_id,item_id)
  values(r.user_id,event_kind,case tg_op when 'INSERT' then 'Nouvel événement : ' when 'DELETE' then 'Événement supprimé : '
   else case when r.id=new_cid then 'Événement modifié : ' else 'Événement retiré : ' end end||title,
   coalesce((select name from public.tymio_profiles where user_id=actor),'Le leader')||' · Groupe '||r.name,r.id,coalesce(new.id,old.id));
 end loop;
 return null;
end$$;

commit;
