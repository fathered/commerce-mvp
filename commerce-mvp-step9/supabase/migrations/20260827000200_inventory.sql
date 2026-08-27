-- Commerce-MVP Step 10 vertical slice: Inventory.
-- Fills the gap the Catalog slice deliberately left (see 20260827000100_catalog.sql).
--
-- Invariants enforced in the database, not in application code:
--   * available_quantity = on_hand_quantity - reserved_quantity, never negative
--   * reservations never exceed available stock
--   * inventory_movements is an append-only ledger; corrections are compensating rows
--
-- Reservation lifecycle: HELD -> CONFIRMED | RELEASED. CONFIRMED and RELEASED are terminal.
--
-- NOT decided here (no value is invented; see docs/00-governance/decision-register.md):
--   * reservation TTL — `expires_at` is supplied by the caller, there is no default
--   * whether the storefront may display exact stock counts — the public read path
--     returns a boolean only (see public.variants_in_stock below)

create table public.inventory (
  variant_id uuid primary key references public.product_variants(variant_id) on delete restrict,
  on_hand_quantity integer not null default 0 check (on_hand_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  available_quantity integer generated always as (on_hand_quantity - reserved_quantity) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Guarantees available_quantity >= 0 without trusting application code.
  constraint inventory_reserved_within_on_hand check (reserved_quantity <= on_hand_quantity)
);

create table public.inventory_reservations (
  reservation_id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(variant_id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'HELD'
    check (status in ('HELD', 'CONFIRMED', 'RELEASED')),
  reference_type text not null
    check (reference_type in ('ORDER', 'CART', 'ADMIN')),
  reference_id uuid,
  -- Reservation commands are idempotent: a replayed command returns the original row.
  idempotency_key text not null unique,
  expires_at timestamptz,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inventory_reservations_settled_state_consistent check (
    (status = 'HELD' and settled_at is null)
    or (status in ('CONFIRMED', 'RELEASED') and settled_at is not null)
  )
);

create index inventory_reservations_variant_id_idx on public.inventory_reservations(variant_id);
create index inventory_reservations_reference_idx
  on public.inventory_reservations(reference_type, reference_id);
create index inventory_reservations_open_idx
  on public.inventory_reservations(expires_at)
  where status = 'HELD';

-- Append-only ledger. Never updated or deleted; mistakes are corrected by inserting
-- a compensating movement.
create table public.inventory_movements (
  movement_id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(variant_id) on delete restrict,
  movement_type text not null
    check (movement_type in ('RECEIPT', 'RESERVE', 'RELEASE', 'CONFIRM', 'ADJUSTMENT')),
  on_hand_delta integer not null default 0,
  reserved_delta integer not null default 0,
  reservation_id uuid references public.inventory_reservations(reservation_id) on delete restrict,
  reference_type text,
  reference_id uuid,
  note text,
  created_at timestamptz not null default now(),
  constraint inventory_movements_has_effect check (on_hand_delta <> 0 or reserved_delta <> 0)
);

create index inventory_movements_variant_id_idx on public.inventory_movements(variant_id);
create index inventory_movements_reservation_id_idx on public.inventory_movements(reservation_id);
create index inventory_movements_created_at_idx on public.inventory_movements(created_at);

create trigger inventory_set_updated_at
before update on public.inventory
for each row
execute function private.set_updated_at();

create trigger inventory_reservations_set_updated_at
before update on public.inventory_reservations
for each row
execute function private.set_updated_at();

-- Enforce the append-only ledger rule at the database level.
create or replace function private.reject_ledger_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception
    'inventory_movements is append-only; insert a compensating movement instead of % ',
    tg_op
    using errcode = 'restrict_violation';
end;
$$;

revoke all on function private.reject_ledger_mutation() from public, anon, authenticated;

create trigger inventory_movements_no_update
before update on public.inventory_movements
for each row
execute function private.reject_ledger_mutation();

create trigger inventory_movements_no_delete
before delete on public.inventory_movements
for each row
execute function private.reject_ledger_mutation();

-- ---------------------------------------------------------------------------
-- Atomic mutation functions (DEC-078: cross-table atomic mutation uses RPC).
--
-- SECURITY DEFINER rationale: these functions must write public.inventory,
-- public.inventory_reservations and public.inventory_movements as one unit while
-- no client role holds write privileges on those tables. Restricting the write
-- path to these functions is what makes the "no unprotected SELECT -> check ->
-- UPDATE" rule enforceable. Each uses an empty search_path and fully
-- schema-qualified references.
--
-- No EXECUTE grant is issued to anon/authenticated in this slice: there is no
-- checkout/order writer yet. The Order slice grants execute to its server-side
-- caller. Until then only the table owner (migrations, pgTAP) can call them.
-- ---------------------------------------------------------------------------

create or replace function private.reserve_inventory(
  p_variant_id uuid,
  p_quantity integer,
  p_idempotency_key text,
  p_reference_type text,
  p_reference_id uuid default null,
  p_expires_at timestamptz default null
)
returns public.inventory_reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.inventory_reservations;
  v_updated integer;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'reservation quantity must be positive, got %', p_quantity
      using errcode = 'check_violation';
  end if;

  -- Idempotency first: a replayed command must not reserve stock twice.
  -- ON CONFLICT DO NOTHING makes the replay check and the insert a single
  -- atomic step, so two concurrent replays cannot both proceed.
  insert into public.inventory_reservations (
    variant_id, quantity, status, reference_type, reference_id, idempotency_key, expires_at
  )
  values (
    p_variant_id, p_quantity, 'HELD', p_reference_type, p_reference_id, p_idempotency_key, p_expires_at
  )
  on conflict (idempotency_key) do nothing
  returning * into v_reservation;

  if v_reservation.reservation_id is null then
    select * into v_reservation
    from public.inventory_reservations
    where idempotency_key = p_idempotency_key;

    return v_reservation;
  end if;

  -- Atomic claim: the availability check lives inside the UPDATE predicate, so
  -- there is no window between checking and reserving.
  update public.inventory
  set reserved_quantity = public.inventory.reserved_quantity + p_quantity
  where public.inventory.variant_id = p_variant_id
    and public.inventory.on_hand_quantity - public.inventory.reserved_quantity >= p_quantity;

  get diagnostics v_updated = row_count;

  if v_updated = 0 then
    -- Raising rolls back the reservation row inserted above.
    raise exception 'insufficient available stock for variant %', p_variant_id
      using errcode = 'check_violation';
  end if;

  insert into public.inventory_movements (
    variant_id, movement_type, reserved_delta, reservation_id, reference_type, reference_id
  )
  values (
    p_variant_id, 'RESERVE', p_quantity, v_reservation.reservation_id, p_reference_type, p_reference_id
  );

  return v_reservation;
end;
$$;

create or replace function private.release_reservation(p_reservation_id uuid)
returns public.inventory_reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.inventory_reservations;
begin
  -- Only a HELD reservation may be released; the predicate makes the transition
  -- check atomic, so a concurrent confirm cannot be overwritten.
  update public.inventory_reservations
  set status = 'RELEASED', settled_at = now()
  where reservation_id = p_reservation_id
    and status = 'HELD'
  returning * into v_reservation;

  if v_reservation.reservation_id is null then
    select * into v_reservation
    from public.inventory_reservations
    where reservation_id = p_reservation_id;

    if v_reservation.reservation_id is null then
      raise exception 'reservation % not found', p_reservation_id
        using errcode = 'no_data_found';
    end if;

    -- Already settled: idempotent replay returns the terminal state unchanged.
    return v_reservation;
  end if;

  update public.inventory
  set reserved_quantity = public.inventory.reserved_quantity - v_reservation.quantity
  where public.inventory.variant_id = v_reservation.variant_id;

  insert into public.inventory_movements (
    variant_id, movement_type, reserved_delta, reservation_id, reference_type, reference_id
  )
  values (
    v_reservation.variant_id, 'RELEASE', -v_reservation.quantity, v_reservation.reservation_id,
    v_reservation.reference_type, v_reservation.reference_id
  );

  return v_reservation;
end;
$$;

create or replace function private.confirm_reservation(p_reservation_id uuid)
returns public.inventory_reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.inventory_reservations;
begin
  update public.inventory_reservations
  set status = 'CONFIRMED', settled_at = now()
  where reservation_id = p_reservation_id
    and status = 'HELD'
  returning * into v_reservation;

  if v_reservation.reservation_id is null then
    select * into v_reservation
    from public.inventory_reservations
    where reservation_id = p_reservation_id;

    if v_reservation.reservation_id is null then
      raise exception 'reservation % not found', p_reservation_id
        using errcode = 'no_data_found';
    end if;

    return v_reservation;
  end if;

  -- Confirmation consumes the held stock: both on-hand and reserved drop.
  update public.inventory
  set on_hand_quantity = public.inventory.on_hand_quantity - v_reservation.quantity,
      reserved_quantity = public.inventory.reserved_quantity - v_reservation.quantity
  where public.inventory.variant_id = v_reservation.variant_id;

  insert into public.inventory_movements (
    variant_id, movement_type, on_hand_delta, reserved_delta, reservation_id,
    reference_type, reference_id
  )
  values (
    v_reservation.variant_id, 'CONFIRM', -v_reservation.quantity, -v_reservation.quantity,
    v_reservation.reservation_id, v_reservation.reference_type, v_reservation.reference_id
  );

  return v_reservation;
end;
$$;

create or replace function private.adjust_on_hand(
  p_variant_id uuid,
  p_on_hand_delta integer,
  p_movement_type text,
  p_note text default null
)
returns public.inventory
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inventory public.inventory;
  v_updated integer;
begin
  if p_movement_type not in ('RECEIPT', 'ADJUSTMENT') then
    raise exception 'on-hand changes must be RECEIPT or ADJUSTMENT, got %', p_movement_type
      using errcode = 'check_violation';
  end if;

  if p_on_hand_delta = 0 then
    raise exception 'on-hand delta must be non-zero'
      using errcode = 'check_violation';
  end if;

  insert into public.inventory (variant_id, on_hand_quantity)
  values (p_variant_id, 0)
  on conflict (variant_id) do nothing;

  -- A negative adjustment must not push on-hand below what is already reserved.
  update public.inventory
  set on_hand_quantity = public.inventory.on_hand_quantity + p_on_hand_delta
  where public.inventory.variant_id = p_variant_id
    and public.inventory.on_hand_quantity + p_on_hand_delta >= public.inventory.reserved_quantity
  returning * into v_inventory;

  get diagnostics v_updated = row_count;

  if v_updated = 0 then
    raise exception 'on-hand adjustment would break the reserved-stock invariant for variant %',
      p_variant_id
      using errcode = 'check_violation';
  end if;

  insert into public.inventory_movements (variant_id, movement_type, on_hand_delta, note)
  values (p_variant_id, p_movement_type, p_on_hand_delta, p_note);

  return v_inventory;
end;
$$;

revoke all on function private.reserve_inventory(uuid, integer, text, text, uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function private.release_reservation(uuid) from public, anon, authenticated;
revoke all on function private.confirm_reservation(uuid) from public, anon, authenticated;
revoke all on function private.adjust_on_hand(uuid, integer, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public read projection.
--
-- SECURITY DEFINER rationale: the storefront needs to know whether a SKU is
-- purchasable, but exact stock counts stay server-side because "may the
-- storefront show remaining stock" is not a decided product question. This
-- function is the only inventory read path granted to client roles and it
-- returns a boolean, never a quantity. Visibility mirrors the Catalog RLS
-- rules: ACTIVE products and active variants only.
-- ---------------------------------------------------------------------------
create or replace function public.variants_in_stock(p_variant_ids uuid[])
returns table (variant_id uuid, in_stock boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.variant_id, coalesce(i.available_quantity, 0) > 0 as in_stock
  from public.product_variants v
  join public.products p on p.product_id = v.product_id
  left join public.inventory i on i.variant_id = v.variant_id
  where v.variant_id = any(p_variant_ids)
    and v.is_active
    and p.status = 'ACTIVE';
$$;

revoke all on function public.variants_in_stock(uuid[]) from public;
grant execute on function public.variants_in_stock(uuid[]) to anon, authenticated;

-- RLS: inventory is server-managed. No client role receives table privileges;
-- the storefront reads availability only through public.variants_in_stock.
alter table public.inventory enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.inventory_movements enable row level security;

revoke all on table public.inventory from anon, authenticated;
revoke all on table public.inventory_reservations from anon, authenticated;
revoke all on table public.inventory_movements from anon, authenticated;

comment on table public.inventory is
  'Per-SKU stock projection. available_quantity is generated; reservations and confirmations must go through the private.* RPCs, never a direct UPDATE.';
comment on table public.inventory_reservations is
  'Idempotent stock holds. idempotency_key makes a replayed reserve command return the original reservation instead of holding stock twice.';
comment on table public.inventory_movements is
  'Append-only inventory ledger. UPDATE and DELETE are rejected by trigger; corrections are compensating rows.';
comment on function public.variants_in_stock(uuid[]) is
  'Public availability projection. Returns purchasable yes/no per variant and never exposes stock counts.';
