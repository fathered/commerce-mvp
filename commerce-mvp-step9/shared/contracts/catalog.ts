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
