import { describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { AppEnv } from '../../types'
import type { CatalogRepository } from '../../application/catalog/repository'
import type { InventoryRepository } from '../../application/inventory/repository'
import type { ProductDetail, ProductListQuery, ProductSummary } from '../../../shared/contracts/catalog'
import { requestId } from '../../middleware/request-id'
import { createCatalogRoute } from './catalog'

const IN_STOCK = 'v-in-stock'
const OUT_OF_STOCK = 'v-out-of-stock'
const INACTIVE = 'v-inactive'

const tshirt: ProductDetail = {
  productId: '00000000-0000-4000-8001-000000000001',
  name: '베이직 코튼 티셔츠',
  slug: 'basic-cotton-tshirt',
  description: '부드러운 순면 소재입니다.',
  images: [{ url: 'https://example.test/a.png', displayOrder: 1, isPrimary: true }],
  variants: [
    { variantId: IN_STOCK, skuCode: 'BCT-S', optionName: 'S', price: 19000, isActive: true },
    { variantId: OUT_OF_STOCK, skuCode: 'BCT-L', optionName: 'L', price: 21000, isActive: true },
    { variantId: INACTIVE, skuCode: 'BCT-X', optionName: 'X', price: 21000, isActive: false },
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
  variantIds: [IN_STOCK, OUT_OF_STOCK],
}

type Calls = {
  listProducts: ProductListQuery[]
  getProductBySlug: string[]
  findInStockVariantIds: string[][]
}

function createFakes(options: {
  catalog?: Partial<CatalogRepository>
  inStock?: string[]
  listItems?: ProductSummary[]
} = {}) {
  const calls: Calls = { listProducts: [], getProductBySlug: [], findInStockVariantIds: [] }
  const inStock = new Set(options.inStock ?? [IN_STOCK])
  const listItems = options.listItems ?? [tshirtSummary]

  const catalog: CatalogRepository = {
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
      return { items: listItems, page: query.page, pageSize: query.pageSize, totalCount: listItems.length }
    },
    getProductBySlug: async (slug) => {
      calls.getProductBySlug.push(slug)
      return slug === tshirt.slug ? tshirt : null
    },
    ...options.catalog,
  }

  const inventory: InventoryRepository = {
    findInStockVariantIds: async (variantIds) => {
      calls.findInStockVariantIds.push([...variantIds])
      return variantIds.filter((variantId) => inStock.has(variantId))
    },
  }

  return { catalog, inventory, calls }
}

function createTestApp(catalog: CatalogRepository, inventory: InventoryRepository) {
  const app = new Hono<AppEnv>()
  app.use('*', requestId)
  app.route('/api/v1', createCatalogRoute(() => ({ catalog, inventory })))
  return app
}

describe('catalog routes', () => {
  it('returns categories with a request id', async () => {
    const { catalog, inventory } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/categories')

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.data).toHaveLength(1)
    expect(body.meta.requestId).toEqual(expect.any(String))
  })

  it('applies default pagination when no query parameters are supplied', async () => {
    const { catalog, inventory, calls } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products')

    expect(response.status).toBe(200)
    expect(calls.listProducts[0]).toEqual({ page: 1, pageSize: 20 })
  })

  it('forwards category, search and pagination filters to the repository', async () => {
    const { catalog, inventory, calls } = createFakes()
    const categoryId = '00000000-0000-4000-8000-000000000002'
    const response = await createTestApp(catalog, inventory).request(
      `/api/v1/products?categoryId=${categoryId}&q=%ED%8B%B0%EC%85%94%EC%B8%A0&page=2&pageSize=5`,
    )

    expect(response.status).toBe(200)
    expect(calls.listProducts[0]).toEqual({ categoryId, q: '티셔츠', page: 2, pageSize: 5 })
  })

  it('rejects a non-uuid categoryId with INVALID_REQUEST', async () => {
    const { catalog, inventory, calls } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products?categoryId=not-a-uuid')

    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error.code).toBe('INVALID_REQUEST')
    expect(calls.listProducts).toHaveLength(0)
  })

  it('rejects a pageSize above the allowed maximum', async () => {
    const { catalog, inventory, calls } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products?pageSize=500')

    expect(response.status).toBe(400)
    expect(calls.listProducts).toHaveLength(0)
  })

  it('returns product detail for a known slug', async () => {
    const { catalog, inventory } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products/basic-cotton-tshirt')

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.data.slug).toBe('basic-cotton-tshirt')
    expect(body.data.variants).toHaveLength(3)
  })

  it('returns RESOURCE_NOT_FOUND for a product the repository does not expose', async () => {
    const { catalog, inventory } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products/winter-hoodie-zipup')

    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error.code).toBe('RESOURCE_NOT_FOUND')
  })

  it('does not leak repository failure details to the client', async () => {
    const { catalog, inventory } = createFakes({
      catalog: {
        listCategories: async () => {
          throw new Error('postgres connection string leaked here')
        },
      },
    })
    const app = createTestApp(catalog, inventory)
    app.onError((_error, c) =>
      c.json({ error: { code: 'INTERNAL_ERROR', message: '요청 처리 중 오류가 발생했습니다.' } }, 500),
    )

    const response = await app.request('/api/v1/categories')
    const raw = await response.text()

    expect(response.status).toBe(500)
    expect(raw).not.toContain('postgres connection string leaked here')
  })
})

