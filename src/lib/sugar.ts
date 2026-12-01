import { parseIngredient } from './ingredients'
import { matchFood, weightsOf } from './foods'
import { weightInGrams } from './units'

/**
 * How much ADDED sugar a recipe has per serving, worked out from the amounts in the ingredient list.
 * Added sugar means sugar, honey, syrups, jaggery, chocolate and the like. Sugar that comes with fruit or
 * milk is left out, the same way the WHO guideline does.
 *
 * Guidelines these bands are based on:
 *  - WHO: free sugars under 10% of daily energy (about 50 g), ideally under 5% (about 25 g).
 *  - American Heart Association: about 25 g a day for most women and children, 36 g for most men.
 *  - UK traffic-light labels: "high" is more than 27 g of sugars in one portion.
 * Per serving: up to LOW_MAX is a small part of a day's allowance, above HIGH_MIN is close to a whole
 * day's ideal limit in one go.
 */
export const LOW_MAX = 10 // grams of added sugar per serving
export const HIGH_MIN = 20

export type SugarLevel = 'none' | 'low' | 'moderate' | 'high' | 'unknown'

export interface SugarSource {
  name: string
  /** Grams of added sugar in the whole recipe, or null when the amount isn't given ("to taste", "1 jar"). */
  grams: number | null
}

export interface SugarEstimate {
  level: SugarLevel
  sources: SugarSource[]
  totalGrams: number
  servings: number
  gramsPerServing: number | null
  /** Some sugary ingredients had no usable amount, so the real figure may be higher. */
  partial: boolean
}

/** Grams of added sugar in one ingredient line, or undefined if it isn't a sugary ingredient. */
function sugarIn(line: string): SugarSource | undefined {
  const food = matchFood(line)
  if (!food || food.sugar == null) return undefined
  const parsed = parseIngredient(line)
  const name = parsed.name || line
  // A range ("2-3 tbsp") counts the upper end, so the label errs on the cautious side
  const quantity = parsed.quantityMax ?? parsed.quantity
  if (quantity == null) return { name, grams: null }
  const weight = weightInGrams(quantity, parsed.unit, weightsOf(food))
  return { name, grams: weight == null ? null : weight * food.sugar }
}

export function estimateSugar(ingredients: string[], servings: number | null | undefined): SugarEstimate {
  const sources = ingredients.map(sugarIn).filter((s): s is SugarSource => !!s)
  const servingCount = servings && servings > 0 ? servings : 1
  const totalGrams = sources.reduce((sum, s) => sum + (s.grams ?? 0), 0)
  const partial = sources.some((s) => s.grams == null)

  if (sources.length === 0) {
    return { level: 'none', sources, totalGrams: 0, servings: servingCount, gramsPerServing: 0, partial: false }
  }
  if (totalGrams === 0) {
    return { level: 'unknown', sources, totalGrams: 0, servings: servingCount, gramsPerServing: null, partial }
  }
  const gramsPerServing = totalGrams / servingCount
  const level: SugarLevel = gramsPerServing <= LOW_MAX ? 'low' : gramsPerServing < HIGH_MIN ? 'moderate' : 'high'
  return { level, sources, totalGrams, servings: servingCount, gramsPerServing, partial }
}
