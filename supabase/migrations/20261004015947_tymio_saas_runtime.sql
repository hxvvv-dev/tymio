-- Tymio's new Supabase accounts. Existing D1/R2 records are deliberately untouched.
-- Text calendar/item IDs preserve legacy identifiers during an explicit later migration.
begin;
create schema if not exists tymio_private;
revoke all on schema tymio_private from public, anon, authenticated;
create table public.tymio_profiles (
 user_id uuid primary key references auth.users on delete cascade,
 name text not null default '', settings jsonb not null default '{}',
 created_at timestamptz not null default now(), deletion_requested_at timestamptz
);
create table public.tymio_calendars (
 id text primary key check(length(id) between 1 and 160),
 user_id uuid not null references auth.users on delete cascade,
 name text not null check(length(name) between 1 and 80),
 color text not null check(color ~ '^#[0-9a-fA-F]{6}$'), shared boolean not null default false
);
create table public.tymio_members (
 calendar_id text references public.tymio_calendars on delete cascade,
 user_id uuid references auth.users on delete cascade,
 role text not null check(role in ('owner','editor','reader')), primary key(calendar_id,user_id)
);
create index tymio_members_user on public.tymio_members(user_id,calendar_id);
create table public.tymio_items (
 id text primary key check(length(id) between 1 and 160),
 calendar_id text not null references public.tymio_calendars on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object'), version integer not null check(version>0),
 updated_at timestamptz not null default now()
);
create index tymio_items_calendar on public.tymio_items(calendar_id);
create table public.tymio_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 calendar_id text not null references public.tymio_calendars on delete cascade, item_id text not null,
 before_data jsonb, after_data jsonb, label text not null, at timestamptz not null default now(), undone boolean not null default false
);
create index tymio_history_user on public.tymio_history(user_id,at desc);
create table tymio_private.invitations (
 token_hash text primary key, calendar_id text not null references public.tymio_calendars on delete cascade,
 role text not null check(role in ('editor','reader')), expires_at timestamptz not null,
 used_by uuid references auth.users on delete set null, used_at timestamptz
);
create index tymio_invitations_calendar on tymio_private.invitations(calendar_id);
create index tymio_invitations_user on tymio_private.invitations(used_by);
create table public.tymio_subscriptions (
 user_id uuid primary key references auth.users on delete cascade,
 plan text not null default 'free' check(plan in ('free','premium','pro')),
 status text not null default 'inactive', stripe_customer_id text unique, stripe_subscription_id text unique,
 period_end timestamptz, cancel_at_period_end boolean not null default false, updated_at timestamptz not null default now()
);
create table public.tymio_mailboxes (
 id text primary key, user_id uuid not null references auth.users on delete cascade,
 provider text not null check(provider in ('gmail','outlook')), address text not null,
 consent_at timestamptz not null, scan_from timestamptz, scan_until timestamptz, sync_cursor text,
 last_sync_at timestamptz, enabled boolean not null default true, connected_at timestamptz not null default now(),
 unique(user_id,provider,address), unique(id,user_id)
);
create table tymio_private.mailbox_tokens (
 mailbox_id text primary key references public.tymio_mailboxes on delete cascade,
 encrypted_tokens text not null, key_version integer not null default 1, updated_at timestamptz not null default now()
);
create table public.tymio_documents (
 id text primary key, user_id uuid not null references auth.users on delete cascade,
 mailbox_id text, provider_message_id text not null, received_at timestamptz not null,
 data jsonb not null check(jsonb_typeof(data)='object'), deleted boolean not null default false,
 foreign key(mailbox_id,user_id) references public.tymio_mailboxes(id,user_id) on delete cascade,
 unique(user_id,mailbox_id,provider_message_id)
);
create unique index tymio_documents_import_dedup on public.tymio_documents(user_id,provider_message_id) where mailbox_id is null;
create index tymio_documents_user on public.tymio_documents(user_id,received_at desc);
create table public.tymio_document_files (
 document_id text references public.tymio_documents on delete cascade,
 sha256 text check(sha256 ~ '^[a-f0-9]{64}$'), name text not null, size bigint not null check(size>=0), mime text not null,
 storage_path text not null, primary key(document_id,sha256)
);
create table public.tymio_ai_usage (
 request_id text primary key, user_id uuid not null references auth.users on delete cascade,
 model text not null, input_tokens bigint not null default 0 check(input_tokens>=0),
 output_tokens bigint not null default 0 check(output_tokens>=0), cost_micros bigint not null default 0 check(cost_micros>=0),
 created_at timestamptz not null default now()
);
create index tymio_ai_usage_user on public.tymio_ai_usage(user_id,created_at);
-- A migration mapping can only be inserted by the trusted operator after proving both identities.
create table tymio_private.legacy_identity_links (
 legacy_user_id text primary key, user_id uuid not null unique references auth.users on delete cascade,
 verified_at timestamptz not null default now(), migrated_at timestamptz, checksum text
);
alter table tymio_private.invitations enable row level security;
alter table tymio_private.mailbox_tokens enable row level security;
alter table tymio_private.legacy_identity_links enable row level security;

