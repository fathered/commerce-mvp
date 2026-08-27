import { Hono } from 'hono'
import { z } from 'zod'
import type { AppBindings, AppEnv } from '../../types'
import type { CatalogRepository } from '../../application/catalog/repository'
import { createSupabaseCatalogRepository } from '../../infrastructure/catalog/supabase-catalog-repository'
import { getProductDetail, listCategories, listProducts } from '../../application/catalog/use-cases'

const listProductsQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

export type CatalogRepositoryFactory = (env: AppBindings) => CatalogRepository

const defaultRepositoryFactory: CatalogRepositoryFactory = (env) =>
  createSupabaseCatalogRepository(env.SUPABASE_URL, env.SUPABASE_ANON_KEY)

/**
 * The repository factory is injected so route behaviour can be tested without a
 * live Supabase instance. Production wiring uses the default Supabase factory.
 */
export function createCatalogRoute(repositoryFactory: CatalogRepositoryFactory = defaultRepositoryFactory) {
  const catalogRoute = new Hono<AppEnv>()

  catalogRoute.get('/categories', async (c) => {
    const categories = await listCategories(repositoryFactory(c.env))

    return c.json({
      data: categories,
      meta: { requestId: c.get('requestId') },
    })
  })

  catalogRoute.get('/products', async (c) => {
    const parsed = listProductsQuerySchema.safeParse(c.req.query())

    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: 'INVALID_REQUEST' as const,
            message: '요청 파라미터가 올바르지 않습니다.',
            requestId: c.get('requestId'),
            details: parsed.error.issues,
          },
        },
        400,
      )
    }

    const result = await listProducts(repositoryFactory(c.env), {
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      ...(parsed.data.categoryId ? { categoryId: parsed.data.categoryId } : {}),
      ...(parsed.data.q ? { q: parsed.data.q } : {}),
    })

    return c.json({
      data: result,
      meta: { requestId: c.get('requestId') },
    })
  })

  catalogRoute.get('/products/:slug', async (c) => {
    const product = await getProductDetail(repositoryFactory(c.env), c.req.param('slug'))

    if (!product) {
      return c.json(
        {
          error: {
            code: 'RESOURCE_NOT_FOUND' as const,
            message: '상품을 찾을 수 없습니다.',
            requestId: c.get('requestId'),
          },
        },
        404,
      )
    }

    return c.json({
      data: product,
      meta: { requestId: c.get('requestId') },
    })
  })

  return catalogRoute
}
