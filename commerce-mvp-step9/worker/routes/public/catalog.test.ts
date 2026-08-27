import { describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { AppEnv } from '../../types'
import type { CatalogRepository } from '../../application/catalog/repository'
import type { ProductDetail, ProductListQuery, ProductSummary } from '../../../shared/contracts/catalog'
import { requestId } from '../../middleware/request-id'
import { createCatalogRoute } from './catalog'

const tshirt: ProductDetail = {
  productId: '00000000-0000-4000-8001-000000000001',
  name: '베이직 코튼 티셔츠',
  slug: 'basic-cotton-tshirt',
  description: '부드러운 순면 소재입니다.',
  images: [{ url: 'https://example.test/a.png', displayOrder: 1, isPrimary: true }],
  variants: [
    { variantId: 'v1', skuCode: 'BCT-S', optionName: 'S', price: 19000, isActive: true },
    { variantId: 'v2', skuCode: 'BCT-L', optionName: 'L', price: 21000, isActive: true },
  ],
  categoryIds: ['00000000-0000-4000-8000-000000000002'],
}

const tshirtSummary: ProductSummary = {
  productId: tshirt.productId,
  name: tshirt.name,
  slug: tshirt.slug,
  primaryImageUrl: 'https://example.test/a.png',
  minPrice: 19000,
  maxPrice: 21000,
  categoryIds: tshirt.categoryIds,
}

type Calls = { listProducts: ProductListQuery[]; getProductBySlug: string[] }

function createFakeRepository(overrides: Partial<CatalogRepository> = {}) {
  const calls: Calls = { listProducts: [], getProductBySlug: [] }

  const repository: CatalogRepository = {
    listCategories: async () => [
      {
        categoryId: '00000000-0000-4000-8000-000000000002',
        parentCategoryId: null,
        name: '상의',
        slug: 'apparel-tops',
        displayOrder: 1,
      },
    ],
    listProducts: async (query) => {
      calls.listProducts.push(query)
      return { items: [tshirtSummary], page: query.page, pageSize: query.pageSize, totalCount: 1 }
    },
    getProductBySlug: async (slug) => {
      calls.getProductBySlug.push(slug)
      return slug === tshirt.slug ? tshirt : null
    },
    ...overrides,
  }

  return { repository, calls }
}

function createTestApp(repository: CatalogRepository) {
  const app = new Hono<AppEnv>()
  app.use('*', requestId)
  app.route('/api/v1', createCatalogRoute(() => repository))
  return app
}

describe('catalog routes', () => {
  it('returns categories with a request id', async () => {
    const { repository } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/categories')

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.data).toHaveLength(1)
    expect(body.meta.requestId).toEqual(expect.any(String))
  })

  it('applies default pagination when no query parameters are supplied', async () => {
    const { repository, calls } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/products')

    expect(response.status).toBe(200)
    expect(calls.listProducts[0]).toEqual({ page: 1, pageSize: 20 })
  })

  it('forwards category, search and pagination filters to the repository', async () => {
    const { repository, calls } = createFakeRepository()
    const categoryId = '00000000-0000-4000-8000-000000000002'
    const response = await createTestApp(repository).request(
      `/api/v1/products?categoryId=${categoryId}&q=%ED%8B%B0%EC%85%94%EC%B8%A0&page=2&pageSize=5`,
    )

    expect(response.status).toBe(200)
    expect(calls.listProducts[0]).toEqual({ categoryId, q: '티셔츠', page: 2, pageSize: 5 })
  })

  it('rejects a non-uuid categoryId with INVALID_REQUEST', async () => {
    const { repository, calls } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/products?categoryId=not-a-uuid')

    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error.code).toBe('INVALID_REQUEST')
    expect(calls.listProducts).toHaveLength(0)
  })

  it('rejects a pageSize above the allowed maximum', async () => {
    const { repository, calls } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/products?pageSize=500')

    expect(response.status).toBe(400)
    expect(calls.listProducts).toHaveLength(0)
  })

  it('returns product detail for a known slug', async () => {
    const { repository } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/products/basic-cotton-tshirt')

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.data.slug).toBe('basic-cotton-tshirt')
    expect(body.data.variants).toHaveLength(2)
  })

  it('returns RESOURCE_NOT_FOUND for a product the repository does not expose', async () => {
    const { repository } = createFakeRepository()
    const response = await createTestApp(repository).request('/api/v1/products/winter-hoodie-zipup')

    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error.code).toBe('RESOURCE_NOT_FOUND')
  })

  it('does not leak repository failure details to the client', async () => {
    const { repository } = createFakeRepository({
      listCategories: async () => {
        throw new Error('postgres connection string leaked here')
      },
    })
    const app = createTestApp(repository)
    app.onError((_error, c) =>
      c.json({ error: { code: 'INTERNAL_ERROR', message: '요청 처리 중 오류가 발생했습니다.' } }, 500),
    )

    const response = await app.request('/api/v1/categories')
    const raw = await response.text()

    expect(response.status).toBe(500)
    expect(raw).not.toContain('postgres connection string leaked here')
  })
})
