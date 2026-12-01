/**
 * The built-in list of foods the nutrition labels are worked out from. It is also what fills the `foods` table
 * in Supabase (see supabase/foods.sql), and the fallback when the app can't reach the database.
 *
 * One row per food. The calculations read three things from a row:
 *  - groups: what kind of food it is (protein, vegetable, grain…), used for "balanced", "high protein" and so on
 *  - fibre: grams of fibre per 100 g of the raw or dry food
 *  - sugar: the share of the food's weight that is ADDED sugar (sugar, honey, syrups…)
 * and the spoon, cup and piece weights turn "2 tbsp" or "1 carrot" into grams.
 *
 * Matching: an ingredient line is matched to the food with the longest matching name or spelling, so
 * "brown rice" beats "rice" and "whole wheat pasta" beats "wheat". When two are equally long, the food
 * that comes first in this list wins, which is why seasonings come before everything else.
 * Spellings must be right: an ingredient that matches nothing is reported as "not recognised".
 *
 * Fibre values: typical figures from India's IFCT 2017 (atta, ragi) and the USDA food tables.
 * Calories, protein, carbs, fat and the eight vitamins and minerals live in `nutrients.ts`, keyed by food name.
 */

import { NUTRIENTS } from './nutrients.ts'

export type Group = 'protein' | 'strong' | 'mild' | 'veg' | 'grain' | 'fibre' | 'sugar' | 'fat'

export interface FoodSeed {
  name: string
  /** Other names and spellings that mean the same food. The name itself always matches too. */
  aliases?: string[]
  groups?: Group[]
  /** Seasonings and liquids: recognised, but they say nothing about nutrition. */
  ignore?: boolean
  fibre?: number
  sugar?: number
  tsp?: number
  tbsp?: number
  cup?: number
  ml?: number
  piece?: number
  /** Per 100 g: energy (kcal), protein, carbs and fat (g). Filled in from `nutrients.ts`. */
  kcal?: number
  protein?: number
  carbs?: number
  fat?: number
  /** Per 100 g: fe, ca, mg, k (mg), fol (µg DFE), c (mg), a (µg RAE), b12 (µg). */
  micros?: Micros
}

export interface Micros {
  fe?: number
  ca?: number
  mg?: number
  k?: number
  fol?: number
  c?: number
  a?: number
  b12?: number
}

const MAIN_PROTEIN: Group[] = ['protein', 'strong']
const PULSE: Group[] = ['protein', 'strong', 'fibre']
const NUT: Group[] = ['fat', 'fibre', 'protein', 'mild']
const MILD_PROTEIN: Group[] = ['protein', 'mild']
const WHOLE_GRAIN: Group[] = ['grain', 'fibre']
const PRODUCE: Group[] = ['veg', 'fibre']

