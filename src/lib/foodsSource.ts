import { BUILT_IN_FOODS, currentFoods, setFoods, type Food, type Group, type Micros } from './foods'
import { getClient, syncAvailable } from './syncClient'

/**
 * Where the list of foods comes from: the built-in list, plus whatever is in the `foods` table in Supabase.
 * The table's list is saved on the device, so it also works offline.
 */

const CACHE_KEY = 'recipe-log:foods:v1'
const GROUPS: Group[] = ['protein', 'strong', 'mild', 'veg', 'grain', 'fibre', 'sugar', 'fat']

export interface FoodsStatus {
  /** Foods that come from the database (new, or replacing a built-in one). */
  fromDatabase: number
  total: number
  updated: Date | null
  error: string | null
}

let status: FoodsStatus = { fromDatabase: 0, total: BUILT_IN_FOODS.length, updated: null, error: null }
export const foodsStatus = () => status

interface Row {
  name?: unknown
  aliases?: unknown
  groups?: unknown
  ignore?: unknown
  fibre_per_100g?: unknown
  sugar_fraction?: unknown
  tsp?: unknown
  tbsp?: unknown
  cup?: unknown
  ml?: unknown
  piece?: unknown
  energy_kcal?: unknown
  protein_g?: unknown
  carbs_g?: unknown
  fat_g?: unknown
  micros?: unknown
  rank?: unknown
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

const MICRO_KEYS: (keyof Micros)[] = ['fe', 'ca', 'mg', 'k', 'fol', 'c', 'a', 'b12']

function microsOf(v: unknown): Micros {
  if (!v || typeof v !== 'object') return {}
  const out: Micros = {}
  for (const key of MICRO_KEYS) {
    const n = num((v as Record<string, unknown>)[key])
    if (n != null) out[key] = n
  }
  return out
}

/** A row from the table as a Food, or null if it is unusable. Unknown groups are dropped. */
export function rowToFood(row: Row): Food | null {
  if (typeof row.name !== 'string' || !row.name.trim()) return null
  return {
    name: row.name.trim().toLowerCase(),
    aliases: strings(row.aliases).map((a) => a.toLowerCase()),
    groups: strings(row.groups).filter((g): g is Group => (GROUPS as string[]).includes(g)),
    ignore: row.ignore === true,
    fibre: num(row.fibre_per_100g),
    sugar: num(row.sugar_fraction),
    tsp: num(row.tsp),
    tbsp: num(row.tbsp),
    cup: num(row.cup),
    ml: num(row.ml),
    piece: num(row.piece),
    kcal: num(row.energy_kcal),
    protein: num(row.protein_g),
    carbs: num(row.carbs_g),
    fat: num(row.fat_g),
    micros: microsOf(row.micros),
    rank: num(row.rank) ?? 1000,
  }
}

/**
 * The built-in foods with the database's changes on top. A database row replaces the built-in food of the same
 * name field by field: a value the row leaves empty keeps the built-in one, so a row that predates the
 * nutrition columns never wipes them out. A new name adds a food.
 */
export function mergeFoods(builtIn: Food[], database: Food[]): Food[] {
  const byName = new Map(builtIn.map((f) => [f.name, f]))
  // Every spelling a built-in food already owns. A database row may not claim one for a different food: a table
  // loaded from an older version of the list can still carry spellings that have since moved to their own food
  // (the old "chicken" row listed beef and mutton), and they must not pull those ingredients back.
  const owner = new Map<string, string>()
  for (const f of builtIn) for (const spelling of [f.name, ...f.aliases]) owner.set(spelling, f.name)

  for (const row of database) {
    const base = byName.get(row.name)
    if (!base) {
      byName.set(row.name, row)
      continue
    }
    const aliases = row.aliases.filter((a) => (owner.get(a) ?? row.name) === row.name)
    byName.set(row.name, {
      ...base,
      aliases: aliases.length ? [...new Set([...base.aliases, ...aliases])] : base.aliases,
      groups: row.groups.length ? row.groups : base.groups,
      ignore: row.ignore || base.ignore,
      fibre: row.fibre ?? base.fibre,
      sugar: row.sugar ?? base.sugar,
      tsp: row.tsp ?? base.tsp,
      tbsp: row.tbsp ?? base.tbsp,
      cup: row.cup ?? base.cup,
      ml: row.ml ?? base.ml,
      piece: row.piece ?? base.piece,
      kcal: row.kcal ?? base.kcal,
      protein: row.protein ?? base.protein,
      carbs: row.carbs ?? base.carbs,
      fat: row.fat ?? base.fat,
      micros: { ...base.micros, ...row.micros },
      rank: row.rank,
    })
  }
  return [...byName.values()]
}

function apply(database: Food[], updated: Date | null) {
  const merged = mergeFoods(BUILT_IN_FOODS, database)
  setFoods(merged)
  status = { fromDatabase: database.length, total: merged.length, updated, error: null }
}

/** Use the list saved from the last visit, if any. Quick and offline, so call it before the first screen. */
export function loadCachedFoods() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { rows: Row[]; updated: string } | null
    if (!raw || !Array.isArray(raw.rows)) return
    const foods = raw.rows.map(rowToFood).filter((f): f is Food => !!f)
    if (foods.length) apply(foods, new Date(raw.updated))
  } catch {
    // A damaged cache just means we use the built-in list
  }
}

/** Download the shared list from Supabase, save it, and switch to it. Keeps the current list on any failure. */
export async function refreshFoods(): Promise<FoodsStatus> {
  if (!syncAvailable) return status
  try {
    const client = await getClient()
    const { data, error } = await client.from('foods').select('*').order('rank')
    if (error) throw error
    const rows = (data ?? []) as Row[]
    const foods = rows.map(rowToFood).filter((f): f is Food => !!f)
    const updated = new Date()
    localStorage.setItem(CACHE_KEY, JSON.stringify({ rows, updated: updated.toISOString() }))
    apply(foods, updated)
  } catch (e) {
    const message = e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Could not load the food list'
    status = { ...status, total: currentFoods().length, error: message }
  }
  return status
}
