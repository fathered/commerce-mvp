import type { ProductDetail, ProductListQuery, ProductListResult } from '../../../shared/contracts/catalog'
import type { CatalogRepository } from './repository'

export function listCategories(repository: CatalogRepository) {
  return repository.listCategories()
}

export function listProducts(repository: CatalogRepository, query: ProductListQuery): Promise<ProductListResult> {
  return repository.listProducts(query)
}

export function getProductDetail(repository: CatalogRepository, slug: string): Promise<ProductDetail | null> {
  return repository.getProductBySlug(slug)
}
