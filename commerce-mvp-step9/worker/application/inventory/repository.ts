/**
 * Port the application layer depends on. Infrastructure (Supabase) implements
 * this; domain/application code never imports Supabase directly.
 *
 * Only the read projection is exposed in this slice. Reservation commands exist
 * in the database (`private.reserve_inventory` and friends) but have no client
 * caller yet — the Order slice adds the writer port.
 */
export type InventoryRepository = {
  /**
   * Returns the subset of the requested variant ids that are currently
   * purchasable. Variants that are inactive, belong to a non-ACTIVE product, or
   * have no inventory row are simply absent from the result.
   */
  findInStockVariantIds(variantIds: readonly string[]): Promise<string[]>
}
