import { describe, expect, it } from 'vitest'
import { priceRangeFromVariants } from './pricing'

describe('priceRangeFromVariants', () => {
  it('returns min/max across active variants only', () => {
    const result = priceRangeFromVariants([
      { price: 19000, isActive: true },
      { price: 21000, isActive: true },
      { price: 9000, isActive: false },
    ])

    expect(result).toEqual({ min: 19000, max: 21000 })
  })

  it('returns null when there are no active variants', () => {
    const result = priceRangeFromVariants([{ price: 79000, isActive: false }])

    expect(result).toBeNull()
  })

  it('returns null for an empty variant list', () => {
    expect(priceRangeFromVariants([])).toBeNull()
  })

  it('collapses to a single value when only one active variant exists', () => {
    const result = priceRangeFromVariants([{ price: 49000, isActive: true }])

    expect(result).toEqual({ min: 49000, max: 49000 })
  })
})
