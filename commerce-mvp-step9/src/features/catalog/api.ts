import type { ApiFailure, ApiSuccess } from '../../../shared/contracts/api'
import type {
  CategorySummary,
  ProductDetailWithAvailability,
  ProductListResultWithAvailability,
} from '../../../shared/contracts/catalog'

export type ProductListFilters = {
  categoryId?: string | undefined
  q?: string | undefined
  page?: number
  pageSize?: number
}

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  const body = (await response.json()) as ApiSuccess<T> | ApiFailure

  if (!response.ok || 'error' in body) {
    const message = 'error' in body ? body.error.message : `요청 실패: ${response.status}`
    throw new Error(message)
  }

  return body.data
}

export function fetchCategories(): Promise<CategorySummary[]> {
  return requestJson<CategorySummary[]>('/api/v1/categories')
}

export function fetchProducts(query: ProductListFilters): Promise<ProductListResultWithAvailability> {
  const params = new URLSearchParams()
  if (query.categoryId) params.set('categoryId', query.categoryId)
  if (query.q) params.set('q', query.q)
  params.set('page', String(query.page ?? 1))
  params.set('pageSize', String(query.pageSize ?? 20))

  return requestJson<ProductListResultWithAvailability>(`/api/v1/products?${params.toString()}`)
}

export function fetchProductDetail(slug: string): Promise<ProductDetailWithAvailability> {
  return requestJson<ProductDetailWithAvailability>(`/api/v1/products/${encodeURIComponent(slug)}`)
}
