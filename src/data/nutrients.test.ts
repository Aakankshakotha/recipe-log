import { describe, expect, it } from 'vitest'
import { NUTRIENTS } from './nutrients'
import { FOOD_SEED } from './foods'

describe('nutrition data', () => {
  const names = new Set(FOOD_SEED.map((f) => f.name))

  it('only has entries for foods in the list', () => {
    expect(Object.keys(NUTRIENTS).filter((n) => !names.has(n))).toEqual([])
  })

  it('gives every seasoning and liquid no nutrition', () => {
    for (const f of FOOD_SEED.filter((f) => f.ignore)) expect(NUTRIENTS[f.name], f.name).toBeUndefined()
  })

  it('has calories that agree with protein, carbs and fat (4, 4 and 9 kcal per gram)', () => {
    // Catches a typo. Fibre, water and rounding leave some slack.
    const off: string[] = []
    for (const [name, [kcal, p, c, f]] of Object.entries(NUTRIENTS)) {
      const expected = 4 * p + 4 * c + 9 * f
      if (Math.abs(kcal - expected) > Math.max(25, expected * 0.22)) off.push(`${name}: ${kcal} kcal vs ${Math.round(expected)} from macros`)
    }
    expect(off).toEqual([])
  })

  it('keeps macros within 100 g', () => {
    for (const [name, [, p, c, f]] of Object.entries(NUTRIENTS)) expect(p + c + f, name).toBeLessThanOrEqual(101)
  })

  it('has fibre that does not exceed the carbs it is part of', () => {
    for (const f of FOOD_SEED) {
      if (f.fibre != null && f.carbs != null) expect(f.fibre, f.name).toBeLessThanOrEqual(f.carbs + 0.5)
    }
  })
})
