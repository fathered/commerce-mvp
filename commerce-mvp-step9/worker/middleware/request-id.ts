import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types'

const requestIdPattern = /^[A-Za-z0-9._:-]{8,128}$/

export const requestId: MiddlewareHandler<AppEnv> = async (c, next) => {
  const supplied = c.req.header('X-Request-Id')
  const id = supplied && requestIdPattern.test(supplied) ? supplied : crypto.randomUUID()

  c.set('requestId', id)
  c.header('X-Request-Id', id)

  await next()
}
