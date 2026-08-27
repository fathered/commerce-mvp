-- Catalog vertical slice: schema shape, storefront visibility (RLS) and write protection.
-- NOTE: not yet executed in CI or locally at the time of writing (see docs/09-test/RTM.md).

begin;

select plan(18);

select has_table('public', 'categories', 'categories table exists');
select has_table('public', 'products', 'products table exists');
select has_table('public', 'product_categories', 'product_categories table exists');
select has_table('public', 'product_images', 'product_images table exists');
select has_table('public', 'product_variants', 'product_variants table exists');

-- Money is integer KRW, never floating point.
select col_type_is('public', 'product_variants', 'price', 'integer', 'variant price is integer KRW');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.products'::regclass),
  'RLS is enabled on public.products'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.product_variants'::regclass),
  'RLS is enabled on public.product_variants'
);

-- Seed fixtures. Fictional data only.
insert into public.products (product_id, name, slug, description, status)
values
  ('11111111-1111-4111-8111-111111111111', 'RLS 활성 상품', 'rls-active-product', null, 'ACTIVE'),
  ('22222222-2222-4222-8222-222222222222', 'RLS 초안 상품', 'rls-draft-product', null, 'DRAFT');

insert into public.product_variants (variant_id, product_id, sku_code, option_name, price, is_active)
values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'RLS-ACTIVE', 'A', 10000, true),
  ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'RLS-INACTIVE', 'B', 10000, false),
  ('55555555-5555-4555-8555-555555555555', '22222222-2222-4222-8222-222222222222', 'RLS-DRAFT', 'C', 10000, true);

set local role anon;

select is(
  (select count(*)::int from public.products where product_id = '11111111-1111-4111-8111-111111111111'),
  1,
  'anon can read an ACTIVE product'
);

select is(
  (select count(*)::int from public.products where product_id = '22222222-2222-4222-8222-222222222222'),
  0,
  'anon cannot read a DRAFT product'
);

select is(
  (select count(*)::int from public.product_variants where variant_id = '33333333-3333-4333-8333-333333333333'),
  1,
  'anon can read an active variant of an ACTIVE product'
);

select is(
  (select count(*)::int from public.product_variants where variant_id = '44444444-4444-4444-8444-444444444444'),
  0,
  'anon cannot read an inactive variant'
);

select is(
  (select count(*)::int from public.product_variants where variant_id = '55555555-5555-4555-8555-555555555555'),
  0,
  'anon cannot read a variant belonging to a non-ACTIVE product'
);

-- This slice ships no writer API, so no write privilege may exist for client roles.
select ok(
  not has_table_privilege('anon', 'public.products', 'INSERT'),
  'anon has no INSERT privilege on products'
);
select ok(
  not has_table_privilege('anon', 'public.products', 'UPDATE'),
  'anon has no UPDATE privilege on products'
);
select ok(
  not has_table_privilege('anon', 'public.product_variants', 'UPDATE'),
  'anon has no UPDATE privilege on product_variants'
);
select ok(
  not has_table_privilege('authenticated', 'public.product_variants', 'UPDATE'),
  'authenticated has no UPDATE privilege on product_variants'
);

reset role;

select ok(
  (select count(*)::int from public.products where product_id = '22222222-2222-4222-8222-222222222222') = 1,
  'the DRAFT product is present in the table and was only hidden by RLS'
);

select * from finish();
rollback;
