import { FOOD_SEED, type FoodSeed, type Group, type Micros } from '../data/foods'
import { singular } from './ingredients'
import type { Weights } from './units'

export type { Group, Micros }

/** A food as the calculations see it. Either from the built-in list or a row of the `foods` table. */
export interface Food {
  name: string
  aliases: string[]
  groups: Group[]
  ignore: boolean
  /** Grams of fibre per 100 g. */
  fibre: number | null
  /** Share of the weight that is added sugar. */
  sugar: number | null
  tsp: number | null
  tbsp: number | null
  cup: number | null
  ml: number | null
  piece: number | null
  /** Per 100 g: energy (kcal) and protein, carbs and fat (g). Null when we have no data for the food. */
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  /** Per 100 g: iron, calcium, magnesium, potassium, folate, vitamins C, A and B12. */
  micros: Micros
  /** Position in the list. When two foods match equally well, the lower rank wins. */
  rank: number
}

export function fromSeed(seed: FoodSeed, rank: number): Food {
  return {
    name: seed.name,
    aliases: seed.aliases ?? [],
    groups: seed.groups ?? [],
    ignore: seed.ignore ?? false,
    fibre: seed.fibre ?? null,
    sugar: seed.sugar ?? null,
    tsp: seed.tsp ?? null,
    tbsp: seed.tbsp ?? null,
    cup: seed.cup ?? null,
    ml: seed.ml ?? null,
    piece: seed.piece ?? null,
    kcal: seed.kcal ?? null,
    protein: seed.protein ?? null,
    carbs: seed.carbs ?? null,
    fat: seed.fat ?? null,
    micros: seed.micros ?? {},
    rank,
  }
}

export const BUILT_IN_FOODS: Food[] = FOOD_SEED.map(fromSeed)

/** Spoon, cup and piece weights of a food, in the shape the unit converter wants. */
export function weightsOf(food: Food): Weights {
  return {
    tsp: food.tsp ?? undefined,
    tbsp: food.tbsp ?? undefined,
    cup: food.cup ?? undefined,
    ml: food.ml ?? undefined,
    piece: food.piece ?? undefined,
  }
}

/** Lowercase words with plurals folded, so "tomatoes", "oats" and "chickpeas" match "tomato", "oat", "chickpea". */
export const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular)

interface Compiled {
  food: Food
  /** Each name and spelling as a list of words, longest first. */
  names: string[][]
}

const compile = (foods: Food[]): Compiled[] =>
  foods.map((food) => ({
    food,
    names: [food.name, ...food.aliases].map(wordsOf).filter((w) => w.length > 0).sort((a, b) => b.length - a.length),
  }))

let compiled = compile(BUILT_IN_FOODS)
let version = 0
const listeners = new Set<() => void>()

/** Switch to a different list of foods (for instance the one downloaded from the database). */
export function setFoods(foods: Food[]) {
  compiled = compile(foods)
  version++
  listeners.forEach((l) => l())
}

export const foodsVersion = () => version
export const currentFoods = () => compiled.map((c) => c.food)
export function subscribeFoods(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const containsRun = (words: string[], name: string[]) => {
  for (let i = 0; i + name.length <= words.length; i++) {
    if (name.every((w, j) => words[i + j] === w)) return true
  }
  return false
}

/**
 * The food an ingredient line is about: the one whose matching name has the most words ("brown rice" beats
 * "rice"), and on a tie the one earlier in the list. Spelling must be right; a line that matches nothing
 * returns undefined.
 */
export function matchFood(line: string): Food | undefined {
  const words = wordsOf(line)
  let best: { food: Food; length: number } | undefined
  for (const { food, names } of compiled) {
    for (const name of names) {
      if (!containsRun(words, name)) continue
      if (!best || name.length > best.length || (name.length === best.length && food.rank < best.food.rank)) {
        best = { food, length: name.length }
      }
      break // names are longest-first, so this food's best match is found
    }
  }
  return best?.food
}