const SEED_ROWS: FoodSeed[] = [
  // ---- Seasonings, aromatics and liquids: recognised but ignored ----
  { name: 'salt', aliases: ['pepper', 'peppercorn', 'black pepper', 'white pepper'], ignore: true },
  { name: 'water', aliases: ['ice'], ignore: true },
  { name: 'stock', aliases: ['broth', 'bouillon', 'vinegar', 'soy sauce', 'ketchup', 'sauce', 'paste'], ignore: true },
  { name: 'garlic', aliases: ['ginger', 'chilli', 'chili', 'chilly', 'chilies'], ignore: true },
  {
    name: 'turmeric',
    aliases: ['haldi', 'cumin', 'jeera', 'masala', 'powder', 'paprika', 'coriander seed', 'cardamom', 'cinnamon', 'clove', 'mustard', 'hing', 'asafoetida', 'saffron'],
    ignore: true,
  },
  {
    name: 'oregano',
    aliases: ['thyme', 'rosemary', 'basil', 'parsley', 'mint', 'cilantro', 'coriander', 'curry leaf', 'curry leave', 'bay leaf', 'bay leave', 'herb', 'spice'],
    ignore: true,
  },
  { name: 'lemon', aliases: ['lime', 'zest', 'vanilla', 'essence', 'extract', 'yeast', 'baking', 'stevia', 'sweetener'], ignore: true },

  // ---- Added sugars ----
  { name: 'icing sugar', aliases: ['powdered sugar', 'confectioners'], groups: ['sugar'], sugar: 1, tsp: 2.5, tbsp: 7.5, cup: 120 },
  { name: 'sugar', aliases: ['caster', 'castor', 'brown sugar', 'demerara', 'muscovado'], groups: ['sugar'], sugar: 1, tsp: 4.2, tbsp: 12.5, cup: 200 },
  { name: 'jaggery', aliases: ['gur', 'gud'], groups: ['sugar'], sugar: 0.9, tsp: 4, tbsp: 12, cup: 190 },
  { name: 'honey', groups: ['sugar'], sugar: 0.82, tsp: 7, tbsp: 21, cup: 340, ml: 1.4 },
  {
    name: 'syrup',
    aliases: ['maple syrup', 'agave syrup', 'golden syrup', 'corn syrup', 'date syrup', 'molasses'],
    groups: ['sugar'],
    sugar: 0.65,
    tsp: 7,
    tbsp: 20,
    cup: 315,
    ml: 1.3,
  },
  { name: 'condensed milk', groups: ['sugar'], sugar: 0.55, tsp: 6, tbsp: 19, cup: 300, ml: 1.3 },
  { name: 'caramel', aliases: ['nutella', 'dulce de leche'], groups: ['sugar'], sugar: 0.55, tsp: 6, tbsp: 19, cup: 300 },
  { name: 'chocolate', aliases: ['choco', 'chocolate chip'], groups: ['sugar'], sugar: 0.45, tsp: 4, tbsp: 11, cup: 170 },
  { name: 'jam', aliases: ['jelly', 'marmalade', 'preserve'], groups: ['sugar'], sugar: 0.6, tsp: 7, tbsp: 20, cup: 320 },
  { name: 'frosting', aliases: ['icing'], groups: ['sugar'], sugar: 0.7, tbsp: 16, cup: 250 },
  { name: 'ice cream', groups: ['sugar'], sugar: 0.21, tbsp: 8, cup: 130 },
  { name: 'marshmallow', groups: ['sugar'], sugar: 0.6, cup: 50 },
  { name: 'biscuit', aliases: ['cookie'], groups: ['sugar'], sugar: 0.25, cup: 100 },
  { name: 'gulab jamun', aliases: ['gulab', 'halwa', 'kheer', 'payasam'], groups: ['sugar'], sugar: 0.35 },
  { name: 'candy', aliases: ['sprinkles'], groups: ['sugar'], sugar: 0.8, tbsp: 12, cup: 190 },

  // ---- Main protein: meat, fish, eggs, paneer, tofu ----
  { name: 'chicken', aliases: ['turkey', 'duck'], groups: MAIN_PROTEIN },
  { name: 'mutton', aliases: ['lamb', 'goat', 'chevon', 'venison', 'veal'], groups: MAIN_PROTEIN },
  { name: 'beef', groups: MAIN_PROTEIN },
  { name: 'pork', aliases: ['bacon', 'ham', 'sausage', 'salami', 'pepperoni'], groups: MAIN_PROTEIN },
  { name: 'mince', aliases: ['keema'], groups: MAIN_PROTEIN },
  { name: 'liver', groups: MAIN_PROTEIN },
  { name: 'fish', aliases: ['cod', 'rohu', 'pomfret', 'hilsa', 'tilapia', 'trout', 'basa', 'surmai', 'kingfish'], groups: MAIN_PROTEIN },
  { name: 'salmon', groups: MAIN_PROTEIN },
  { name: 'tuna', groups: MAIN_PROTEIN },
  { name: 'prawn', aliases: ['shrimp'], groups: MAIN_PROTEIN },
  { name: 'crab', aliases: ['lobster', 'squid', 'octopus'], groups: MAIN_PROTEIN },
  { name: 'sardine', aliases: ['mackerel', 'anchovy'], groups: MAIN_PROTEIN },
  { name: 'egg', aliases: ['omelette', 'omelet'], groups: MAIN_PROTEIN, piece: 50 },
  { name: 'paneer', aliases: ['panner', 'paner', 'panir', 'pannir'], groups: MAIN_PROTEIN },
  { name: 'cottage cheese', groups: MAIN_PROTEIN },
  { name: 'tofu', aliases: ['tempeh'], groups: MAIN_PROTEIN },
  { name: 'seitan', groups: MAIN_PROTEIN },
  {
    name: 'soya chunk',
    aliases: ['soy chunk', 'nutrela', 'soya granule', 'soy granule', 'soya nugget', 'meal maker'],
    groups: MAIN_PROTEIN,
    tbsp: 7,
    cup: 40,
  },
  { name: 'protein powder', aliases: ['whey', 'casein', 'pea protein', 'soy protein'], groups: MAIN_PROTEIN },

  // ---- Pulses: protein and fibre together (fibre per 100 g dry) ----
  { name: 'chickpea', aliases: ['chana', 'garbanzo', 'chole', 'hummus', 'kala chana', 'black chickpea', 'kabuli'], groups: PULSE, fibre: 12.2, cup: 200, tbsp: 12 },
  { name: 'rajma', aliases: ['kidney bean'], groups: PULSE, fibre: 15.2, cup: 185, tbsp: 11 },
  { name: 'black bean', groups: PULSE, fibre: 15.5, cup: 190, tbsp: 12 },
  { name: 'moong', aliases: ['mung'], groups: PULSE, fibre: 16.3, cup: 200, tbsp: 12 },
  { name: 'urad', groups: PULSE, fibre: 18.3, cup: 200, tbsp: 12 },
  { name: 'masoor', aliases: ['red lentil'], groups: PULSE, fibre: 10.7, cup: 200, tbsp: 12 },
  { name: 'dal', aliases: ['dhal', 'toor', 'tur', 'arhar', 'lentil'], groups: PULSE, fibre: 13, cup: 200, tbsp: 12 },
  { name: 'soybean', aliases: ['soya bean', 'edamame'], groups: PULSE, fibre: 9.3, cup: 185, tbsp: 11 },
  {
    name: 'bean',
    aliases: ['pinto', 'lobia', 'black eyed', 'baked bean', 'moth bean', 'matki', 'kulthi', 'horse gram', 'cowpea', 'fava bean', 'broad bean', 'lima bean', 'navy bean', 'white bean', 'cannellini', 'adzuki', 'split pea'],
    groups: PULSE,
    fibre: 8,
  },
  { name: 'besan', aliases: ['chickpea flour', 'gram flour', 'sattu'], groups: PULSE, fibre: 10.8, cup: 92, tbsp: 6, tsp: 2 },

  // ---- Sprouts: mostly water, so far less protein and fibre than the dry pulse ----
  {
    name: 'moong sprout',
    aliases: [
      'mung sprout', 'mung bean sprout', 'moong dal sprout', 'moong bean sprout', 'green gram sprout',
      'sprouted moong', 'sprouted moong dal', 'sprouted mung', 'sprouted mung bean', 'sprouted green gram',
      'bean sprout', 'beansprout',
    ],
    groups: ['protein', 'mild', 'veg', 'fibre'],
    fibre: 1.8,
    cup: 104,
    tbsp: 6.5,
  },
  {
    name: 'chana sprout',
    aliases: ['sprouted chana', 'sprouted chickpea', 'chickpea sprout', 'kala chana sprout', 'sprouted kala chana', 'black chickpea sprout'],
    groups: ['protein', 'strong', 'veg', 'fibre'],
    fibre: 5,
  },
  {
    name: 'matki sprout',
    aliases: ['sprouted matki', 'moth bean sprout', 'sprouted moth bean', 'matki usal'],
    groups: ['protein', 'mild', 'veg', 'fibre'],
  },
  {
    name: 'sprout',
    aliases: ['mixed sprout', 'sprouted beans', 'sprouted pulses', 'sprouted lentil', 'sprouted legumes', 'alfalfa sprout'],
    groups: ['protein', 'mild', 'veg', 'fibre'],
    fibre: 1.8,
    cup: 104,
    tbsp: 6.5,
  },

  // ---- Nuts and seeds: fat and fibre, with a little protein ----
  { name: 'chia', aliases: ['chia seed'], groups: NUT, fibre: 34.4, tbsp: 12, tsp: 4 },
  { name: 'flax', aliases: ['flaxseed', 'linseed', 'alsi', 'flax seed'], groups: NUT, fibre: 27.3, tbsp: 10, tsp: 3.4 },
  { name: 'sesame', aliases: ['til', 'sesame seed'], groups: NUT, fibre: 11.8, tbsp: 9, tsp: 3 },
  { name: 'hemp seed', aliases: ['hemp heart'], groups: NUT, fibre: 4, tbsp: 10 },
  { name: 'tahini', aliases: ['sesame paste'], groups: NUT, fibre: 9.3, tbsp: 15, tsp: 5 },
  { name: 'sunflower seed', groups: NUT, fibre: 8.6, tbsp: 9, cup: 140 },
  { name: 'pumpkin seed', groups: NUT, fibre: 6, tbsp: 8, cup: 130 },
  { name: 'almond', groups: NUT, fibre: 12.5, cup: 143, tbsp: 9, piece: 1.2 },
  { name: 'peanut butter', groups: NUT, fibre: 6, tbsp: 16, tsp: 5.3 },
  { name: 'peanut', groups: NUT, fibre: 8.5, cup: 146, tbsp: 9 },
  { name: 'walnut', groups: NUT, fibre: 6.7, cup: 117, tbsp: 7.5, piece: 4 },
  { name: 'pistachio', groups: NUT, fibre: 10, cup: 123, tbsp: 8 },
  { name: 'cashew', groups: NUT, fibre: 3.3, cup: 130, tbsp: 8, piece: 1.5 },
  { name: 'pecan', groups: NUT, fibre: 9.6, cup: 109, tbsp: 7 },
  { name: 'hazelnut', groups: NUT, fibre: 9.7, cup: 135, tbsp: 8.5 },
  { name: 'macadamia', groups: NUT, fibre: 8.6, cup: 134, tbsp: 8.5 },
  { name: 'nut', aliases: ['seed'], groups: NUT },
  { name: 'coconut milk', groups: ['fat'], fibre: 2.2, cup: 240, tbsp: 15, ml: 1 },
  { name: 'coconut', groups: ['fat', 'fibre'], fibre: 9, cup: 80, tbsp: 5 },
  { name: 'avocado', groups: ['fat', 'fibre'], fibre: 6.7, piece: 150 },

  // ---- Milk and yogurt: some protein, but not a main source ----
  { name: 'yogurt', aliases: ['yoghurt', 'curd', 'dahi'], groups: MILD_PROTEIN, cup: 245, tbsp: 15 },
  { name: 'greek yogurt', groups: MILD_PROTEIN, cup: 245, tbsp: 15 },
  { name: 'buttermilk', aliases: ['chaas', 'chaach'], groups: MILD_PROTEIN, cup: 245, ml: 1 },
  { name: 'lassi', aliases: ['skyr', 'kefir'], groups: MILD_PROTEIN },
  { name: 'cheese', aliases: ['cheddar'], groups: MILD_PROTEIN, tbsp: 7, cup: 113 },
  { name: 'parmesan', groups: MILD_PROTEIN, tbsp: 5, cup: 100 },
  { name: 'mozzarella', groups: MILD_PROTEIN, cup: 112 },
  { name: 'feta', aliases: ['halloumi'], groups: MILD_PROTEIN, cup: 150 },
  { name: 'ricotta', groups: MILD_PROTEIN, cup: 246 },
  { name: 'milk', groups: MILD_PROTEIN, cup: 244, ml: 1.03 },
  { name: 'milk powder', groups: MILD_PROTEIN, tbsp: 7, cup: 120 },
  { name: 'khoya', aliases: ['mawa'], groups: MILD_PROTEIN },

  // ---- Fats ----
  { name: 'oil', aliases: ['lard'], groups: ['fat'], tsp: 4.5, tbsp: 13.5, cup: 218, ml: 0.92 },
  { name: 'ghee', groups: ['fat'], tsp: 4.7, tbsp: 14, cup: 205 },
  { name: 'butter', groups: ['fat'], tsp: 4.7, tbsp: 14.2, cup: 227 },
  { name: 'cream', groups: ['fat'], tbsp: 15, cup: 238, ml: 1 },
  { name: 'mayonnaise', groups: ['fat'], tbsp: 14 },

  // ---- Whole grains and other fibre-rich starches ----
  { name: 'whole wheat pasta', aliases: ['whole wheat penne', 'whole wheat spaghetti', 'whole wheat macaroni'], groups: WHOLE_GRAIN, fibre: 8, cup: 100 },
  { name: 'whole wheat bread', aliases: ['brown bread', 'multigrain bread'], groups: WHOLE_GRAIN, fibre: 6.9, piece: 30 },
  { name: 'whole wheat flour', aliases: ['whole wheat', 'wholemeal', 'whole grain', 'atta', 'wheat flour', 'wheat'], groups: WHOLE_GRAIN, fibre: 11.4, cup: 120, tbsp: 7.5 },
  { name: 'ragi', aliases: ['finger millet'], groups: WHOLE_GRAIN, fibre: 11.2, cup: 120, tbsp: 7.5 },
  { name: 'jowar', aliases: ['sorghum'], groups: WHOLE_GRAIN, fibre: 10.2, cup: 120, tbsp: 7.5 },
  { name: 'bajra', aliases: ['pearl millet'], groups: WHOLE_GRAIN, fibre: 11.5, cup: 120, tbsp: 7.5 },
  { name: 'millet', aliases: ['foxtail', 'kodo', 'barnyard', 'little millet', 'kutki', 'samai'], groups: WHOLE_GRAIN, fibre: 8.5, cup: 180, tbsp: 11 },
  { name: 'oats', aliases: ['oat', 'oatmeal', 'rolled oats'], groups: WHOLE_GRAIN, fibre: 10.6, cup: 90, tbsp: 6 },
  { name: 'brown rice', groups: WHOLE_GRAIN, fibre: 3.5, cup: 190, tbsp: 12 },
  { name: 'quinoa', groups: ['grain', 'fibre', 'protein', 'mild'], fibre: 7, cup: 170, tbsp: 11 },
  { name: 'amaranth', aliases: ['rajgira', 'ramdana'], groups: ['grain', 'fibre', 'protein', 'mild'], fibre: 6.7, cup: 195, tbsp: 12 },
  { name: 'barley', groups: WHOLE_GRAIN, fibre: 15.6, cup: 200, tbsp: 12 },
  { name: 'bulgur', aliases: ['dalia', 'daliya', 'cracked wheat'], groups: WHOLE_GRAIN, fibre: 12.5, cup: 140, tbsp: 9 },
  { name: 'buckwheat', aliases: ['kuttu'], groups: WHOLE_GRAIN, fibre: 10, cup: 170, tbsp: 11 },
  { name: 'roti', aliases: ['chapati', 'phulka'], groups: WHOLE_GRAIN, fibre: 4, piece: 40 },
  { name: 'sweet potato', groups: WHOLE_GRAIN, fibre: 3, cup: 133, piece: 130 },

  // ---- Refined grains and starches ----
  { name: 'rice flour', groups: ['grain'], fibre: 2.4, cup: 130, tbsp: 8 },
  { name: 'rice', aliases: ['basmati'], groups: ['grain'], fibre: 1.3, cup: 185, tbsp: 12 },
  { name: 'pasta', aliases: ['spaghetti', 'penne', 'macaroni', 'noodle'], groups: ['grain'], fibre: 3.2, cup: 100 },
  { name: 'bread', aliases: ['bun', 'pav'], groups: ['grain'], fibre: 2.7, piece: 30 },
  { name: 'semolina', aliases: ['rava', 'sooji', 'suji'], groups: ['grain'], fibre: 3.9, cup: 160, tbsp: 10 },
  { name: 'maida', aliases: ['all purpose flour', 'plain flour', 'refined flour', 'white flour', 'bread flour', 'flour'], groups: ['grain'], fibre: 2.7, cup: 125, tbsp: 8 },
  { name: 'paratha', aliases: ['naan', 'tortilla', 'pita', 'bagel', 'couscous', 'poha', 'vermicelli', 'cornflour', 'cornstarch'], groups: ['grain'] },
  { name: 'potato', groups: ['grain'], fibre: 2.2, cup: 150, piece: 150 },
  { name: 'corn', groups: ['grain'], fibre: 2, cup: 150 },

  // ---- Vegetables ----
  { name: 'bell pepper', aliases: ['capsicum'], groups: PRODUCE, fibre: 2.1, cup: 120, piece: 120 },
  { name: 'green bean', aliases: ['french bean', 'string bean', 'runner bean'], groups: PRODUCE, fibre: 2.7, cup: 110 },
  { name: 'sweet corn', groups: PRODUCE, fibre: 2, cup: 150 },
  { name: 'spinach', aliases: ['palak'], groups: PRODUCE, fibre: 2.2, cup: 30, piece: 100 },
  { name: 'methi', aliases: ['fenugreek', 'fenugreek leaves'], groups: PRODUCE, fibre: 4.9, cup: 30 },
  { name: 'kale', groups: PRODUCE, fibre: 4.1, cup: 20 },
  { name: 'lettuce', groups: PRODUCE, fibre: 1.3, cup: 36 },
  { name: 'cabbage', groups: PRODUCE, fibre: 2.5, cup: 70 },
  { name: 'cauliflower', groups: PRODUCE, fibre: 2, cup: 107 },
  { name: 'broccoli', groups: PRODUCE, fibre: 2.6, cup: 91, piece: 300 },
  { name: 'carrot', groups: PRODUCE, fibre: 2.8, cup: 128, piece: 70 },
  { name: 'tomato', groups: PRODUCE, fibre: 1.2, cup: 180, piece: 120 },
  { name: 'onion', groups: PRODUCE, fibre: 1.7, cup: 160, piece: 110 },
  { name: 'spring onion', aliases: ['scallion'], groups: PRODUCE, fibre: 2.6, cup: 100 },
  { name: 'cucumber', groups: PRODUCE, fibre: 0.5, cup: 104, piece: 200 },
  { name: 'zucchini', aliases: ['courgette', 'squash'], groups: PRODUCE, fibre: 1, cup: 124, piece: 200 },
  { name: 'eggplant', aliases: ['aubergine', 'brinjal'], groups: PRODUCE, fibre: 3, cup: 82, piece: 250 },
  { name: 'okra', aliases: ['bhindi'], groups: PRODUCE, fibre: 3.2, cup: 100 },
  { name: 'beetroot', aliases: ['beet'], groups: PRODUCE, fibre: 2.8, cup: 136, piece: 80 },
  { name: 'radish', groups: PRODUCE, fibre: 1.6, cup: 116 },
  { name: 'pumpkin', aliases: ['gourd', 'lauki'], groups: PRODUCE, fibre: 0.5, cup: 116 },
  { name: 'tinda', groups: PRODUCE },
  { name: 'karela', groups: PRODUCE, fibre: 2.8 },
  { name: 'mushroom', groups: PRODUCE, fibre: 1, cup: 70 },
  { name: 'pea', aliases: ['green pea'], groups: PRODUCE, fibre: 5.1, cup: 145 },
  { name: 'celery', groups: PRODUCE, fibre: 1.6, cup: 101 },
  { name: 'leek', groups: PRODUCE, fibre: 1.8, cup: 89 },
  { name: 'asparagus', groups: PRODUCE, fibre: 2.1, cup: 134 },
  { name: 'turnip', groups: PRODUCE, fibre: 1.8, cup: 130 },
  { name: 'drumstick', groups: PRODUCE, fibre: 3.2, piece: 40 },
  { name: 'sarson', aliases: ['green', 'cress', 'rocket', 'arugula', 'caper'], groups: PRODUCE },
  { name: 'vegetable', aliases: ['veggie', 'veg', 'fruit'], groups: PRODUCE },

  // ---- Fruit ----
  { name: 'banana', groups: PRODUCE, fibre: 2.6, cup: 150, piece: 118 },
  { name: 'apple', groups: PRODUCE, fibre: 2.4, cup: 125, piece: 180 },
  { name: 'pear', groups: PRODUCE, fibre: 3.1, piece: 180 },
  { name: 'orange', groups: PRODUCE, fibre: 2.4, piece: 130 },
  { name: 'mango', groups: PRODUCE, fibre: 1.6, cup: 165, piece: 200 },
  { name: 'guava', groups: PRODUCE, fibre: 5.4, piece: 55 },
  { name: 'raspberry', groups: PRODUCE, fibre: 6.5, cup: 125 },
  { name: 'strawberry', groups: PRODUCE, fibre: 2, cup: 152 },
  { name: 'blueberry', groups: PRODUCE, fibre: 2.4, cup: 148 },
  { name: 'berry', groups: PRODUCE },
  { name: 'pomegranate', groups: PRODUCE, fibre: 4, cup: 174 },
  { name: 'papaya', groups: PRODUCE, fibre: 1.7, cup: 140 },
  { name: 'pineapple', groups: PRODUCE, fibre: 1.4, cup: 165 },
  { name: 'fig', groups: PRODUCE, fibre: 2.9, piece: 50 },
  { name: 'date', groups: PRODUCE, fibre: 8, piece: 8 },
  { name: 'grape', groups: PRODUCE, fibre: 0.9, cup: 151 },
  { name: 'melon', groups: PRODUCE, fibre: 0.9, cup: 177 },
  { name: 'peach', groups: PRODUCE, fibre: 1.5, piece: 150 },
  { name: 'plum', groups: PRODUCE, fibre: 1.4, piece: 66 },
  { name: 'kiwi', groups: PRODUCE, fibre: 3, piece: 70 },
]

/** The built-in foods, each with its nutrition values from `nutrients.ts` when we have them. */
export const FOOD_SEED: FoodSeed[] = SEED_ROWS.map((food) => {
  const n = NUTRIENTS[food.name]
  return n ? { ...food, kcal: n[0], protein: n[1], carbs: n[2], fat: n[3], micros: n[4] } : food
})
