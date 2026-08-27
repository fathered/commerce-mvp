import type { ErrorHandler } from 'hono'
import type { AppEnv } from '../types'

export const errorBoundary: ErrorHandler<AppEnv> = (error, c) => {
  // Do not return stack traces or secrets to the client.
  console.error(
    JSON.stringify({
      level: 'error',
      requestId: c.get('requestId'),
      message: error.message,
    }),
  )

  return c.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: '요청 처리 중 오류가 발생했습니다.',
        requestId: c.get('requestId'),
      },
    },
    500,
  )
}
