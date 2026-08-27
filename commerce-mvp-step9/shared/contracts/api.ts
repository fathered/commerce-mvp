export type ApiMeta = {
  requestId: string
}

export type ApiSuccess<T> = {
  data: T
  meta?: ApiMeta
}

export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'AUTHENTICATION_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'RESOURCE_NOT_FOUND'
  | 'INVALID_STATE_TRANSITION'
  | 'OUT_OF_STOCK'
  | 'PRICE_CHANGED'
  | 'POINT_BALANCE_INSUFFICIENT'
  | 'PAYMENT_AMOUNT_MISMATCH'
  | 'PAYMENT_PROVIDER_ERROR'
  | 'PAYMENT_STATE_UNKNOWN'
  | 'REFUND_AMOUNT_EXCEEDED'
  | 'INTERNAL_ERROR'

export type ApiFailure = {
  error: {
    code: ApiErrorCode
    message: string
    requestId: string
    details?: unknown[]
  }
}
