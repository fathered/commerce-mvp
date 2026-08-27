import { describe, expect, it } from 'vitest'
import {
  NegativeAvailabilityError,
  availableQuantity,
  canReserve,
  isPurchasable,
  toAvailabilityMap,
} from './availability'

describe('availableQuantity', () => {
  it('subtracts reserved from on hand', () => {
    expect(availableQuantity({ onHand: 10, reserved: 3 })).toBe(7)
  })

  it('returns zero when everything on hand is reserved', () => {
    expect(availableQuantity({ onHand: 4, reserved: 4 })).toBe(0)
  })

  it('rejects a corrupt level rather than clamping to zero', () => {
    expect(() => availableQuantity({ onHand: 2, reserved: 5 })).toThrow(NegativeAvailabilityError)
  })
})

describe('isPurchasable', () => {
  it('is true only when some stock is unreserved', () => {
    expect(isPurchasable({ onHand: 1, reserved: 0 })).toBe(true)
    expect(isPurchasable({ onHand: 1, reserved: 1 })).toBe(false)
    expect(isPurchasable({ onHand: 0, reserved: 0 })).toBe(false)
  })
})

describe('canReserve', () => {
  it('allows a request up to the available quantity', () => {
    expect(canReserve({ onHand: 10, reserved: 4 }, 6)).toBe(true)
  })

  it('refuses a request above the available quantity', () => {
    expect(canReserve({ onHand: 10, reserved: 4 }, 7)).toBe(false)
  })

  it('refuses non-positive and non-integer quantities', () => {
    expect(canReserve({ onHand: 10, reserved: 0 }, 0)).toBe(false)
    expect(canReserve({ onHand: 10, reserved: 0 }, -1)).toBe(false)
    expect(canReserve({ onHand: 10, reserved: 0 }, 1.5)).toBe(false)
  })
})

describe('toAvailabilityMap', () => {
  it('marks returned variants purchasable', () => {
    const map = toAvailabilityMap(['a', 'b'], ['a'])

    expect(map.get('a')).toBe(true)
    expect(map.get('b')).toBe(false)
  })

  it('treats a variant missing from the projection as not purchasable', () => {
    // An inactive variant, a non-ACTIVE product, or a SKU with no inventory row
    // all come back absent. Defaulting to false must never let it be sold.
    const map = toAvailabilityMap(['known', 'unknown'], ['known'])

    expect(map.get('unknown')).toBe(false)
  })

  it('has an entry for every requested variant', () => {
    const map = toAvailabilityMap(['a', 'b', 'c'], [])

    expect([...map.keys()]).toEqual(['a', 'b', 'c'])
    expect([...map.values()].every((value) => value === false)).toBe(true)
  })
})
