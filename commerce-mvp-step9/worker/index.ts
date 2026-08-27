import { Hono } from 'hono'
import type { AppEnv } from './types'
import { requestId } from './middleware/request-id'
import { errorBoundary } from './middleware/errors'
import { healthRoute } from './routes/public/health'
import { createCatalogRoute } from './routes/public/catalog'

const app = new Hono<AppEnv>()

app.use('*', requestId)
app.onError(errorBoundary)

app.route('/api/v1', healthRoute)
app.route('/api/v1', createCatalogRoute())

app.notFound((c) =>
  c.json(
    {
      error: {
        code: 'RESOURCE_NOT_FOUND',
        message: '요청한 API 리소스를 찾을 수 없습니다.',
        requestId: c.get('requestId'),
      },
    },
    404,
  ),
)

export default app
