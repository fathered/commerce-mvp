export const productStatuses = ['DRAFT', 'ACTIVE', 'INACTIVE', 'DISCONTINUED'] as const

export type ProductStatus = (typeof productStatuses)[number]

export type CategorySummary = {
  categoryId: string
  parentCategoryId: string | null
  name: string
  slug: string
  displayOrder: number
}

export type ProductImage = {
  url: string
  displayOrder: number
  isPrimary: boolean
}

export type ProductVariantSummary = {
  variantId: string
  skuCode: string
  optionName: string | null
  price: number
  isActive: boolean
}

export type ProductSummary = {
  productId: string
  name: string
  slug: string
  primaryImageUrl: string | null
  minPrice: number | null
  maxPrice: number | null
  categoryIds: string[]
  variantIds: string[]
}

export type ProductDetail = {
  productId: string
  name: string
  slug: string
  description: string | null
  images: ProductImage[]
  variants: ProductVariantSummary[]
  categoryIds: string[]
}

export type ProductListQuery = {
  categoryId?: string
  q?: string
  page: number
  pageSize: number
}

export type ProductListResult = {
  items: ProductSummary[]
  page: number
  pageSize: number
  totalCount: number
}

/**
 * Catalog data enriched with the Inventory slice's availability projection.
 * Availability is a separate concern from the catalog record, so it is layered
 * on by the application use case rather than produced by the catalog repository.
 *
 * `inStock` is boolean by design — see shared/contracts/inventory.ts.
 */
export type ProductVariantWithAvailability = ProductVariantSummary & {
  inStock: boolean
}

/** `inStock` is true when at least one variant of the product is purchasable. */
export type ProductSummaryWithAvailability = ProductSummary & {
  inStock: boolean
}

export type ProductDetailWithAvailability = Omit<ProductDetail, 'variants'> & {
  variants: ProductVariantWithAvailability[]
}

export type ProductListResultWithAvailability = Omit<ProductListResult, 'items'> & {
  items: ProductSummaryWithAvailability[]
}
