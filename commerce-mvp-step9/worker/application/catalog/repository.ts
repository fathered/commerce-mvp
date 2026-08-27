import type {
  CategorySummary,
  ProductDetail,
  ProductListQuery,
  ProductListResult,
} from '../../../shared/contracts/catalog'

/**
 * Port the application layer depends on. Infrastructure (Supabase) implements
 * this; domain/application code never imports Supabase directly.
 */
export type CatalogRepository = {
  listCategories(): Promise<CategorySummary[]>
  listProducts(query: ProductListQuery): Promise<ProductListResult>
  getProductBySlug(slug: string): Promise<ProductDetail | null>
}
