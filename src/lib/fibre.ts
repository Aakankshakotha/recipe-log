import { parseIngredient } from './ingredients'
import { matchFood, weightsOf } from './foods'
import { weightInGrams } from './units'

/**
 * How much dietary fibre a recipe has per serving, worked out from the amounts in the ingredient list.
 *
 * Per serving, the same bands food labels use: the FDA calls 5 g or more "high in fibre" and 2.5–4.9 g a
 * "good source" (21 CFR 101.54). For reference, the WHO and most guidelines suggest at least about 25 g a day.
 *
 * Fibre values are grams of fibre per 100 g of the raw or dry ingredient, taken from typical food tables
 * (India's IFCT 2017 for atta and millets, USDA for the rest). They are estimates, not lab figures.
 */
export const GOOD_SOURCE_MIN = 2.5 // grams of fibre per serving
export const HIGH_MIN = 5

export type FibreLevel = 'high' | 'moderate' | 'low' | 'unknown'

export interface FibreSource {
  name: string
  /** Grams of fibre this ingredient adds, or null when its amount can't be turned into grams. */
  grams: number | null
}

export interface FibreEstimate {
  level: FibreLevel
  sources: FibreSource[]
  totalGrams: number
  servings: number
  gramsPerServing: number | null
  /** Some fibre-rich ingredients had no usable amount, so the real figure may be higher. */
  partial: boolean
}

/** Fibre from one ingredient line, or undefined if it isn't a fibre food we know. */
export function fibreSource(line: string): FibreSource | undefined {
  const food = matchFood(line)
  if (!food || food.fibre == null) return undefined
  const parsed = parseIngredient(line)
  const name = parsed.name || line
  const quantity = parsed.quantityMax ?? parsed.quantity
  if (quantity == null) return { name, grams: null }
  const weight = weightInGrams(quantity, parsed.unit, weightsOf(food))
  return { name, grams: weight == null ? null : (weight * food.fibre) / 100 }
}

export function estimateFibre(ingredients: string[], servings: number | null | undefined): FibreEstimate {
  const sources = ingredients.map(fibreSource).filter((s): s is FibreSource => !!s)
  const servingCount = servings && servings > 0 ? servings : 1
  const totalGrams = sources.reduce((sum, s) => sum + (s.grams ?? 0), 0)
  const partial = sources.some((s) => s.grams == null)

  if (totalGrams === 0) {
    return { level: 'unknown', sources, totalGrams: 0, servings: servingCount, gramsPerServing: null, partial }
  }
  const gramsPerServing = totalGrams / servingCount
  const level: FibreLevel = gramsPerServing >= HIGH_MIN ? 'high' : gramsPerServing >= GOOD_SOURCE_MIN ? 'moderate' : 'low'
  return { level, sources, totalGrams, servings: servingCount, gramsPerServing, partial }
}
