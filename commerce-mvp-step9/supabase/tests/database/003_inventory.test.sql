-- Inventory vertical slice: invariants, atomic reservation, idempotency,
-- append-only ledger and the public availability projection.

begin;

select plan(37);

select has_table('public', 'inventory', 'inventory table exists');
select has_table('public', 'inventory_reservations', 'inventory_reservations table exists');
select has_table('public', 'inventory_movements', 'inventory_movements table exists');

select has_function('private', 'reserve_inventory', 'reserve_inventory exists');
select has_function('private', 'release_reservation', array['uuid'], 'release_reservation exists');
select has_function('private', 'confirm_reservation', array['uuid'], 'confirm_reservation exists');
select has_function('public', 'variants_in_stock', array['uuid[]'], 'variants_in_stock exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.inventory'::regclass),
  'RLS is enabled on public.inventory'
);

-- Inventory is server-managed: no client role may touch the tables directly.
select ok(
  not has_table_privilege('anon', 'public.inventory', 'SELECT'),
  'anon has no direct SELECT on inventory'
);
select ok(
  not has_table_privilege('authenticated', 'public.inventory', 'SELECT'),
  'authenticated has no direct SELECT on inventory'
);
select ok(
  not has_table_privilege('anon', 'public.inventory_movements', 'INSERT'),
  'anon cannot write the inventory ledger'
);

-- Fixtures.
insert into public.products (product_id, name, slug, status)
values ('66666666-6666-4666-8666-666666666666', '재고 테스트 상품', 'inventory-test-product', 'ACTIVE');

insert into public.product_variants (variant_id, product_id, sku_code, option_name, price, is_active)
values
  ('77777777-7777-4777-8777-777777777777', '66666666-6666-4666-8666-666666666666', 'INV-A', 'A', 10000, true),
  ('88888888-8888-4888-8888-888888888888', '66666666-6666-4666-8666-666666666666', 'INV-B', 'B', 10000, true);

select lives_ok(
  $$ select private.adjust_on_hand('77777777-7777-4777-8777-777777777777'::uuid, 10, 'RECEIPT', 'test stock') $$,
  'stock can be received through the ledger RPC'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  10,
  'available_quantity is generated from on hand minus reserved'
);

-- Reservation reduces availability but not on-hand.
select lives_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 4, 'key-reserve-1', 'ORDER') $$,
  'stock can be reserved'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  6,
  'reserving lowers available_quantity'
);

select is(
  (select on_hand_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  10,
  'reserving does not lower on_hand_quantity'
);

-- Idempotency: replaying the same command must not hold stock twice.
select lives_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 4, 'key-reserve-1', 'ORDER') $$,
  'replaying a reserve command with the same idempotency key succeeds'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  6,
  'a replayed reserve command does not reserve stock twice'
);

select is(
  (select count(*)::int from public.inventory_reservations where idempotency_key = 'key-reserve-1'),
  1,
  'a replayed reserve command reuses the original reservation row'
);

-- Overselling must be impossible.
select throws_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 7, 'key-oversell', 'ORDER') $$,
  'insufficient available stock for variant 77777777-7777-4777-8777-777777777777',
  'reserving more than available fails'
);

select is(
  (select count(*)::int from public.inventory_reservations where idempotency_key = 'key-oversell'),
  0,
  'a failed reservation leaves no reservation row behind'
);

select throws_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 0, 'key-zero', 'ORDER') $$,
  'reservation quantity must be positive, got 0',
  'a non-positive reservation quantity is rejected'
);

-- Release returns stock to availability.
select lives_ok(
  $$ select private.release_reservation(
       (select reservation_id from public.inventory_reservations where idempotency_key = 'key-reserve-1')
     ) $$,
  'a held reservation can be released'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  10,
  'releasing returns the held stock to availability'
);

select is(
  (select status from public.inventory_reservations where idempotency_key = 'key-reserve-1'),
  'RELEASED',
  'a released reservation is terminal'
);

-- Releasing twice must not credit stock twice.
select lives_ok(
  $$ select private.release_reservation(
       (select reservation_id from public.inventory_reservations where idempotency_key = 'key-reserve-1')
     ) $$,
  'releasing an already-released reservation is idempotent'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  10,
  'a repeated release does not credit stock twice'
);

-- Confirmation consumes stock permanently.
select lives_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 3, 'key-confirm', 'ORDER') $$,
  'a second reservation can be held'
);

select lives_ok(
  $$ select private.confirm_reservation(
       (select reservation_id from public.inventory_reservations where idempotency_key = 'key-confirm')
     ) $$,
  'a held reservation can be confirmed'
);

select is(
  (select on_hand_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  7,
  'confirming consumes on-hand stock'
);

select is(
  (select available_quantity from public.inventory where variant_id = '77777777-7777-4777-8777-777777777777'),
  7,
  'confirming clears the hold as well as the on-hand quantity'
);

-- The ledger is append-only.
select throws_ok(
  $$ update public.inventory_movements set note = 'tampered' where movement_type = 'RECEIPT' $$,
  'inventory_movements is append-only; insert a compensating movement instead of UPDATE ',
  'the ledger rejects UPDATE'
);

select throws_ok(
  $$ delete from public.inventory_movements where movement_type = 'RECEIPT' $$,
  'inventory_movements is append-only; insert a compensating movement instead of DELETE ',
  'the ledger rejects DELETE'
);

-- An adjustment must never push on-hand below what is already reserved.
select lives_ok(
  $$ select private.reserve_inventory('77777777-7777-4777-8777-777777777777'::uuid, 6, 'key-guard', 'ORDER') $$,
  'stock can be held before the adjustment guard test'
);

select throws_ok(
  $$ select private.adjust_on_hand('77777777-7777-4777-8777-777777777777'::uuid, -5, 'ADJUSTMENT', 'shrinkage') $$,
  'on-hand adjustment would break the reserved-stock invariant for variant 77777777-7777-4777-8777-777777777777',
  'an adjustment cannot drop on-hand below reserved'
);

-- Public availability projection returns booleans and hides unstocked variants.
select is(
  (select in_stock from public.variants_in_stock(array['77777777-7777-4777-8777-777777777777']::uuid[])),
  true,
  'a variant with available stock is reported in stock'
);

select is(
  (select in_stock from public.variants_in_stock(array['88888888-8888-4888-8888-888888888888']::uuid[])),
  false,
  'a variant with no inventory row is reported out of stock, not omitted as unknown'
);

select * from finish();
rollback;