-- Validates that the session still exists. Revoked sessions cannot keep using a JWT until expiry.
create function tymio_private.current_user_id() returns uuid language sql stable security definer set search_path='' as $$
 select u.id from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=(select auth.uid()) and s.id::text=(select auth.jwt()->>'session_id')
 and not exists(select 1 from public.tymio_profiles p where p.user_id=u.id and p.deletion_requested_at is not null)
$$;
create function tymio_private.calendar_role(cid text) returns text language sql stable security definer set search_path='' as $$
 select role from public.tymio_members where calendar_id=cid and user_id=(select tymio_private.current_user_id())
$$;
create function tymio_private.new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.tymio_profiles(user_id,name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),80)) on conflict do nothing;
 insert into public.tymio_calendars(id,user_id,name,color) values('personal-supabase:'||new.id,new.id,'Personnel','#5273d8') on conflict do nothing;
 insert into public.tymio_members(calendar_id,user_id,role) values('personal-supabase:'||new.id,new.id,'owner') on conflict do nothing;
 insert into public.tymio_subscriptions(user_id) values(new.id) on conflict do nothing;
 return new;
end $$;
create trigger tymio_user_created after insert on auth.users for each row execute function tymio_private.new_user();
-- Backfill existing Auth identities only; this does not link or overwrite pilot D1 data.
insert into public.tymio_profiles(user_id,name) select id,left(coalesce(raw_user_meta_data->>'full_name',''),80) from auth.users on conflict do nothing;
insert into public.tymio_calendars(id,user_id,name,color) select 'personal-supabase:'||id,id,'Personnel','#5273d8' from auth.users on conflict do nothing;
insert into public.tymio_members(calendar_id,user_id,role) select 'personal-supabase:'||id,id,'owner' from auth.users on conflict do nothing;
insert into public.tymio_subscriptions(user_id) select id from auth.users on conflict do nothing;

alter table public.tymio_profiles enable row level security;
alter table public.tymio_calendars enable row level security;
alter table public.tymio_members enable row level security;
alter table public.tymio_items enable row level security;
alter table public.tymio_history enable row level security;
alter table public.tymio_subscriptions enable row level security;
alter table public.tymio_mailboxes enable row level security;
alter table public.tymio_documents enable row level security;
alter table public.tymio_document_files enable row level security;
alter table public.tymio_ai_usage enable row level security;
revoke all on public.tymio_profiles,public.tymio_calendars,public.tymio_members,public.tymio_items,public.tymio_history,public.tymio_subscriptions,public.tymio_mailboxes,public.tymio_documents,public.tymio_document_files,public.tymio_ai_usage from anon,authenticated;
grant select on public.tymio_profiles,public.tymio_calendars,public.tymio_members,public.tymio_items,public.tymio_history,public.tymio_subscriptions,public.tymio_mailboxes,public.tymio_documents,public.tymio_document_files,public.tymio_ai_usage to authenticated;
create policy profile_read on public.tymio_profiles for select to authenticated using(user_id=(select tymio_private.current_user_id()));
create policy calendar_read on public.tymio_calendars for select to authenticated using(tymio_private.calendar_role(id) is not null);
create policy member_read on public.tymio_members for select to authenticated using(tymio_private.calendar_role(calendar_id) is not null);
create policy item_read on public.tymio_items for select to authenticated using(tymio_private.calendar_role(calendar_id) is not null);
create policy history_read on public.tymio_history for select to authenticated using(user_id=(select tymio_private.current_user_id()) and tymio_private.calendar_role(calendar_id) is not null);
create policy subscription_read on public.tymio_subscriptions for select to authenticated using(user_id=(select tymio_private.current_user_id()));
create policy mailbox_read on public.tymio_mailboxes for select to authenticated using(user_id=(select tymio_private.current_user_id()));
create policy document_read on public.tymio_documents for select to authenticated using(user_id=(select tymio_private.current_user_id()));
create policy document_file_read on public.tymio_document_files for select to authenticated using(exists(select 1 from public.tymio_documents d where d.id=document_id and d.user_id=(select tymio_private.current_user_id()) and not d.deleted));
create policy usage_read on public.tymio_ai_usage for select to authenticated using(user_id=(select tymio_private.current_user_id()));

