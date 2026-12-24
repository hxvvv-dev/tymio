-- Event trigger runs under the DDL owner, never through an authenticated RPC call.
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
