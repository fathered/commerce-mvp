import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../../types'
import { createSupabaseCatalogRepository } from '../../infrastructure/catalog/supabase-catalog-repository'
import { getProductDetail, listCategories, listProducts } from '../../application/catalog/use-cases'

export const catalogRoute = new Hono<AppEnv>()

const listProductsQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

catalogRoute.get('/categories', async (c) => {
  const repository = createSupabaseCatalogRepository(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY)
  const categories = await listCategories(repository)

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

  const repository = createSupabaseCatalogRepository(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY)
  const result = await listProducts(repository, {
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
  const slug = c.req.param('slug')
  const repository = createSupabaseCatalogRepository(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY)
  const product = await getProductDetail(repository, slug)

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
