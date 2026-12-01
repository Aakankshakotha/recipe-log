import { afterEach, describe, expect, it } from 'vitest'
import { BUILT_IN_FOODS, fromSeed, matchFood, setFoods } from './foods'
import { FOOD_SEED } from '../data/foods'

describe('matchFood', () => {
  const name = (line: string) => matchFood(line)?.name

  it('picks the longest matching name', () => {
    expect(name('1 cup brown rice')).toBe('brown rice')
    expect(name('1 cup basmati rice')).toBe('rice')
    expect(name('250 g whole-wheat penne')).toBe('whole wheat pasta')
    expect(name('100 g whole wheat flour')).toBe('whole wheat flour')
    expect(name('1 cup coconut milk')).toBe('coconut milk')
    expect(name('1 cup milk')).toBe('milk')
    expect(name('1 tbsp peanut butter')).toBe('peanut butter')
    expect(name('100 g cottage cheese')).toBe('cottage cheese')
    expect(name('2 tbsp icing sugar')).toBe('icing sugar')
  })

  it('recognises plurals and hyphens', () => {
    expect(name('2 tomatoes')).toBe('tomato')
    expect(name('1 cup chickpeas')).toBe('chickpea')
    expect(name('3 bananas')).toBe('banana')
    expect(name('1 cup rolled-oats')).toBe('oats')
  })

  it('lets seasonings win a tie, so a stock is not the meat in it', () => {
    expect(name('1 cup chicken stock')).toBe('stock')
    expect(name('2 tbsp tomato paste')).toBe('stock')
  })

  it('knows the common spellings listed for a food', () => {
    expect(name('200 g panner')).toBe('paneer')
    expect(name('1 cup dhal')).toBe('dal')
  })

  it('does not recognise a wrong spelling', () => {
    expect(name('200 g paneeer')).toBeUndefined()
    expect(name('1 cup chikpea')).toBeUndefined()
    expect(name('1 mystery item')).toBeUndefined()
  })

  it('does not match part of a longer word', () => {
    expect(name('1 cup peanuts')).toBe('peanut')
    expect(name('1 eggplant')).toBe('eggplant')
    expect(name('2 cups pears')).toBe('pear')
  })
})

describe('sprouts and other protein foods', () => {
  const name = (line: string) => matchFood(line)?.name

  it('treats sprouts as sprouts, not as the dry pulse', () => {
    expect(name('1 cup moong dal sprouts')).toBe('moong sprout')
    expect(name('1 cup sprouted moong')).toBe('moong sprout')
    expect(name('100 g mung bean sprouts')).toBe('moong sprout')
    expect(name('1 cup bean sprouts')).toBe('moong sprout')
    expect(name('1 cup chana sprouts')).toBe('chana sprout')
    expect(name('1 cup sprouted matki')).toBe('matki sprout')
    expect(name('1 cup mixed sprouts')).toBe('sprout')
    // ...while the dry pulse is still the pulse
    expect(name('1 cup moong dal')).toBe('moong')
    expect(name('1 cup moong')).toBe('moong')
    expect(name('1 cup toor dal')).toBe('dal')
  })

  it('knows more protein foods', () => {
    expect(name('200 g quinoa')).toBe('quinoa')
    expect(name('50 g besan')).toBe('besan')
    expect(name('100 g soya granules')).toBe('soya chunk')
    expect(name('1 cup greek yogurt')).toBe('greek yogurt')
    expect(name('2 tbsp milk powder')).toBe('milk powder')
    expect(name('1 fillet pomfret')).toBe('fish')
    expect(name('200 g goat meat')).toBe('mutton')
    expect(name('1 cup kala chana')).toBe('chickpea')
    expect(name('1 cup moth beans')).toBe('bean')
  })
})

describe('setFoods', () => {
  afterEach(() => setFoods(BUILT_IN_FOODS))

  it('switches to a different list, for instance one from the database', () => {
    setFoods([fromSeed({ name: 'jackfruit', groups: ['veg', 'fibre'], fibre: 2.6 }, 0)])
    expect(matchFood('200 g jackfruit')?.fibre).toBe(2.6)
    expect(matchFood('200 g paneer')).toBeUndefined()
  })
})

describe('the built-in list', () => {
  it('has no duplicate names', () => {
    const names = FOOD_SEED.map((f) => f.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('gives every food either a group or the ignore flag', () => {
    for (const f of FOOD_SEED) expect(f.ignore || (f.groups && f.groups.length > 0), f.name).toBeTruthy()
  })

  it('maps every name and spelling to its own food', () => {
    // Catches a spelling that a longer or earlier food would swallow
    const wrong: string[] = []
    for (const f of FOOD_SEED) {
      for (const n of [f.name, ...(f.aliases ?? [])]) {
        const hit = matchFood(n)
        if (hit?.name !== f.name) wrong.push(`${n} -> ${hit?.name}`)
      }
    }
    expect(wrong).toEqual([])
  })
})
