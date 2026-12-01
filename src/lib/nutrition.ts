import { parseIngredient } from './ingredients'
import { estimateFibre, fibreSource, type FibreEstimate } from './fibre'
import { matchFood, type Group } from './foods'
import { estimateSugar, type SugarEstimate } from './sugar'
import { CARB_HEAVY, FAT_HIGH, PROTEIN_HIGH, PROTEIN_MODERATE } from './mealInsights'
import { analyseNutrition, perServing } from './recipeNutrition'

/**
 * The labels for a recipe (High protein, Fibre-rich, Balanced, sugar…). When every ingredient has an amount that can
 * be weighed, they follow the real grams per serving, the same as the Nutrition Overview. Otherwise they fall back to
 * what the ingredients ARE (chicken, spinach, sugar…): which food groups are present, without how much.
 */

export type Tag = Group

export interface IngredientTags {
  line: string
  name: string
  tags: Tag[]
  recognised: boolean
  ignored: boolean
}

export function tagIngredient(line: string): IngredientTags {
  const name = parseIngredient(line).name || line
  const food = matchFood(line)
  if (!food) return { line, name, tags: [], recognised: false, ignored: false }
  return { line, name, tags: food.ignore ? [] : food.groups, recognised: true, ignored: food.ignore }
}

export type Need = 'protein' | 'veg' | 'carb' | 'fibre'

export interface Nutrition {
  items: IngredientTags[]
  /** Ingredients that said something about nutrition (seasonings and unknown items don't count). */
  counted: number
  /** Enough ingredients to judge whether the meal is balanced. */
  enough: boolean
  /** Main protein foods count 1 and mild ones (milk, yogurt, cheese, nuts) count ½. */
  proteinPoints: number
  /** True when every ingredient could be weighed, so protein and "balanced" follow the real numbers. */
  measured: boolean
  /** Protein per serving in grams, when measured. */
  proteinGrams: number | null
  /** High, moderate or low protein per serving when measured; null when it can't be judged from amounts. */
  proteinLevel: 'high' | 'moderate' | 'low' | null
  highProtein: boolean
  /** Fibre-rich: 5 g or more a serving (or, with no amounts to measure, two or more fibre foods). */
  highFibre: boolean
  /** Fibre per serving, from the amounts in the ingredient list. */
  fibre: FibreEstimate
  /** Fibre foods in the recipe whose fibre can't be worked out (no entry in the table, or no amount). */
  fibreUnmeasured: string[]
  /** Added sugar per serving, from the amounts in the ingredient list. */
  sugar: SugarEstimate
  balanced: boolean
  /** What the meal needs more of to be balanced, when there is enough to judge. */
  missing: Need[]
  /** When measured: things to cut back on to be balanced (too many carbs or too much fat). */
  ease: ('carbs' | 'fat')[]
  /** Ingredient names the word list doesn't know, so they count for nothing (often a spelling). */
  unrecognised: string[]
}

/** "Balanced" needs at least this many recognised ingredients to be a fair judgement. */
const MIN_INGREDIENTS = 3

