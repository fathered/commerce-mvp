begin;

select plan(12);

select has_schema('private', 'private schema exists');
select has_table('public', 'users', 'users table exists');
select has_table('public', 'roles', 'roles table exists');
select has_table('public', 'user_roles', 'user_roles table exists');

select col_is_pk('public', 'users', 'user_id', 'users.user_id is primary key');
select has_column('public', 'users', 'auth_user_id', 'users.auth_user_id exists');
select has_function('private', 'current_commerce_user_id', array[]::text[], 'current commerce user helper exists');
select has_function('private', 'has_role', array['text'], 'role helper exists');
select has_trigger('public', 'users', 'users_set_updated_at', 'updated_at trigger exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.users'::regclass),
  'RLS is enabled on public.users'
);

select ok(
  (select count(*) = 2 from pg_policies where schemaname = 'public' and tablename = 'users'),
  'public.users has exactly two explicit policies'
);

select ok(
  not has_table_privilege('authenticated', 'public.roles', 'SELECT'),
  'authenticated has no direct SELECT on roles'
);

select * from finish();
rollback;
