import { describe, expect, it } from 'vitest'
import { analyseNutrition } from './recipeNutrition'
import { improvementFor, labelsFor, pointsFor, sugarState } from './mealInsights'

const rice = analyseNutrition(['100 g rice', '30 g quinoa', '30 g moong sprouts'], 2) // the design's example
const text = (labels: { text: string }[]) => labels.map((l) => l.text)

describe('labelsFor', () => {
  it('labels the rice, quinoa and sprouts meal', () => {
    // about 6 g protein, 2 g fibre and no added sugar per serving, mostly carbs
    expect(text(labelsFor(rice))).toEqual(['Low Protein', 'Low Fibre', 'No Added Sugar', 'Carb Heavy'])
  })

  it('moves up a band with more servings eaten as one', () => {
    const one = analyseNutrition(['100 g rice', '30 g quinoa', '30 g moong sprouts'], 1)
    expect(text(labelsFor(one))).toContain('Moderate Protein') // about 12 g
    expect(text(labelsFor(one))).toContain('Good Fibre') // about 4 g
  })

  it('puts Balanced Meal first when the meal is balanced', () => {
    expect(text(labelsFor(rice, true))[0]).toBe('Balanced Meal')
    expect(text(labelsFor(rice, false))).not.toContain('Balanced Meal')
  })

  it('has no labels when nothing can be counted', () => {
    expect(labelsFor(analyseNutrition(['30 quinoa'], 2))).toEqual([])
  })

  it('flags sugar by the amount per serving', () => {
    expect(sugarState(0)).toBe('none')
    expect(sugarState(10)).toBe('low')
    expect(sugarState(15)).toBe('moderate')
    expect(sugarState(20)).toBe('high')
    const cake = analyseNutrition(['200 g maida', '100 g sugar', '2 eggs'], 4) // 25 g sugar each
    expect(text(labelsFor(cake))).toContain('High Sugar')
  })
})

describe('pointsFor', () => {
  it('turns the numbers into short sentences, with a tone each', () => {
    const points = pointsFor(rice)
    expect(points.some((p) => p.tone === 'good' && /No added sugar/.test(p.text))).toBe(true)
    expect(points.some((p) => p.tone === 'warn' && /Low protein/.test(p.text))).toBe(true)
  })
})

describe('improvementFor', () => {
  // Plenty of fibre but only 17 g of protein a serving: just protein is short
  const lowProtein = analyseNutrition(['120 g oats', '300 g broccoli', '200 g spinach'], 2)
  const names = (imp: { suggestions: { name: string }[] }) => imp.suggestions.map((x) => x.name)
  const gain = (imp: ReturnType<typeof improvementFor>, name: string, nutrient: 'protein' | 'fibre') =>
    imp.suggestions.find((x) => x.name === name)?.gains.find((g) => g.nutrient === nutrient)?.text

  it('works out the grams each add-on brings, for the whole recipe or per serving', () => {
    const total = improvementFor(lowProtein, 1)
    expect(gain(total, 'Paneer', 'protein')).toBe('+9 g protein') // 50 g at 18 g per 100 g
    expect(gain(total, 'Tofu', 'protein')).toBe('+8.1 g protein')
    const perServ = improvementFor(lowProtein, 1 / lowProtein.servings)
    expect(gain(perServ, 'Paneer', 'protein')).toBe('+4.5 g protein')
  })

  it('covers protein and fibre together when both are low, with the ones that help both first', () => {
    const imp = improvementFor(rice, 1) // about 6 g protein and 2 g fibre per serving
    expect(imp.title).toMatch(/protein and fibre/i)
    expect(names(imp).length).toBeLessThanOrEqual(6)
    // Dal, soya and sprouts-like foods add both; they should beat a food that adds only one
    const first = imp.suggestions[0]
    expect(first.gains.map((g) => g.nutrient).sort()).toEqual(['fibre', 'protein'])
  })

  it('leaves out what the recipe already has', () => {
    const withDal = analyseNutrition(['100 g rice', '60 g toor dal', '50 g paneer'], 2)
    const imp = improvementFor(withDal, 1)
    expect(names(imp)).not.toContain('Dal')
    expect(names(imp)).not.toContain('Chickpeas') // another pulse: the same kind of thing
    expect(names(imp)).not.toContain('Paneer')
  })

  it('leaves out egg for a vegetarian recipe, and egg and dairy for a vegan one', () => {
    expect(names(improvementFor(lowProtein, 1))).toContain('Egg')
    expect(names(improvementFor(lowProtein, 1, { vegetarian: true }))).not.toContain('Egg')
    expect(names(improvementFor(lowProtein, 1, { vegetarian: true }))).toContain('Paneer')
    const vegan = names(improvementFor(lowProtein, 1, { vegan: true }))
    expect(vegan).not.toContain('Egg')
    expect(vegan).not.toContain('Paneer')
    expect(vegan).not.toContain('Curd')
    expect(vegan).toContain('Tofu')
  })

  it('leaves out foods the family avoids', () => {
    expect(names(improvementFor(lowProtein, 1, { avoid: ['dairy'] }))).not.toContain('Paneer')
    expect(names(improvementFor(lowProtein, 1, { avoid: ['dairy'] }))).not.toContain('Curd')
    expect(names(improvementFor(lowProtein, 1, { avoid: ['egg'] }))).not.toContain('Egg')
    expect(names(improvementFor(lowProtein, 1, { avoid: ['soy'] }))).not.toContain('Tofu')
    expect(names(improvementFor(lowProtein, 1))).toContain('Tofu') // and it is there when nothing is avoided
  })

  it('only mentions the gap that exists', () => {
    // Plenty of protein, little fibre
    const chicken = analyseNutrition(['300 g chicken', '100 g rice'], 1)
    const imp = improvementFor(chicken, 1)
    expect(imp.title).toMatch(/fibre/i)
    expect(imp.suggestions.every((x) => x.gains.every((g) => g.nutrient === 'fibre'))).toBe(true)
  })

  it('adds notes for carbs, fat and sugar that an add-on will not fix', () => {
    const carbs = analyseNutrition(['1 cup toor dal', '1 cup rice', '2 carrots', '1 onion'], 4)
    expect(improvementFor(carbs, 1).notes.join(' ')).toMatch(/carb heavy/i)
    const cake = analyseNutrition(['300 g chicken', '200 g broccoli', '100 g brown rice', '100 g sugar'], 2)
    expect(improvementFor(cake, 1).notes.join(' ')).toMatch(/sugar/i)
  })

  it('says nothing needs adding for a well balanced meal', () => {
    const good = analyseNutrition(['300 g chicken', '100 g brown rice', '200 g broccoli', '100 g spinach'], 1)
    const imp = improvementFor(good, 1)
    expect(imp.suggestions).toEqual([])
    expect(imp.title).toMatch(/balanced/i)
  })

  it('says so when nothing fits the preferences', () => {
    const imp = improvementFor(rice, 1, { vegan: true, avoid: ['soy', 'nuts', 'gluten', 'dal', 'bean', 'chickpea', 'oat', 'chia', 'broccoli', 'spinach', 'sprout'] })
    expect(imp.notes.join(' ')).toMatch(/Nothing on our list/)
  })
})
