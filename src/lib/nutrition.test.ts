import { describe, expect, it } from 'vitest'
import { NUTRITION_FILTERS, analyseRecipe, tagIngredient } from './nutrition'
import { analyseNutrition } from './recipeNutrition'

describe('tagIngredient', () => {
  it.each([
    ['200 g paneer', ['protein', 'strong']],
    ['1 cup chickpeas', ['protein', 'strong', 'fibre']],
    ['2 cups spinach', ['veg', 'fibre']],
    ['1 cup basmati rice', ['grain']],
    ['1 cup brown rice', ['grain', 'fibre']],
    ['2 tbsp sugar', ['sugar']],
    ['1 tbsp peanut butter', ['fat', 'fibre', 'protein', 'mild']],
    ['1 cup milk', ['protein', 'mild']],
    ['30 g parmesan', ['protein', 'mild']],
    ['1 eggplant', ['veg', 'fibre']],
    ['2 eggs', ['protein', 'strong']],
    ['200 g panner', ['protein', 'strong']],
    ['2 tomatoes', ['veg', 'fibre']],
    ['3 potatoes', ['grain']],
    ['1 red bell pepper', ['veg', 'fibre']],
    ['1 cup chicken stock', []],
    ['1 tsp turmeric', []],
    ['1 scoop protein powder', ['protein', 'strong']],
  ])('%s', (line, tags) => {
    expect(tagIngredient(line).tags).toEqual(tags)
  })

  it('does not mistake peanut or eggplant for peas or eggs', () => {
    expect(tagIngredient('1 cup peanuts').tags).not.toContain('veg')
    expect(tagIngredient('1 eggplant').tags).not.toContain('protein')
  })

  it('leaves unknown ingredients out', () => {
    expect(tagIngredient('1 mystery item')).toMatchObject({ recognised: false, tags: [] })
  })
})

describe('sprouts and quinoa', () => {
  it('counts moong sprouts as a mild protein, a vegetable and a little fibre', () => {
    expect(tagIngredient('1 cup moong dal sprouts').tags).toEqual(['protein', 'mild', 'veg', 'fibre'])
    const n = analyseRecipe(['1 cup moong dal sprouts'], 1)
    expect(n.proteinPoints).toBe(0.5)
    expect(n.fibre.totalGrams).toBeCloseTo(1.9, 1) // 104 g x 1.8%, far less than dry moong
  })

  it('counts chana sprouts as a main protein', () => {
    expect(tagIngredient('1 cup chana sprouts').tags).toEqual(['protein', 'strong', 'veg', 'fibre'])
  })

  it('counts quinoa as a grain with some protein', () => {
    expect(tagIngredient('1 cup quinoa').tags).toEqual(['grain', 'fibre', 'protein', 'mild'])
    const n = analyseRecipe(['1 cup quinoa', '1 cup moong dal sprouts', '1 cucumber'], 2)
    expect(n.proteinPoints).toBe(1) // quinoa 0.5 + sprouts 0.5
    expect(n.balanced).toBe(true)
  })
})

