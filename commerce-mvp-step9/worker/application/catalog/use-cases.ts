import type {
  CategorySummary,
  ProductDetailWithAvailability,
  ProductListQuery,
  ProductListResultWithAvailability,
} from '../../../shared/contracts/catalog'
import { toAvailabilityMap } from '../../domain/inventory/availability'
import type { InventoryRepository } from '../inventory/repository'
import type { CatalogRepository } from './repository'

export function listCategories(repository: CatalogRepository): Promise<CategorySummary[]> {
  return repository.listCategories()
}

/**
 * Catalog listing enriched with availability.
 *
 * Availability is read in one batched call for the whole page rather than per
 * product. A product is purchasable when at least one of its active variants is.
 */
export async function listProducts(
  catalog: CatalogRepository,
  inventory: InventoryRepository,
  query: ProductListQuery,
): Promise<ProductListResultWithAvailability> {
  const result = await catalog.listProducts(query)

  const variantIds = result.items.flatMap((item) => item.variantIds)
  const inStockVariantIds = await inventory.findInStockVariantIds(variantIds)
  const availability = toAvailabilityMap(variantIds, inStockVariantIds)

  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      inStock: item.variantIds.some((variantId) => availability.get(variantId) === true),
    })),
  }
}

export async function getProductDetail(
  catalog: CatalogRepository,
  inventory: InventoryRepository,
  slug: string,
): Promise<ProductDetailWithAvailability | null> {
  const product = await catalog.getProductBySlug(slug)

  if (!product) {
    return null
  }

  const activeVariantIds = product.variants.filter((variant) => variant.isActive).map((variant) => variant.variantId)
  const inStockVariantIds = await inventory.findInStockVariantIds(activeVariantIds)
  const availability = toAvailabilityMap(activeVariantIds, inStockVariantIds)

  return {
    ...product,
    variants: product.variants.map((variant) => ({
      ...variant,
      // An inactive variant is never purchasable, regardless of stock on hand.
      inStock: variant.isActive && availability.get(variant.variantId) === true,
    })),
  }
}
