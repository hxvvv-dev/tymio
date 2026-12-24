begin;
create temporary table document_ids(label text,id uuid,session uuid);
insert into document_ids values('a',gen_random_uuid(),gen_random_uuid()),('b',gen_random_uuid(),gen_random_uuid());
grant select on document_ids to authenticated,service_role;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at) select id,id||'@example.invalid',now(),'{"full_name":"Fixture"}',now(),now() from document_ids;
insert into auth.sessions(id,user_id,created_at,updated_at) select session,id,now(),now() from document_ids;
update public.tymio_subscriptions set plan='premium',status='trialing',period_end=now()+interval '7 days' where user_id in(select id from document_ids);
set local role service_role;
do $$declare uid uuid:=(select id from document_ids where label='a');p jsonb;r jsonb;begin
 p:=jsonb_build_object('id','fixture-document-a','providerMessageId','["gmail-box","message-1"]','mailboxId','gmail-box','messageId','message-1','received',now(),'data',jsonb_build_object('subject','Facture test','action','Payer','due',current_date::text),'files',jsonb_build_array(jsonb_build_object('hash',repeat('a',64),'name','facture.pdf','size',10,'mime','application/pdf','storage_path','fixture/a')));
 r:=public.tymio_document_store(uid,p);if r->>'added'<>'1' then raise exception 'import failed';end if;
 r:=public.tymio_document_store(uid,p||'{"id":"fixture-duplicate"}');if r->>'duplicate'<>'1' then raise exception 'duplicate accepted';end if;
 -- Same provider ID in a different mailbox is a separate source.
 r:=public.tymio_document_store(uid,p||'{"id":"fixture-document-other-box","mailboxId":"outlook-box","providerMessageId":"[\"outlook-box\",\"message-1\"]"}');if r->>'added'<>'1' then raise exception 'mailbox collision';end if;
 -- Invalid file metadata must roll back the document in the same transaction.
 begin perform public.tymio_document_store(uid,p||jsonb_build_object('id','fixture-invalid','providerMessageId','invalid','files',jsonb_build_array(jsonb_build_object('hash','bad','name','bad','size',1,'mime','text/plain','storage_path','fixture/bad'))));raise exception 'invalid file accepted';exception when check_violation then null;end;
 if exists(select 1 from public.tymio_documents where id='fixture-invalid') then raise exception 'partial import survived';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from document_ids where label='b';
do $$begin
 if exists(select 1 from public.tymio_documents where id='fixture-document-a') or exists(select 1 from public.tymio_document_files where document_id='fixture-document-a') then raise exception 'document leaked';end if;
 begin perform public.tymio_document_store((select id from document_ids where label='a'),'{}');raise exception 'service RPC exposed';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',session,'role','authenticated')::text,true) from document_ids where label='a';
do $$begin
 if (select count(*) from public.tymio_documents)<>2 then raise exception 'own docs missing';end if;
 perform public.tymio_command('daily_sync',jsonb_build_object('sources',jsonb_build_array(jsonb_build_object('source_kind','document','source_id','fixture-document-a','source_key','document:fixture-document-a','title','Facture test','rank',5,'priority','high'))));
 if not exists(select 1 from public.tymio_daily_entries where source_id='fixture-document-a') then raise exception 'document missing from daily list';end if;
end$$;
reset role;
update public.tymio_documents set deleted=true,data='{}' where id='fixture-document-a';
set local role authenticated;
do $$begin
 if exists(select 1 from public.tymio_document_files where document_id='fixture-document-a') then raise exception 'deleted file visible';end if;
 if exists(select 1 from public.tymio_daily_entries where source_id='fixture-document-a') then raise exception 'deleted document in daily list';end if;
end$$;
reset role;
update public.tymio_subscriptions set period_end=now()-interval '1 second' where user_id=(select id from document_ids where label='a');
set local role service_role;
do $$begin begin perform public.tymio_document_store((select id from document_ids where label='a'),'{}');raise exception 'expired import allowed';exception when sqlstate 'PT402' then null;end;end$$;
reset role;
rollback;
select 'PASS: document atomicity, mailbox dedup, RLS, service permissions, daily integration and expiry; fixtures removed' as result;
