-- pg_net has no requests/jobs yet; recreate in the non-exposed extensions schema.
-- Do not use CASCADE: stop if any unexpected dependency exists.
drop extension pg_net;
create extension pg_net with schema extensions;
revoke usage on schema net from public, anon, authenticated;
revoke all on all functions in schema net from public, anon, authenticated;
