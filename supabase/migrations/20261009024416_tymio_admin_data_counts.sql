begin;
create function public.tymio_admin_data_counts() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'users',(select count(*) from public.tymio_profiles),
 'premium',(select count(*) from public.tymio_subscriptions where plan='premium' and status in ('active','trialing') and period_end>now()),
 'pro',(select count(*) from public.tymio_subscriptions where plan='pro' and status in ('active','trialing') and period_end>now()),
 'trials',(select count(*) from public.tymio_subscriptions where plan in ('premium','pro') and status='trialing' and period_end>now()),
 'documents',(select count(*) from public.tymio_documents where not deleted),
 'storageBytes',(select coalesce(sum(bytes),0) from(select max(f.size) bytes from public.tymio_document_files f join public.tymio_documents d on d.id=f.document_id group by d.user_id,f.sha256)s)
 )
$$;
revoke all on function public.tymio_admin_data_counts() from public,anon,authenticated;
grant execute on function public.tymio_admin_data_counts() to service_role;
commit;
