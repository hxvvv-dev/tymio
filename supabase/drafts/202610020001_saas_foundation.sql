-- Fondation PostgreSQL. À appliquer uniquement sur un nouveau projet Supabase.
-- Les données D1 existantes ne sont ni supprimées ni migrées par ce fichier.
begin;
create schema if not exists tempo_private;
revoke all on schema tempo_private from public, anon, authenticated;

create table public.tempo_profiles (
 user_id uuid primary key references auth.users on delete cascade,
 name text not null default '', settings jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.tempo_calendars (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check(length(name) between 1 and 80), color text not null default '#5273d8', shared boolean not null default false
);
create table public.tempo_members (
 calendar_id uuid references public.tempo_calendars on delete cascade, user_id uuid references auth.users on delete cascade,
 role text not null check(role in ('owner','editor','reader')), primary key(calendar_id,user_id)
);
create index on public.tempo_members(user_id,calendar_id);
create table public.tempo_items (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 calendar_id uuid not null references public.tempo_calendars on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object'), version integer not null default 1 check(version>0), updated_at timestamptz not null default now()
);
create index on public.tempo_items(calendar_id);
create table public.tempo_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 calendar_id uuid not null references public.tempo_calendars on delete cascade, item_id uuid,
 before_data jsonb, after_data jsonb, label text not null, at timestamptz not null default now(), undone boolean not null default false
);
create table public.tempo_subscriptions (
 user_id uuid primary key references auth.users on delete cascade,
 plan text check(plan in ('premium','pro')),
 status text not null default 'inactive', stripe_customer_id text unique, stripe_subscription_id text unique, period_end timestamptz
);
create table public.tempo_mailboxes (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 provider text not null check(provider in ('gmail','outlook')), address text not null,
 consent_at timestamptz not null, scan_from timestamptz, sync_cursor text, connected_at timestamptz not null default now(),
 unique(user_id,provider,address)
);
-- Enveloppes chiffrées seulement. Aucun accès client aux jetons OAuth.
create table tempo_private.mailbox_tokens (
 mailbox_id uuid primary key references public.tempo_mailboxes on delete cascade,
 encrypted_refresh_token bytea not null, key_version integer not null, updated_at timestamptz not null default now()
);
create table public.tempo_documents (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 mailbox_id uuid references public.tempo_mailboxes on delete set null,
 provider_message_id text, provider_attachment_id text, sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 storage_path text not null, title text not null, category text not null default 'a_classer', organization text,
 amount numeric(14,2), currency text, document_date date, due_date date, invoice_number text,
 needs_action boolean not null default false, created_at timestamptz not null default now(),
 unique(user_id,sha256), unique(mailbox_id,provider_message_id,provider_attachment_id),
 check(storage_path like user_id::text || '/%')
);
create index on public.tempo_documents(user_id,document_date);
create table public.tempo_ai_usage (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 request_id text not null unique, model text not null, input_tokens bigint not null default 0 check(input_tokens>=0),
 output_tokens bigint not null default 0 check(output_tokens>=0), cost_micros bigint not null default 0 check(cost_micros>=0),
 created_at timestamptz not null default now()
);

-- Helpers limités à auth.uid(), évitant les politiques récursives de membres.
create function tempo_private.calendar_role(cid uuid) returns text language sql stable security definer set search_path='' as $$
 select role from public.tempo_members where calendar_id=cid and user_id=(select auth.uid())
$$;
create function tempo_private.owns_calendar(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.tempo_calendars where id=cid and user_id=(select auth.uid()))
$$;
revoke all on function tempo_private.calendar_role(uuid), tempo_private.owns_calendar(uuid) from public;
grant usage on schema tempo_private to authenticated;
grant execute on function tempo_private.calendar_role(uuid), tempo_private.owns_calendar(uuid) to authenticated;

create function tempo_private.new_calendar() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.tempo_members(calendar_id,user_id,role) values(new.id,new.user_id,'owner');return new;end $$;
create trigger tempo_calendar_owner after insert on public.tempo_calendars for each row execute function tempo_private.new_calendar();
create function tempo_private.new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.tempo_profiles(user_id,name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''));
 insert into public.tempo_calendars(user_id,name) values(new.id,'Personnel');
 insert into public.tempo_subscriptions(user_id) values(new.id);
 return new;
end $$;
create trigger tempo_user_created after insert on auth.users for each row execute function tempo_private.new_user();
revoke all on function tempo_private.new_calendar(),tempo_private.new_user() from public;

