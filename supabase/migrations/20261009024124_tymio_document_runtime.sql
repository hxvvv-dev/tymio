begin;
-- Mailbox OAuth jobs remain in D1. A namespaced provider_message_id identifies
-- each source mailbox/message pair; metadata and file references live in PG.
create function public.tymio_document_store(owner_id uuid,payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare inserted_id text; f jsonb;
begin
 if not exists(select 1 from public.tymio_profiles p join public.tymio_subscriptions s on s.user_id=p.user_id where p.user_id=owner_id and p.deletion_requested_at is null and s.plan in ('premium','pro') and s.status in ('active','trialing') and s.period_end>now()) then raise sqlstate 'PT402' using message='Abonnement requis.';end if;
 if jsonb_typeof(payload->'files') is distinct from 'array' or jsonb_array_length(payload->'files')>20 or jsonb_typeof(payload->'data') is distinct from 'object' then raise sqlstate 'PT400' using message='Document invalide.';end if;
 insert into public.tymio_documents(id,user_id,provider_message_id,received_at,data)
 values(payload->>'id',owner_id,payload->>'providerMessageId',(payload->>'received')::timestamptz,(payload->'data')||jsonb_build_object('mailboxId',payload->>'mailboxId','messageId',payload->>'messageId'))
 on conflict(user_id,provider_message_id) where mailbox_id is null do nothing returning id into inserted_id;
 if inserted_id is null then return '{"added":0,"duplicate":1,"ignored":0}';end if;
 for f in select value from jsonb_array_elements(payload->'files') loop
  insert into public.tymio_document_files(document_id,sha256,name,size,mime,storage_path) values(inserted_id,f->>'hash',f->>'name',(f->>'size')::bigint,f->>'mime',f->>'storage_path');
 end loop;
 return '{"added":1,"duplicate":0,"ignored":0}';
end$$;
revoke all on function public.tymio_document_store(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tymio_document_store(uuid,jsonb) to service_role;
commit;
