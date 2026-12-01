import { afterEach, describe, expect, it } from 'vitest'
import { BUILT_IN_FOODS, matchFood, setFoods } from './foods'
import { mergeFoods, rowToFood } from './foodsSource'

describe('rowToFood', () => {
  it('reads a row from the foods table', () => {
    const food = rowToFood({
      name: 'Jackfruit ',
      aliases: ['kathal'],
      groups: ['veg', 'fibre', 'nonsense'],
      ignore: false,
      fibre_per_100g: '2.6', // numeric columns can arrive as text
      sugar_fraction: null,
      cup: 165,
      rank: 500,
    })
    expect(food).toMatchObject({ name: 'jackfruit', aliases: ['kathal'], groups: ['veg', 'fibre'], fibre: 2.6, sugar: null, cup: 165, rank: 500 })
  })

  it('skips a row with no name', () => {
    expect(rowToFood({ name: '  ', groups: ['veg'] })).toBeNull()
    expect(rowToFood({ groups: ['veg'] })).toBeNull()
  })
})

describe('mergeFoods', () => {
  afterEach(() => setFoods(BUILT_IN_FOODS))

  it('ignores a database spelling that belongs to a different built-in food', () => {
    // A table loaded from an older version: its "chicken" row still lists beef, mutton and a spelling of its own
    const stale = rowToFood({ name: 'chicken', aliases: ['beef', 'mutton', 'pork', 'murgh'], groups: ['protein', 'strong'] })!
    setFoods(mergeFoods(BUILT_IN_FOODS, [stale]))
    expect(matchFood('200 g beef')?.name).toBe('beef')
    expect(matchFood('200 g mutton')?.name).toBe('mutton')
    expect(matchFood('200 g pork')?.name).toBe('pork')
    expect(matchFood('200 g murgh')?.name).toBe('chicken') // its own new spelling still works
  })


  it('adds new foods and lets a row replace the built-in food of the same name', () => {
    const jackfruit = rowToFood({ name: 'jackfruit', groups: ['veg', 'fibre'], fibre_per_100g: 2.6 })!
    const dal = rowToFood({ name: 'dal', aliases: ['dhal', 'daal'], groups: ['protein', 'strong', 'fibre'], fibre_per_100g: 12 })!
    const merged = mergeFoods(BUILT_IN_FOODS, [jackfruit, dal])
    expect(merged.length).toBe(BUILT_IN_FOODS.length + 1)
    setFoods(merged)
    expect(matchFood('200 g jackfruit')?.name).toBe('jackfruit')
    expect(matchFood('1 cup daal')?.fibre).toBe(12) // the new spelling works, with the edited value
    expect(matchFood('200 g paneer')).toBeDefined() // everything else is still there
  })
})