-- L'identité de propriété reste immuable même lorsque le rôle éditeur permet une modification.
create function tempo_private.immutable_owner() returns trigger language plpgsql set search_path='' as $$
begin if new.user_id<>old.user_id then raise exception 'Ownership is immutable';end if;return new;end $$;
create trigger tempo_calendar_identity before update on public.tempo_calendars for each row execute function tempo_private.immutable_owner();
create trigger tempo_item_identity before update on public.tempo_items for each row execute function tempo_private.immutable_owner();

alter table public.tempo_profiles enable row level security;
alter table public.tempo_calendars enable row level security;
alter table public.tempo_members enable row level security;
alter table public.tempo_items enable row level security;
alter table public.tempo_history enable row level security;
alter table public.tempo_subscriptions enable row level security;
alter table public.tempo_mailboxes enable row level security;
alter table public.tempo_documents enable row level security;
alter table public.tempo_ai_usage enable row level security;
alter table tempo_private.mailbox_tokens enable row level security;
revoke all on public.tempo_profiles,public.tempo_calendars,public.tempo_members,public.tempo_items,public.tempo_history,public.tempo_subscriptions,public.tempo_mailboxes,public.tempo_documents,public.tempo_ai_usage from anon,authenticated;
revoke all on tempo_private.mailbox_tokens from anon,authenticated;
grant select on public.tempo_profiles,public.tempo_calendars,public.tempo_members,public.tempo_items,public.tempo_history,public.tempo_subscriptions,public.tempo_mailboxes,public.tempo_documents,public.tempo_ai_usage to authenticated;
grant update(name,settings) on public.tempo_profiles to authenticated;
grant insert,delete on public.tempo_calendars,public.tempo_items to authenticated;
grant update(name,color,shared) on public.tempo_calendars to authenticated;
grant update(data,calendar_id,version,updated_at) on public.tempo_items to authenticated;
grant update(title,category,organization,amount,currency,document_date,due_date,invoice_number,needs_action) on public.tempo_documents to authenticated;

create policy own_profile_read on public.tempo_profiles for select to authenticated using(user_id=(select auth.uid()));
create policy own_profile_update on public.tempo_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy calendar_read on public.tempo_calendars for select to authenticated using(tempo_private.calendar_role(id) is not null);
create policy calendar_create on public.tempo_calendars for insert to authenticated with check(user_id=(select auth.uid()));
create policy calendar_update on public.tempo_calendars for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy calendar_delete on public.tempo_calendars for delete to authenticated using(user_id=(select auth.uid()));
create policy member_read on public.tempo_members for select to authenticated using(tempo_private.calendar_role(calendar_id) is not null);
-- Aucun droit d'écriture membre côté client : invitations validées par un futur RPC serveur.
create policy item_read on public.tempo_items for select to authenticated using(tempo_private.calendar_role(calendar_id) is not null);
create policy item_create on public.tempo_items for insert to authenticated with check(user_id=(select auth.uid()) and tempo_private.calendar_role(calendar_id) in ('owner','editor'));
create policy item_update on public.tempo_items for update to authenticated using(tempo_private.calendar_role(calendar_id) in ('owner','editor')) with check(tempo_private.calendar_role(calendar_id) in ('owner','editor'));
create policy item_delete on public.tempo_items for delete to authenticated using(tempo_private.calendar_role(calendar_id) in ('owner','editor'));
create policy history_read on public.tempo_history for select to authenticated using(user_id=(select auth.uid()) and tempo_private.calendar_role(calendar_id) is not null);
create policy subscription_read on public.tempo_subscriptions for select to authenticated using(user_id=(select auth.uid()));
create policy mailbox_read on public.tempo_mailboxes for select to authenticated using(user_id=(select auth.uid()));
create policy document_read on public.tempo_documents for select to authenticated using(user_id=(select auth.uid()));
create policy document_update on public.tempo_documents for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy usage_read on public.tempo_ai_usage for select to authenticated using(user_id=(select auth.uid()));

grant all on public.tempo_profiles,public.tempo_calendars,public.tempo_members,public.tempo_items,public.tempo_history,public.tempo_subscriptions,public.tempo_mailboxes,public.tempo_documents,public.tempo_ai_usage,tempo_private.mailbox_tokens to service_role;
-- Bucket privé; les chemins sont préfixés par l'UUID utilisateur.
insert into storage.buckets(id,name,public) values('tempo-documents','tempo-documents',false);
create policy tempo_document_storage_read on storage.objects for select to authenticated using(bucket_id='tempo-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
-- Écriture seulement par le serveur de collecte ; pas de bucket public.
commit;
