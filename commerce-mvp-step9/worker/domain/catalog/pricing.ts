export type VariantPriceInput = {
  price: number
  isActive: boolean
}

export type PriceRange = {
  min: number
  max: number
}

/**
 * Server-authoritative price range across a product's active SKUs only.
 * Returns null when a product currently has zero active variants.
 */
export function priceRangeFromVariants(variants: readonly VariantPriceInput[]): PriceRange | null {
  const activePrices = variants.filter((variant) => variant.isActive).map((variant) => variant.price)

  if (activePrices.length === 0) {
    return null
  }

  return {
    min: Math.min(...activePrices),
    max: Math.max(...activePrices),
  }
}
