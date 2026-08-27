import { describe, expect, it } from 'vitest'
import { canTransitionOrder } from './state-machine'

describe('order state machine', () => {
  it('allows PENDING_PAYMENT -> PAID', () => {
    expect(canTransitionOrder('PENDING_PAYMENT', 'PAID')).toBe(true)
  })

  it('forbids CANCELLED -> PAID', () => {
    expect(canTransitionOrder('CANCELLED', 'PAID')).toBe(false)
  })

  it('forbids COMPLETED -> PENDING_PAYMENT', () => {
    expect(canTransitionOrder('COMPLETED', 'PENDING_PAYMENT')).toBe(false)
  })
})
