-- Inspect both snapshots independently; a task converted to an event stays paid history.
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
 'history',coalesce((select jsonb_agg(x) from (select id,label,at,case when undone then 1 else 0 end as undone from public.tymio_history where user_id=uid and (tymio_private.paid_access() or (not jsonb_path_exists(coalesce(before_data,'{}'),'$.** ? (@.kind == "task")') and not jsonb_path_exists(coalesce(after_data,'{}'),'$.** ? (@.kind == "task")'))) order by at desc limit 40)x),'[]'::jsonb)
 ) into result from public.tymio_profiles p where p.user_id=uid;
 return result;
end $$;