describe('analyseRecipe', () => {
  it('lists ingredients it could not place', () => {
    expect(analyseRecipe(['Mystery root', '1 cup rice']).unrecognised).toEqual(['Mystery root'])
    expect(analyseRecipe(['1 tsp salt', '1 cup rice']).unrecognised).toEqual([])
  })

  describe('without amounts (judged by which food groups are present)', () => {
    it('calls dal, rice and vegetables balanced and fibre-rich', () => {
      const n = analyseRecipe(['Toor dal', 'Rice', 'Carrot', 'Onion', 'Cumin', 'Salt'], 4)
      expect(n.measured).toBe(false)
      expect(n.balanced).toBe(true)
      expect(n.highFibre).toBe(true)
      expect(n.missing).toEqual([])
    })

    it('says what a pasta dish is missing', () => {
      const n = analyseRecipe(['Pasta', 'Olive oil', 'Oregano', 'Garlic'])
      expect(n.balanced).toBe(false)
      expect(n.missing).toEqual(['protein', 'veg'])
    })

    it('needs two main protein foods to be protein-rich', () => {
      expect(analyseRecipe(['Paneer', 'Rice', 'Onion']).highProtein).toBe(false)
      expect(analyseRecipe(['Paneer', 'Eggs', 'Rice']).highProtein).toBe(true)
      expect(analyseRecipe(['Toor dal', 'Paneer']).highProtein).toBe(true)
    })

    it('counts milk, yogurt, cheese and nuts as half a protein food', () => {
      // A kheer: milk and yogurt are only 1 point in total
      expect(analyseRecipe(['Milk', 'Yogurt', 'Rice']).proteinPoints).toBe(1)
      expect(analyseRecipe(['Milk', 'Yogurt', 'Rice']).highProtein).toBe(false)
      expect(analyseRecipe(['Eggs', 'Milk']).highProtein).toBe(false) // 1 + 0.5
      expect(analyseRecipe(['Eggs', 'Milk', 'Yogurt']).highProtein).toBe(true) // 1 + 0.5 + 0.5
    })

    it('does not count a lone mild protein as the protein a balanced meal needs', () => {
      const raita = analyseRecipe(['Yogurt', 'Cucumber', 'Rice'])
      expect(raita.missing).toContain('protein')
      expect(raita.balanced).toBe(false)
    })
  })

  describe('with amounts (judged by the real grams per serving)', () => {
    // The recipe from the screenshots: soya chunk, moong sprouts, palak, carrot, peas, cauliflower, potato, quinoa
    const meal = [
      '10 g soya chunk', '40 g moong sprouts', '60 g palak', '50 g carrot', '50 g peas',
      '60 g cauliflower', '80 g potato', '20 g quinoa',
    ]

    it('calls a meal moderate in protein when it has 10 to 20 g a serving', () => {
      const n = analyseRecipe(meal, 1)
      expect(n.measured).toBe(true)
      expect(n.proteinGrams).toBeGreaterThanOrEqual(10)
      expect(n.proteinGrams).toBeLessThan(20)
      expect(n.proteinLevel).toBe('moderate')
      expect(n.highProtein).toBe(false)
    })

    it('agrees with the Nutrition Overview about protein, fibre and sugar', () => {
      const n = analyseRecipe(meal, 1)
      const o = analyseNutrition(meal, 1)
      expect(n.proteinGrams).toBeCloseTo(o.total.protein, 5)
      expect(n.fibre.gramsPerServing).toBeCloseTo(o.total.fibre, 1)
    })

    it('judges high protein by grams, not by how many protein foods there are', () => {
      expect(analyseRecipe(['200 g paneer', '1 cup rice', '1 onion'], 1).highProtein).toBe(true) // 36 g
      expect(analyseRecipe(['200 g paneer', '1 cup rice', '1 onion'], 4).highProtein).toBe(false) // 9 g each
      expect(analyseRecipe(['1 cup toor dal', '200 g paneer'], 6).proteinLevel).toBe('moderate')
    })

    it('needs protein, fibre, vegetables and sensible carbs to be balanced', () => {
      const balanced = analyseRecipe(['100 g toor dal', '80 g rice', '150 g carrots', '100 g spinach', '1 tbsp oil'], 1)
      expect(balanced.balanced).toBe(true)
      expect(balanced.missing).toEqual([])
    })

    it('does not call dal, rice and a little sabzi balanced when it is mostly carbs', () => {
      const n = analyseRecipe(['1 cup toor dal', '1 cup rice', '2 carrots', '1 onion'], 4)
      expect(n.balanced).toBe(false)
      expect(n.ease).toEqual(['carbs']) // about 80% of the calories
    })

    it('asks for protein and vegetables when pasta with oil has none', () => {
      const n = analyseRecipe(['100 g pasta', '1 tbsp olive oil'], 2)
      expect(n.balanced).toBe(false)
      expect(n.missing).toEqual(expect.arrayContaining(['protein', 'veg']))
    })

    it('falls back to the food groups when an ingredient has no amount it can weigh', () => {
      const n = analyseRecipe(['100 g rice', '30 quinoa'], 2)
      expect(n.measured).toBe(false)
    })
  })

  it('judges fibre by amount per serving, not by how many fibre foods there are', () => {
    // 86 g wheat flour + 32 g ragi is about 13.4 g of fibre
    const bread = ['86 gm wheat flour', '32 gm ragi', '4 g yeast', '28 gm oil', '120 ml water', '30 ml milk']
    expect(analyseRecipe(bread, 2).highFibre).toBe(true) // about 6.7 g each
    expect(analyseRecipe(bread, 4).highFibre).toBe(false) // about 3.3 g each...
    expect(analyseRecipe(bread, 4).fibre.level).toBe('moderate') // ...a good source
    expect(analyseRecipe(bread, 8).fibre.level).toBe('low') // about 1.7 g each
  })

  it('does not call a tiny amount of fibre foods fibre-rich', () => {
    expect(analyseRecipe(['1 tbsp oats', '1 tsp chia seeds', '1 slice tomato'], 2).highFibre).toBe(false)
  })

  it('falls back to counting fibre foods when there are no amounts to measure', () => {
    expect(analyseRecipe(['Carrot', 'Onion', 'Rice'], 2).fibre.level).toBe('unknown')
    expect(analyseRecipe(['Carrot', 'Onion', 'Rice'], 2).highFibre).toBe(true)
    expect(analyseRecipe(['Carrot', 'Rice'], 2).highFibre).toBe(false)
  })

  it('does not call a sweet bake balanced when it is high in sugar', () => {
    const n = analyseRecipe(['2 cups flour', '3 bananas', '1 cup sugar', '1 cup almonds', '2 eggs'], 4)
    expect(n.sugar.level).toBe('high') // 200 g / 4 = 50 g a serving
    expect(n.balanced).toBe(false)
  })

  it('does not judge a recipe with almost no ingredients', () => {
    const n = analyseRecipe(['1 tsp salt', '1 cup water'])
    expect(n.enough).toBe(false)
    expect(n.balanced).toBe(false)
  })

  it('does not label a single ingredient protein- or fibre-rich', () => {
    const n = analyseRecipe(['Dal'])
    expect(n.highProtein).toBe(false)
    expect(n.highFibre).toBe(false) // no amount, and only one fibre food
  })
})

describe('sugar filters', () => {
  const pick = (key: string, ingredients: string[], servings = 2) =>
    NUTRITION_FILTERS.find((f) => f.key === key)!.test(analyseRecipe(ingredients, servings))

  it('only says "no added sugar" when there are enough known ingredients', () => {
    expect(pick('nosugar', ['Panner', 'Potato', 'Cheese'])).toBe(true) // three known ingredients, none sweet
    expect(pick('nosugar', ['1 cup rice', '1 onion', '1 cup toor dal'])).toBe(true)
    expect(pick('nosugar', ['Potato', 'Cheese'])).toBe(false)
  })

  it('keeps "low sugar" for recipes that really contain a little sweetener', () => {
    expect(pick('lowsugar', ['1 cup rice', '1 onion', '1 cup toor dal'])).toBe(false)
    expect(pick('lowsugar', ['2 cups rice flour', '1 tsp sugar', '1 cup urad dal'], 4)).toBe(true)
    expect(pick('highsugar', ['2 cups flour', '1 cup sugar', '2 eggs'], 4)).toBe(true)
  })
})
