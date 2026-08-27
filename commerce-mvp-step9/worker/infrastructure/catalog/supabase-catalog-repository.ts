import { createClient } from '@supabase/supabase-js'
import type {
  CategorySummary,
  ProductDetail,
  ProductImage,
  ProductListQuery,
  ProductListResult,
  ProductSummary,
  ProductVariantSummary,
} from '../../../shared/contracts/catalog'
import { priceRangeFromVariants } from '../../domain/catalog/pricing'
import type { CatalogRepository } from '../../application/catalog/repository'

type CategoryRow = {
  category_id: string
  parent_category_id: string | null
  name: string
  slug: string
  display_order: number
}

type ImageRow = {
  url: string
  display_order: number
  is_primary: boolean
}

type VariantRow = {
  variant_id: string
  sku_code: string
  option_name: string | null
  price: number
  is_active: boolean
}

type ProductListRow = {
  product_id: string
  name: string
  slug: string
  product_categories: { category_id: string }[]
  product_images: ImageRow[]
  product_variants: { variant_id: string; price: number; is_active: boolean }[]
}

type ProductDetailRow = {
  product_id: string
  name: string
  slug: string
  description: string | null
  product_categories: { category_id: string }[]
  product_images: ImageRow[]
  product_variants: VariantRow[]
}

function toCategorySummary(row: CategoryRow): CategorySummary {
  return {
    categoryId: row.category_id,
    parentCategoryId: row.parent_category_id,
    name: row.name,
    slug: row.slug,
    displayOrder: row.display_order,
  }
}

function pickPrimaryImageUrl(images: ImageRow[]): string | null {
  const primary = images.find((image) => image.is_primary)
  return primary?.url ?? images[0]?.url ?? null
}

function toProductSummary(row: ProductListRow): ProductSummary {
  const range = priceRangeFromVariants(
    row.product_variants.map((variant) => ({ price: variant.price, isActive: variant.is_active })),
  )

  return {
    productId: row.product_id,
    name: row.name,
    slug: row.slug,
    primaryImageUrl: pickPrimaryImageUrl(row.product_images),
    minPrice: range?.min ?? null,
    maxPrice: range?.max ?? null,
    categoryIds: row.product_categories.map((category) => category.category_id),
    // Only active variants are purchasable, so only those are worth an availability lookup.
    variantIds: row.product_variants.filter((variant) => variant.is_active).map((variant) => variant.variant_id),
  }
}

function toProductImage(row: ImageRow): ProductImage {
  return {
    url: row.url,
    displayOrder: row.display_order,
    isPrimary: row.is_primary,
  }
}

function toVariantSummary(row: VariantRow): ProductVariantSummary {
  return {
    variantId: row.variant_id,
    skuCode: row.sku_code,
    optionName: row.option_name,
    price: row.price,
    isActive: row.is_active,
  }
}

function toProductDetail(row: ProductDetailRow): ProductDetail {
  return {
    productId: row.product_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    images: [...row.product_images].sort((a, b) => a.display_order - b.display_order).map(toProductImage),
    variants: row.product_variants.map(toVariantSummary),
    categoryIds: row.product_categories.map((category) => category.category_id),
  }
}

/**
 * Public storefront catalog repository backed by Supabase.
 * Uses the anon key: RLS enforces the ACTIVE-only, is_active-only visibility rules,
 * this adapter does not duplicate that filtering.
 */
export function createSupabaseCatalogRepository(supabaseUrl: string, supabaseAnonKey: string): CatalogRepository {
  const client = createClient(supabaseUrl, supabaseAnonKey)

  return {
    async listCategories() {
      const { data, error } = await client
        .from('categories')
        .select('category_id, parent_category_id, name, slug, display_order')
        .order('display_order', { ascending: true })
        .returns<CategoryRow[]>()

      if (error) throw new Error(`Failed to list categories: ${error.message}`)

      return data.map(toCategorySummary)
    },

    async listProducts(query: ProductListQuery): Promise<ProductListResult> {
      const offset = (query.page - 1) * query.pageSize
      const categoriesSelector = query.categoryId ? 'product_categories!inner(category_id)' : 'product_categories(category_id)'

      let builder = client
        .from('products')
        .select(
          `product_id, name, slug, ${categoriesSelector}, product_images(url, display_order, is_primary), product_variants(variant_id, price, is_active)`,
          { count: 'exact' },
        )
        .order('created_at', { ascending: false })
        .range(offset, offset + query.pageSize - 1)

      if (query.categoryId) {
        builder = builder.eq('product_categories.category_id', query.categoryId)
      }
      if (query.q) {
        builder = builder.ilike('name', `%${query.q}%`)
      }

      const { data, count, error } = await builder.returns<ProductListRow[]>()

      if (error) throw new Error(`Failed to list products: ${error.message}`)

      return {
        items: data.map(toProductSummary),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: count ?? data.length,
      }
    },

    async getProductBySlug(slug: string): Promise<ProductDetail | null> {
      const { data, error } = await client
        .from('products')
        .select(
          'product_id, name, slug, description, product_categories(category_id), product_images(url, display_order, is_primary), product_variants(variant_id, sku_code, option_name, price, is_active)',
        )
        .eq('slug', slug)
        .maybeSingle()
        .returns<ProductDetailRow>()

      if (error) throw new Error(`Failed to get product by slug: ${error.message}`)
      if (!data) return null

      return toProductDetail(data)
    },
  }
}