export function analyseRecipe(ingredients: string[], servings?: number | null): Nutrition {
  const items = ingredients.map(tagIngredient)
  const used = items.filter((i) => i.tags.length > 0)
  const count = (tag: Tag) => used.filter((i) => i.tags.includes(tag)).length
  const counted = used.length
  const proteinPoints = count('strong') + 0.5 * count('mild')
  const veg = count('veg')
  const grain = count('grain')
  const fibre = count('fibre')
  const sugar = estimateSugar(ingredients, servings)
  const fibreEstimate = estimateFibre(ingredients, servings)
  const fibreUnmeasured = items.filter((i) => i.tags.includes('fibre') && !fibreSource(i.line)).map((i) => i.name)
  const enough = counted >= MIN_INGREDIENTS

  // With an amount on every ingredient, judge by the real numbers per serving
  const numbers = analyseNutrition(ingredients, servings)
  const measured = numbers.expected > 0 && numbers.counted === numbers.expected
  const perServ = perServing(numbers.total, numbers.servings)
  const proteinGrams = measured ? perServ.protein : null
  const proteinLevel = !measured ? null : perServ.protein >= PROTEIN_HIGH ? 'high' : perServ.protein >= PROTEIN_MODERATE ? 'moderate' : 'low'

  const missing: Need[] = []
  const ease: ('carbs' | 'fat')[] = []
  if (measured) {
    if (perServ.protein < PROTEIN_MODERATE) missing.push('protein')
    if (!veg) missing.push('veg')
    if (fibreEstimate.level === 'low') missing.push('fibre')
    if (numbers.macroPercent.carbs >= CARB_HEAVY) ease.push('carbs')
    if (numbers.macroPercent.fat >= FAT_HIGH) ease.push('fat')
  } else {
    if (proteinPoints < 1) missing.push('protein')
    if (!veg) missing.push('veg')
    if (!grain) missing.push('carb')
  }

  return {
    items,
    counted,
    enough,
    // Protein-rich takes two main protein foods' worth (a mild one such as milk counts as half)
    proteinPoints,
    measured,
    proteinGrams,
    proteinLevel,
    highProtein: measured ? proteinLevel === 'high' : proteinPoints >= 2,
    highFibre: fibreEstimate.level === 'high' || (fibreEstimate.level === 'unknown' && fibre >= 2),
    fibre: { ...fibreEstimate, partial: fibreEstimate.partial || fibreUnmeasured.length > 0 },
    fibreUnmeasured,
    sugar,
    balanced: enough && missing.length === 0 && ease.length === 0 && sugar.level !== 'high',
    missing,
    ease,
    unrecognised: items.filter((i) => !i.recognised).map((i) => i.name),
  }
}

export const NEED_LABEL: Record<Need, string> = {
  protein: 'a protein (dal, egg, paneer, chicken…)',
  veg: 'vegetables or fruit',
  carb: 'a grain or starch (rice, roti, pasta…)',
  fibre: 'more fibre (vegetables, dal or whole grains)',
}

/** Ingredient names that belong to a food group, for showing why a label was given. */
export function namesFor(n: Nutrition, tag: Tag): string[] {
  return n.items.filter((i) => i.tags.includes(tag)).map((i) => i.name)
}

/** The labels people can filter their recipes by. */
export const NUTRITION_FILTERS = [
  { key: 'protein', label: 'High protein', test: (n: Nutrition) => n.highProtein },
  { key: 'fibre', label: 'Fibre-rich', test: (n: Nutrition) => n.highFibre },
  { key: 'midfibre', label: 'Moderate fibre', test: (n: Nutrition) => n.fibre.level === 'moderate' },
  { key: 'balanced', label: 'Balanced', test: (n: Nutrition) => n.balanced },
  // "None" is only claimed when there are enough known ingredients to be fairly sure
  { key: 'nosugar', label: 'No added sugar', test: (n: Nutrition) => n.enough && n.sugar.level === 'none' },
  { key: 'lowsugar', label: 'Low sugar', test: (n: Nutrition) => n.sugar.level === 'low' },
  { key: 'highsugar', label: 'High sugar', test: (n: Nutrition) => n.sugar.level === 'high' },
] as const

export type NutritionFilter = (typeof NUTRITION_FILTERS)[number]['key']


/** The sugar label for a recipe, or null when it has no added sugar. */
export function sugarLabel(n: Nutrition): [string, string] | null {
  switch (n.sugar.level) {
    case 'high':
      return ['sugar', 'High sugar']
    case 'moderate':
      return ['sugar-mid', 'Moderate sugar']
    case 'low':
      return ['sugar-low', 'Low sugar']
    case 'unknown':
      return ['sugar-mid', 'Contains sugar']
    default:
      return null
  }
}

/** The fibre label for a recipe, or null when there isn't one to show. */
export function fibreLabel(n: Nutrition): [string, string] | null {
  if (n.highFibre) return ['fibre', 'Fibre-rich']
  if (n.fibre.level === 'moderate') return ['fibre-mid', 'Moderate fibre']
  return null
}