-- Single transaction per command. Only fixed operations; no arbitrary SQL or caller-supplied user ID.
create function tymio_private.command(action text, body jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
create function public.tymio_command(action text, body jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select tymio_private.command(action,body)$$;
create function tymio_private.state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=tymio_private.current_user_id(); result jsonb;
begin
 if uid is null then raise sqlstate 'PT401' using message='Session expirée. Connectez-vous à nouveau.'; end if;
 select jsonb_build_object(
 'user',jsonb_build_object('id','supabase:'||uid,'name',p.name), 'settings',p.settings,
 'calendars',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'color',c.color,'shared',case when c.shared then 1 else 0 end,'role',m.role,
 'members',(select jsonb_agg(jsonb_build_object('user_id','supabase:'||mm.user_id,'name',pp.name,'role',mm.role)) from public.tymio_members mm join public.tymio_profiles pp on pp.user_id=mm.user_id where mm.calendar_id=c.id)) order by c.shared,c.name)
 from public.tymio_calendars c join public.tymio_members m on m.calendar_id=c.id where m.user_id=uid),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(i.data||jsonb_build_object('id',i.id,'calendarId',i.calendar_id,'version',i.version)) from public.tymio_items i join public.tymio_members m on m.calendar_id=i.calendar_id where m.user_id=uid),'[]'::jsonb),
 'history',coalesce((select jsonb_agg(x) from (select id,label,at,case when undone then 1 else 0 end as undone from public.tymio_history where user_id=uid order by at desc limit 40)x),'[]'::jsonb)
 ) into result from public.tymio_profiles p where p.user_id=uid;
 return result;
end $$;
create function public.tymio_state() returns jsonb language sql stable security invoker set search_path='' as $$select tymio_private.state()$$;

revoke all on all functions in schema tymio_private from public,anon,authenticated;
grant usage on schema tymio_private to authenticated;
grant execute on function tymio_private.current_user_id(),tymio_private.calendar_role(text),tymio_private.command(text,jsonb),tymio_private.state() to authenticated;
revoke all on function public.tymio_command(text,jsonb),public.tymio_state() from public,anon;
grant execute on function public.tymio_command(text,jsonb),public.tymio_state() to authenticated;
grant usage on schema tymio_private to service_role;
grant all on all tables in schema tymio_private to service_role;
grant all on public.tymio_profiles,public.tymio_calendars,public.tymio_members,public.tymio_items,public.tymio_history,public.tymio_subscriptions,public.tymio_mailboxes,public.tymio_documents,public.tymio_document_files,public.tymio_ai_usage to service_role;
-- Private storage is optional; existing R2 objects retain their paths and stay private.
insert into storage.buckets(id,name,public) values('tymio-documents','tymio-documents',false) on conflict(id) do nothing;
create policy tymio_document_storage_read on storage.objects for select to authenticated using(bucket_id='tymio-documents' and (storage.foldername(name))[1]=(select tymio_private.current_user_id())::text);
commit;
