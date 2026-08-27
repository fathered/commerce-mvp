#!/usr/bin/env bash
#
# Concurrency evidence for the Inventory slice.
#
# pgTAP runs in a single session, so it cannot prove that the atomic claim in
# private.reserve_inventory actually holds under contention. This script races two
# real connections for stock only one of them can have, and fails if both win or
# if availability ever goes negative.
#
# Usage:
#   scripts/verify-inventory-concurrency.sh [PSQL_CONNECTION_ARGS...]
#
# Defaults to the local Supabase database started by `pnpm supabase:start`.

set -euo pipefail

PSQL_ARGS=("$@")
if [ ${#PSQL_ARGS[@]} -eq 0 ]; then
  PSQL_ARGS=(--host 127.0.0.1 --port 54322 --username postgres --dbname postgres)
fi

psql_q() { psql "${PSQL_ARGS[@]}" --quiet --no-align --tuples-only "$@"; }

PRODUCT_ID='99999999-9999-4999-8999-999999999999'
VARIANT_ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
STOCK=5
EACH=3
RUN_ID="conc-$(date +%s)-$$"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

echo "Seeding concurrency fixture (${STOCK} on hand)..."
psql_q --set ON_ERROR_STOP=1 <<SQL
-- DRAFT on purpose: reservation RPCs do not care about product status, and this
-- keeps the fixture out of the storefront on a shared dev database.
insert into public.products (product_id, name, slug, status)
values ('${PRODUCT_ID}', 'Inventory concurrency fixture', 'inventory-concurrency-fixture', 'DRAFT')
on conflict (product_id) do nothing;

insert into public.product_variants (variant_id, product_id, sku_code, price, is_active)
values ('${VARIANT_ID}', '${PRODUCT_ID}', 'CONCURRENCY-FIXTURE', 1000, true)
on conflict (variant_id) do nothing;

insert into public.inventory (variant_id, on_hand_quantity)
values ('${VARIANT_ID}', 0)
on conflict (variant_id) do nothing;
SQL

CURRENT_AVAILABLE=$(psql_q --command \
  "select available_quantity from public.inventory where variant_id = '${VARIANT_ID}';" | tr -d '[:space:]')

if [ "${CURRENT_AVAILABLE}" -lt "${STOCK}" ]; then
  psql_q --set ON_ERROR_STOP=1 --command \
    "select private.adjust_on_hand('${VARIANT_ID}'::uuid, $((STOCK - CURRENT_AVAILABLE)), 'RECEIPT', 'concurrency fixture');" \
    > /dev/null
fi

echo "Racing two reservations of ${EACH} for ${STOCK} available stock..."
for session in 1 2; do
  (
    psql "${PSQL_ARGS[@]}" --quiet --no-align --tuples-only --command \
      "select private.reserve_inventory('${VARIANT_ID}'::uuid, ${EACH}, '${RUN_ID}-${session}', 'ORDER');" \
      > "${WORK_DIR}/session-${session}.out" 2>&1
  ) &
done
wait || true

winners=0
for session in 1 2; do
  if grep -q 'insufficient available stock' "${WORK_DIR}/session-${session}.out"; then
    echo "  session ${session}: refused (insufficient stock)"
  else
    echo "  session ${session}: reserved"
    winners=$((winners + 1))
  fi
done

read -r on_hand reserved available <<< "$(psql_q --command \
  "select on_hand_quantity, reserved_quantity, available_quantity from public.inventory where variant_id = '${VARIANT_ID}';" \
  | tr '|' ' ')"

echo "Final stock: on_hand=${on_hand} reserved=${reserved} available=${available}"

status=0
if [ "${winners}" -ne 1 ]; then
  echo "FAIL: expected exactly 1 reservation to succeed, got ${winners}" >&2
  status=1
fi
if [ "${available}" -lt 0 ]; then
  echo "FAIL: availability went negative (${available})" >&2
  status=1
fi
if [ "${reserved}" -gt "${on_hand}" ]; then
  echo "FAIL: reserved (${reserved}) exceeds on hand (${on_hand})" >&2
  status=1
fi

# Leave no reservations behind for a rerun.
psql_q --command \
  "select private.release_reservation(reservation_id)
     from public.inventory_reservations
    where idempotency_key like '${RUN_ID}-%' and status = 'HELD';" > /dev/null

if [ "${status}" -eq 0 ]; then
  echo "OK: concurrent reservations cannot oversell."
fi

exit "${status}"
