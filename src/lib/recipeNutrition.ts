import { formatQuantity, parseIngredient } from './ingredients'
import { matchFood, weightsOf, type Food, type Micros } from './foods'
import { weightInGrams } from './units'

/**
 * The nutrition of a whole recipe, worked out ingredient by ingredient from the amounts entered and the
 * foods list. Amounts are treated as raw or dry weights, as bought.
 */

export interface Totals {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  addedSugar: number
  micros: Required<Micros>
}

export type LineStatus =
  | 'counted'
  | 'no-data' // we know the food but have no nutrition values for it
  | 'no-amount' // no quantity was given
  | 'no-unit' // a quantity but no unit we can weigh ("30 quinoa")
  | 'unknown' // not a food we recognise
  | 'ignored' // a seasoning or liquid

export interface Line {
  line: string
  name: string
  /** The amount as written, for the table: "100 g". */
  amount: string
  food: Food | null
  grams: number | null
  status: LineStatus
  nutrition: Totals
}

export interface RecipeNutrition {
  lines: Line[]
  /** Everything counted, for the whole recipe. */
  total: Totals
  servings: number
  /** Lines that should count (not seasonings) and how many did. */
  expected: number
  counted: number
  /** Share of the macro calories from carbs, protein and fat, in percent. */
  macroPercent: { carbs: number; protein: number; fat: number }
}

/** Why a line was left out of the totals, in words for the screen. */
export const WHY_NOT_COUNTED: Partial<Record<LineStatus, string>> = {
  'no-unit': 'needs a unit, like g',
  'no-amount': 'needs an amount',
  'no-data': 'no nutrition data yet',
  unknown: 'not recognised, check the spelling',
}

export const MICRO_KEYS = ['fe', 'ca', 'mg', 'k', 'fol', 'c', 'a', 'b12'] as const

export const emptyTotals = (): Totals => ({
  kcal: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fibre: 0,
  addedSugar: 0,
  micros: { fe: 0, ca: 0, mg: 0, k: 0, fol: 0, c: 0, a: 0, b12: 0 },
})

const scale = (t: Totals, f: number): Totals => ({
  kcal: t.kcal * f,
  protein: t.protein * f,
  carbs: t.carbs * f,
  fat: t.fat * f,
  fibre: t.fibre * f,
  addedSugar: t.addedSugar * f,
  micros: Object.fromEntries(MICRO_KEYS.map((k) => [k, t.micros[k] * f])) as Required<Micros>,
})

/** The recipe's totals divided into servings. */
export const perServing = (t: Totals, servings: number) => scale(t, 1 / Math.max(servings, 1))

function nutritionOf(food: Food, grams: number): Totals {
  const per = grams / 100
  const t = emptyTotals()
  t.kcal = (food.kcal ?? 0) * per
  t.protein = (food.protein ?? 0) * per
  t.carbs = (food.carbs ?? 0) * per
  t.fat = (food.fat ?? 0) * per
  t.fibre = (food.fibre ?? 0) * per
  t.addedSugar = (food.sugar ?? 0) * grams
  for (const k of MICRO_KEYS) t.micros[k] = (food.micros[k] ?? 0) * per
  return t
}

export function analyseLine(line: string): Line {
  const parsed = parseIngredient(line)
  const name = parsed.name || line
  const food = matchFood(line) ?? null
  const quantity = parsed.quantityMax ?? parsed.quantity
  const amount = quantity == null ? '' : `${formatQuantity(quantity)}${parsed.unit ? ` ${parsed.unit}` : ''}`
  const base = { line, name, amount, food, grams: null as number | null, nutrition: emptyTotals() }

  if (!food) return { ...base, status: 'unknown' }
  if (food.ignore) return { ...base, status: 'ignored' }
  if (quantity == null) return { ...base, status: 'no-amount' }
  const grams = weightInGrams(quantity, parsed.unit, weightsOf(food))
  if (grams == null) return { ...base, status: 'no-unit' }
  if (food.kcal == null) return { ...base, grams, status: 'no-data' }
  return { ...base, grams, status: 'counted', nutrition: nutritionOf(food, grams) }
}

export function analyseNutrition(ingredients: string[], servings: number | null | undefined): RecipeNutrition {
  const lines = ingredients.map(analyseLine)
  const total = emptyTotals()
  for (const l of lines) {
    total.kcal += l.nutrition.kcal
    total.protein += l.nutrition.protein
    total.carbs += l.nutrition.carbs
    total.fat += l.nutrition.fat
    total.fibre += l.nutrition.fibre
    total.addedSugar += l.nutrition.addedSugar
    for (const k of MICRO_KEYS) total.micros[k] += l.nutrition.micros[k]
  }
  const macroKcal = total.carbs * 4 + total.protein * 4 + total.fat * 9
  const pct = (x: number) => (macroKcal > 0 ? Math.round((x / macroKcal) * 100) : 0)
  return {
    lines,
    total,
    servings: servings && servings > 0 ? servings : 1,
    expected: lines.filter((l) => l.status !== 'ignored').length,
    counted: lines.filter((l) => l.status === 'counted').length,
    macroPercent: { carbs: pct(total.carbs * 4), protein: pct(total.protein * 4), fat: pct(total.fat * 9) },
  }
}

/** Daily values (FDA) for the vitamins and minerals we show, with their names and units. */
export const MICRO_INFO: Record<(typeof MICRO_KEYS)[number], { label: string; unit: string; dv: number }> = {
  fe: { label: 'Iron', unit: 'mg', dv: 18 },
  ca: { label: 'Calcium', unit: 'mg', dv: 1300 },
  mg: { label: 'Magnesium', unit: 'mg', dv: 420 },
  k: { label: 'Potassium', unit: 'mg', dv: 4700 },
  fol: { label: 'Folate', unit: 'µg', dv: 400 },
  c: { label: 'Vitamin C', unit: 'mg', dv: 90 },
  a: { label: 'Vitamin A', unit: 'µg', dv: 900 },
  b12: { label: 'Vitamin B12', unit: 'µg', dv: 2.4 },
}
