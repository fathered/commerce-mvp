import { Hono } from 'hono'
import type { AppEnv } from '../../types'

export const healthRoute = new Hono<AppEnv>()

healthRoute.get('/health', (c) =>
  c.json({
    data: {
      status: 'ok' as const,
      service: 'commerce-mvp-api',
      version: '0.1.0',
    },
    meta: {
      requestId: c.get('requestId'),
    },
  }),
)
