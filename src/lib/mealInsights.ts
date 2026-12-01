import { currentFoods } from './foods'
import { findAvoided } from './ingredients'
import { GOOD_SOURCE_MIN, HIGH_MIN as FIBRE_HIGH } from './fibre'
import { HIGH_MIN as SUGAR_HIGH, LOW_MAX as SUGAR_LOW } from './sugar'
import { perServing, type RecipeNutrition } from './recipeNutrition'

/**
 * Plain-language reading of a recipe's numbers, per serving: labels, what they mean, and what could be added.
 * Everything here is simple rules over the numbers, so it works without any AI.
 */

export const PROTEIN_HIGH = 20 // grams per serving
export const PROTEIN_MODERATE = 10
// WHO suggests 55-75% of energy from carbohydrate and 15-30% from fat, so beyond those it is heavy
export const CARB_HEAVY = 75 // percent of the calories from macros
export const FAT_HIGH = 35

export type Tone = 'good' | 'ok' | 'warn'
export interface Label {
  text: string
  tone: Tone
  kind: 'fibre' | 'protein' | 'carbs' | 'fat' | 'sugar' | 'balanced'
}
export interface Point {
  tone: Tone
  text: string
}
export interface Suggestion {
  name: string
  emoji: string
  /** What to add, such as "50 g". */
  amount: string
  /** What it adds towards the gaps that matter for this meal, such as "+9 g protein". */
  gains: { nutrient: 'protein' | 'fibre'; text: string }[]
}

const round = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n))

export type SugarState = 'none' | 'low' | 'moderate' | 'high'
export const sugarState = (gramsPerServing: number): SugarState =>
  gramsPerServing <= 0.05 ? 'none' : gramsPerServing <= SUGAR_LOW ? 'low' : gramsPerServing < SUGAR_HIGH ? 'moderate' : 'high'

export function labelsFor(n: RecipeNutrition, balanced = false): Label[] {
  if (n.counted === 0) return []
  const s = perServing(n.total, n.servings)
  const out: Label[] = []
  if (balanced) out.push({ text: 'Balanced Meal', tone: 'good', kind: 'balanced' })

  if (s.protein >= PROTEIN_HIGH) out.push({ text: 'High Protein', tone: 'good', kind: 'protein' })
  else if (s.protein >= PROTEIN_MODERATE) out.push({ text: 'Moderate Protein', tone: 'ok', kind: 'protein' })
  else out.push({ text: 'Low Protein', tone: 'warn', kind: 'protein' })

  if (s.fibre >= FIBRE_HIGH) out.push({ text: 'Fibre Rich', tone: 'good', kind: 'fibre' })
  else if (s.fibre >= GOOD_SOURCE_MIN) out.push({ text: 'Good Fibre', tone: 'ok', kind: 'fibre' })
  else out.push({ text: 'Low Fibre', tone: 'warn', kind: 'fibre' })

  const sugar = sugarState(s.addedSugar)
  if (sugar === 'none') out.push({ text: 'No Added Sugar', tone: 'good', kind: 'sugar' })
  else if (sugar === 'low') out.push({ text: 'Low Added Sugar', tone: 'good', kind: 'sugar' })
  else if (sugar === 'moderate') out.push({ text: 'Moderate Sugar', tone: 'ok', kind: 'sugar' })
  else out.push({ text: 'High Sugar', tone: 'warn', kind: 'sugar' })

  if (n.macroPercent.carbs >= CARB_HEAVY) out.push({ text: 'Carb Heavy', tone: 'ok', kind: 'carbs' })
  if (n.macroPercent.fat >= FAT_HIGH) out.push({ text: 'High Fat', tone: 'warn', kind: 'fat' })
  return out
}

