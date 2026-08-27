/**
 * Pure inventory rules. The database is the authority for stock levels; these
 * helpers describe the rules the application layer applies on top of what it
 * reads back, and they must never be used to decide a mutation on their own
 * (a reservation is only ever claimed by the atomic RPC).
 */

export type StockLevel = {
  onHand: number
  reserved: number
}

export class NegativeAvailabilityError extends Error {
  constructor(level: StockLevel) {
    super(`Invalid stock level: reserved ${level.reserved} exceeds on hand ${level.onHand}`)
    this.name = 'NegativeAvailabilityError'
  }
}

/**
 * Availability is on-hand minus reserved. A level whose reserved quantity exceeds
 * on-hand is not "zero available", it is corrupt: the database constraint
 * `inventory_reserved_within_on_hand` should have made it unreachable, so surface
 * it instead of silently clamping.
 */
export function availableQuantity(level: StockLevel): number {
  if (level.reserved > level.onHand) {
    throw new NegativeAvailabilityError(level)
  }

  return level.onHand - level.reserved
}

export function isPurchasable(level: StockLevel): boolean {
  return availableQuantity(level) > 0
}

/**
 * Whether a requested quantity can be reserved. This is advisory only — it
 * answers "should we even try", never "the reservation succeeded". The atomic
 * claim in `private.reserve_inventory` is the only authority.
 */
export function canReserve(level: StockLevel, requested: number): boolean {
  if (!Number.isInteger(requested) || requested <= 0) {
    return false
  }

  return availableQuantity(level) >= requested
}

/**
 * Marks each requested variant as purchasable or not. Variants the read
 * projection did not return are absent for a reason the storefront must treat
 * as not purchasable: the variant is inactive, its product is not ACTIVE, or it
 * has no inventory row. Defaulting the unknown case to `false` keeps an
 * unknown-stock SKU out of a cart rather than overselling it.
 */
export function toAvailabilityMap(
  requestedVariantIds: readonly string[],
  inStockVariantIds: readonly string[],
): Map<string, boolean> {
  const inStock = new Set(inStockVariantIds)

  return new Map(requestedVariantIds.map((variantId) => [variantId, inStock.has(variantId)]))
}
