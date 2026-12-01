import { describe, expect, it } from 'vitest'
import { estimateSugar } from './sugar'

describe('estimateSugar', () => {
  it('works out sugar per serving from the amounts', () => {
    // 100 g of sugar across 10 servings is 10 g each: a small part of the day, so "low"
    const e = estimateSugar(['100 g sugar', '2 cups flour'], 10)
    expect(e.gramsPerServing).toBe(10)
    expect(e.level).toBe('low')
  })

  it('moves to moderate and high as a serving gets sweeter', () => {
    expect(estimateSugar(['100 g sugar'], 8).level).toBe('moderate') // 12.5 g
    expect(estimateSugar(['100 g sugar'], 4).level).toBe('high') // 25 g
  })

  it('converts spoons and cups, and counts only the sugar in honey', () => {
    expect(estimateSugar(['1 cup sugar'], 1).totalGrams).toBe(200)
    expect(estimateSugar(['2 tbsp sugar'], 1).totalGrams).toBeCloseTo(25)
    expect(estimateSugar(['2 tbsp honey'], 1).totalGrams).toBeCloseTo(34.44, 1) // 42 g honey x 82%
  })

  it('adds up several sweeteners', () => {
    const e = estimateSugar(['50 g sugar', '2 tbsp honey', '30 g chocolate chips'], 2)
    expect(e.totalGrams).toBeCloseTo(50 + 34.44 + 13.5, 1)
    expect(e.sources).toHaveLength(3)
  })

  it('takes the upper end of a range', () => {
    expect(estimateSugar(['2-3 tbsp sugar'], 1).totalGrams).toBeCloseTo(37.5)
  })

  it('says none when nothing sweet is in the recipe', () => {
    expect(estimateSugar(['1 cup rice', '1 banana', '1 cup milk'], 2).level).toBe('none')
  })

  it('does not treat sweeteners without an amount as zero', () => {
    const e = estimateSugar(['honey to taste'], 2)
    expect(e.level).toBe('unknown')
    expect(e.gramsPerServing).toBeNull()
    const mixed = estimateSugar(['50 g sugar', 'honey to drizzle'], 5)
    expect(mixed.level).toBe('low')
    expect(mixed.partial).toBe(true)
  })

  it('counts a missing serving number as one serving', () => {
    expect(estimateSugar(['100 g sugar'], null).gramsPerServing).toBe(100)
  })

  it('ignores artificial sweeteners', () => {
    expect(estimateSugar(['1 tsp stevia'], 1).level).toBe('none')
  })
})