/** What the numbers mean, in a few short sentences: strengths first, then things to work on. */
export function pointsFor(n: RecipeNutrition, balanced = false): Point[] {
  if (n.counted === 0) return []
  const s = perServing(n.total, n.servings)
  const points: Point[] = []
  if (balanced) points.push({ tone: 'good', text: 'A balanced meal: enough protein and fibre, with vegetables, and the calories are well spread.' })

  if (s.fibre >= FIBRE_HIGH) {
    points.push({ tone: 'good', text: `Fibre rich (${round(s.fibre)} g per serving). It supports digestion and keeps you full longer.` })
  } else if (s.fibre >= GOOD_SOURCE_MIN) {
    points.push({ tone: 'ok', text: `Good source of fibre (${round(s.fibre)} g per serving).` })
  } else {
    points.push({ tone: 'warn', text: `Low in fibre (${round(s.fibre)} g per serving). Vegetables, dal or whole grains would help.` })
  }

  const sugar = sugarState(s.addedSugar)
  if (sugar === 'none') points.push({ tone: 'good', text: 'No added sugar, a healthier choice.' })
  else if (sugar === 'low') points.push({ tone: 'good', text: `Low added sugar (${round(s.addedSugar)} g per serving).` })
  else if (sugar === 'moderate') points.push({ tone: 'ok', text: `Some added sugar (${round(s.addedSugar)} g per serving), fine now and then.` })
  else points.push({ tone: 'warn', text: `High in added sugar (${round(s.addedSugar)} g per serving). Consider using less.` })

  if (s.protein >= PROTEIN_HIGH) {
    points.push({ tone: 'good', text: `High protein (${round(s.protein)} g per serving), good for keeping you full.` })
  } else if (s.protein >= PROTEIN_MODERATE) {
    points.push({ tone: 'ok', text: `Moderate protein (${round(s.protein)} g per serving). It can be higher for a more balanced meal.` })
  } else {
    points.push({ tone: 'warn', text: `Low protein (${round(s.protein)} g per serving). Add a protein source.` })
  }

  if (n.macroPercent.carbs >= CARB_HEAVY) {
    points.push({ tone: 'ok', text: `Carb heavy (${n.macroPercent.carbs}% of the calories). Pair it with protein and vegetables.` })
  } else if (n.macroPercent.fat >= FAT_HIGH) {
    points.push({ tone: 'warn', text: `High in fat (${n.macroPercent.fat}% of the calories).` })
  }
  return points
}

interface AddOn {
  /** The food in the foods list this is worked out from. */
  food: string
  emoji: string
  label: string
  amount: string
  grams: number
  /** Names of foods that mean the recipe already has this (or the same kind of thing). */
  alreadyHas: string[]
  animal?: 'egg' | 'dairy'
}

const PULSES = ['dal', 'moong', 'masoor', 'urad', 'chickpea', 'rajma', 'black bean', 'bean', 'soybean', 'besan']
const SPROUTS = ['moong sprout', 'chana sprout', 'matki sprout', 'sprout']

// Things that are easy to add to an Indian meal, each in a sensible portion. Worked out from the foods list.
const ADDONS: AddOn[] = [
  { food: 'yogurt', emoji: '🥛', label: 'Curd', amount: '100 g', grams: 100, alreadyHas: ['yogurt', 'greek yogurt', 'buttermilk'], animal: 'dairy' },
  { food: 'paneer', emoji: '🧀', label: 'Paneer', amount: '50 g', grams: 50, alreadyHas: ['paneer', 'cottage cheese'], animal: 'dairy' },
  { food: 'egg', emoji: '🥚', label: 'Egg', amount: '2 eggs', grams: 100, alreadyHas: ['egg'], animal: 'egg' },
  { food: 'tofu', emoji: '🧊', label: 'Tofu', amount: '100 g', grams: 100, alreadyHas: ['tofu'] },
  { food: 'dal', emoji: '🫘', label: 'Dal', amount: '30 g', grams: 30, alreadyHas: PULSES },
  { food: 'soya chunk', emoji: '🌱', label: 'Soya', amount: '30 g', grams: 30, alreadyHas: ['soya chunk'] },
  { food: 'chickpea', emoji: '🫘', label: 'Chickpeas', amount: '30 g', grams: 30, alreadyHas: PULSES },
  { food: 'moong sprout', emoji: '🌱', label: 'Sprouts', amount: '100 g', grams: 100, alreadyHas: SPROUTS },
  { food: 'oats', emoji: '🌾', label: 'Oats', amount: '30 g', grams: 30, alreadyHas: ['oats'] },
  { food: 'chia', emoji: '🌱', label: 'Chia seeds', amount: '1 tbsp', grams: 12, alreadyHas: ['chia'] },
  { food: 'broccoli', emoji: '🥦', label: 'Broccoli', amount: '100 g', grams: 100, alreadyHas: ['broccoli'] },
  { food: 'spinach', emoji: '🥬', label: 'Spinach', amount: '100 g', grams: 100, alreadyHas: ['spinach', 'kale', 'methi'] },
]