describe('catalog availability', () => {
  it('marks each variant in product detail with its stock status', async () => {
    const { catalog, inventory } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products/basic-cotton-tshirt')
    const body = await response.json()

    const byId = Object.fromEntries(
      body.data.variants.map((variant: { variantId: string; inStock: boolean }) => [
        variant.variantId,
        variant.inStock,
      ]),
    )

    expect(byId[IN_STOCK]).toBe(true)
    expect(byId[OUT_OF_STOCK]).toBe(false)
  })

  it('never marks an inactive variant purchasable', async () => {
    // Even if the availability projection were to return it, an inactive variant
    // must not be sellable.
    const { catalog, inventory } = createFakes({ inStock: [IN_STOCK, INACTIVE] })
    const response = await createTestApp(catalog, inventory).request('/api/v1/products/basic-cotton-tshirt')
    const body = await response.json()

    const inactive = body.data.variants.find(
      (variant: { variantId: string }) => variant.variantId === INACTIVE,
    )
    expect(inactive.inStock).toBe(false)
  })

  it('only asks the inventory projection about active variants', async () => {
    const { catalog, inventory, calls } = createFakes()
    await createTestApp(catalog, inventory).request('/api/v1/products/basic-cotton-tshirt')

    expect(calls.findInStockVariantIds[0]).toEqual([IN_STOCK, OUT_OF_STOCK])
  })

  it('reports a list product in stock when any of its variants is purchasable', async () => {
    const { catalog, inventory } = createFakes()
    const response = await createTestApp(catalog, inventory).request('/api/v1/products')
    const body = await response.json()

    expect(body.data.items[0].inStock).toBe(true)
  })

  it('reports a list product out of stock when every variant is unavailable', async () => {
    const { catalog, inventory } = createFakes({ inStock: [] })
    const response = await createTestApp(catalog, inventory).request('/api/v1/products')
    const body = await response.json()

    expect(body.data.items[0].inStock).toBe(false)
  })

  it('treats a variant missing from the availability projection as out of stock', async () => {
    // The projection omits variants whose product is not ACTIVE or which have no
    // inventory row. Unknown must never mean sellable.
    const { catalog, inventory } = createFakes({ inStock: ['some-other-variant'] })
    const response = await createTestApp(catalog, inventory).request('/api/v1/products')
    const body = await response.json()

    expect(body.data.items[0].inStock).toBe(false)
  })

  it('batches the availability lookup into a single call for the whole page', async () => {
    const second: ProductSummary = { ...tshirtSummary, productId: 'p2', slug: 'second', variantIds: ['v-2'] }
    const { catalog, inventory, calls } = createFakes({ listItems: [tshirtSummary, second] })

    await createTestApp(catalog, inventory).request('/api/v1/products')

    expect(calls.findInStockVariantIds).toHaveLength(1)
    expect(calls.findInStockVariantIds[0]).toEqual([IN_STOCK, OUT_OF_STOCK, 'v-2'])
  })
})
