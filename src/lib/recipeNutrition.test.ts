import { describe, expect, it } from 'vitest'
import { analyseLine, analyseNutrition, perServing } from './recipeNutrition'

describe('analyseLine', () => {
  it('works out a line from its amount and the food', () => {
    const l = analyseLine('100 g rice')
    expect(l.status).toBe('counted')
    expect(l.grams).toBe(100)
    expect(l.amount).toBe('100 g')
    expect(l.nutrition.kcal).toBeCloseTo(365, 0)
    expect(l.nutrition.protein).toBeCloseTo(7.1, 1)
    expect(l.nutrition.micros.fe).toBeCloseTo(0.8, 1)
  })

  it('weighs cups, spoons and whole items', () => {
    expect(analyseLine('1 cup oats').grams).toBe(90)
    expect(analyseLine('2 eggs').grams).toBe(100) // 50 g each
    expect(analyseLine('2 eggs').nutrition.protein).toBeCloseTo(12.6, 1)
    expect(analyseLine('1 tbsp ghee').nutrition.fat).toBeCloseTo(13.9, 1)
  })

  it('says why a line is not counted', () => {
    expect(analyseLine('30 quinoa').status).toBe('no-unit')
    expect(analyseLine('quinoa to taste').status).toBe('no-amount')
    expect(analyseLine('30 g mystery').status).toBe('unknown')
    expect(analyseLine('1 tsp salt').status).toBe('ignored')
    expect(analyseLine('200 g seitan').status).toBe('no-data')
  })

  it('counts added sugar from sweeteners only', () => {
    expect(analyseLine('50 g sugar').nutrition.addedSugar).toBe(50)
    expect(analyseLine('2 tbsp honey').nutrition.addedSugar).toBeCloseTo(34.4, 1)
    expect(analyseLine('1 banana').nutrition.addedSugar).toBe(0)
  })
})

describe('analyseNutrition', () => {
  // The example from the design: rice, quinoa and moong sprouts
  const recipe = ['100 g rice', '30 g quinoa', '30 g moong sprouts']

  it('adds the ingredients up', () => {
    const n = analyseNutrition(recipe, 2)
    expect(n.total.kcal).toBeCloseTo(485, -1)
    expect(n.total.protein).toBeCloseTo(12.2, 0)
    expect(n.total.carbs).toBeCloseTo(101, 0)
    expect(n.total.fat).toBeCloseTo(2.6, 0)
    expect(n.total.fibre).toBeCloseTo(3.9, 0)
    expect(n.total.addedSugar).toBe(0)
    expect(n.counted).toBe(3)
    expect(n.expected).toBe(3)
  })

  it('splits the macro calories between carbs, protein and fat', () => {
    const { carbs, protein, fat } = analyseNutrition(recipe, 2).macroPercent
    expect(carbs + protein + fat).toBeGreaterThanOrEqual(99)
    expect(carbs).toBeGreaterThan(75)
    expect(protein).toBeLessThan(15)
  })

  it('divides by servings', () => {
    const n = analyseNutrition(recipe, 2)
    expect(perServing(n.total, 2).kcal).toBeCloseTo(n.total.kcal / 2, 5)
    expect(perServing(n.total, 2).micros.fe).toBeCloseTo(n.total.micros.fe / 2, 5)
    expect(perServing(n.total, 0).kcal).toBeCloseTo(n.total.kcal, 5) // never divides by zero
  })

  it('leaves out lines it cannot count, and says how many it did', () => {
    const n = analyseNutrition(['100 g rice', '30 quinoa', '1 tsp salt', '30 sprouts'], 2)
    expect(n.counted).toBe(1)
    expect(n.expected).toBe(3) // salt is not expected to count
    expect(n.lines.filter((l) => l.status === 'no-unit').map((l) => l.name)).toEqual(['quinoa', 'sprouts'])
  })

  it('treats a missing servings number as one serving', () => {
    expect(analyseNutrition(recipe, null).servings).toBe(1)
    expect(analyseNutrition(recipe, 3).servings).toBe(3)
  })
})
