/**
 * Public availability contract.
 *
 * Deliberately boolean-only: whether the storefront may display exact remaining
 * stock is not a decided product question, so the API does not expose counts.
 * See supabase/migrations/20260827000200_inventory.sql.
 */
export type VariantAvailability = {
  variantId: string
  inStock: boolean
}