export interface ImproveContext {
  /** From the recipe's tags. A vegetarian meal gets no egg; a vegan one no egg or dairy. */
  vegetarian?: boolean
  vegan?: boolean
  /** Foods the family avoids (allergies and dislikes), as typed in Settings. */
  avoid?: string[]
}

export interface Improvement {
  title: string
  suggestions: Suggestion[]
  /** Short notes for things an add-on won't fix: too many carbs, too much fat or sugar. */
  notes: string[]
}

const MAX_SUGGESTIONS = 6

/**
 * What to add to make the meal better. It looks at the gaps per serving (protein under 20 g, fibre under 5 g),
 * leaves out what the recipe already has and what the family avoids, and ranks the rest by how much of the gap
 * each portion closes, so something that helps both protein and fibre comes first. `factor` is 1 for the whole
 * recipe or 1 / servings for one serving, so the gains match the numbers on screen.
 */
export function improvementFor(n: RecipeNutrition, factor: number, context: ImproveContext = {}): Improvement {
  if (n.counted === 0) return { title: '', suggestions: [], notes: [] }
  const s = perServing(n.total, n.servings)
  const gapProtein = Math.max(0, PROTEIN_HIGH - s.protein)
  const gapFibre = Math.max(0, FIBRE_HIGH - s.fibre)

  const notes: string[] = []
  if (n.macroPercent.carbs >= CARB_HEAVY) notes.push('It is carb heavy. Add protein and vegetables rather than more rice or roti.')
  if (n.macroPercent.fat >= FAT_HIGH) notes.push('It is high in fat. Use a little less oil, ghee or butter.')
  if (sugarState(s.addedSugar) === 'high') notes.push('It is high in added sugar. Use less, or share the portion.')

  if (gapProtein === 0 && gapFibre === 0) {
    return {
      title: notes.length ? 'Protein and fibre are good. One thing to watch:' : 'This meal looks well balanced. Nothing needs adding.',
      suggestions: [],
      notes,
    }
  }

  const has = new Set(n.lines.map((l) => l.food?.name).filter((x): x is string => !!x))
  const foods = new Map(currentFoods().map((f) => [f.name, f]))
  const avoid = context.avoid ?? []

  const ranked = ADDONS.flatMap((a) => {
    if (a.alreadyHas.some((name) => has.has(name))) return []
    if (a.animal === 'egg' && (context.vegetarian || context.vegan)) return []
    if (a.animal === 'dairy' && context.vegan) return []
    if (avoid.length && findAvoided([a.food], avoid).length > 0) return []
    const food = foods.get(a.food)
    if (!food) return []
    const gainProtein = ((food.protein ?? 0) * a.grams) / 100
    const gainFibre = ((food.fibre ?? 0) * a.grams) / 100
    // How much of each gap one serving of this closes (a portion added to the recipe is shared between servings)
    const closes = (gain: number, gap: number) => (gap > 0 ? Math.min(gain / n.servings, gap) / gap : 0)
    const score = closes(gainProtein, gapProtein) + closes(gainFibre, gapFibre)
    if (score <= 0) return []
    const gains: Suggestion['gains'] = []
    if (gapProtein > 0 && gainProtein > 0) gains.push({ nutrient: 'protein', text: `+${round(gainProtein * factor)} g protein` })
    if (gapFibre > 0 && gainFibre > 0) gains.push({ nutrient: 'fibre', text: `+${round(gainFibre * factor)} g fibre` })
    return [{ score, suggestion: { name: a.label, emoji: a.emoji, amount: a.amount, gains } }]
  })
  const suggestions = ranked
    .sort((x, y) => y.score - x.score)
    .slice(0, MAX_SUGGESTIONS)
    .map((r) => r.suggestion)

  const title =
    gapProtein > 0 && gapFibre > 0
      ? 'Add protein and fibre to make it more balanced:'
      : gapProtein > 0
        ? 'Add a protein source to make it more balanced:'
        : 'Add some fibre:'
  if (suggestions.length === 0) notes.unshift('Nothing on our list fits this recipe and your preferences, so the amounts above are what to aim for.')
  return { title, suggestions, notes }
}
