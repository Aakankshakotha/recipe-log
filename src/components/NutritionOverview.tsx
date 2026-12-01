import {
  Candy,
  Check,
  ChevronDown,
  CircleAlert,
  Droplet,
  Dumbbell,
  Flame,
  Info,
  Leaf,
  Scale,
  Target,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useFoodsVersion } from '../lib/useFoods'
import { improvementFor, labelsFor, pointsFor, type Label, type Tone } from '../lib/mealInsights'
import { analyseRecipe } from '../lib/nutrition'
import {
  MICRO_INFO,
  WHY_NOT_COUNTED,
  analyseNutrition,
  perServing,
  type Line,
  type Totals,
} from '../lib/recipeNutrition'
import { NutritionCard } from './NutritionCard'

type Basis = 'total' | 'serving'

const grams = (g: number) => `${g < 10 ? Math.round(g * 10) / 10 : Math.round(g)} g`
const kcal = (n: number) => `${Math.round(n)}`

const LABEL_ICON: Record<Label['kind'], ReactNode> = {
  fibre: <Leaf size={15} aria-hidden />,
  protein: <Dumbbell size={15} aria-hidden />,
  carbs: <Wheat size={15} aria-hidden />,
  fat: <Droplet size={15} aria-hidden />,
  sugar: <Candy size={15} aria-hidden />,
  balanced: <Scale size={15} aria-hidden />,
}

const POINT_ICON: Record<Tone, ReactNode> = {
  good: <Check size={16} aria-hidden />,
  ok: <CircleAlert size={16} aria-hidden />,
  warn: <CircleAlert size={16} aria-hidden />,
}

function Stat({ icon, value, unit, label, tone }: { icon: ReactNode; value: string; unit: string; label: string; tone: string }) {
  return (
    <div className={`no-stat ${tone}`}>
      <span className="no-stat-icon" aria-hidden>
        {icon}
      </span>
      <strong>
        {value}
        <small>{unit}</small>
      </strong>
      <span>{label}</span>
    </div>
  )
}

/**
 * The recipe page's nutrition section: calories and macros at a glance, what they mean, how to improve the meal,
 * an ingredient-by-ingredient table, and key vitamins and minerals. Numbers come from the foods list.
 */
export function NutritionOverview({
  ingredients,
  servings: recipeServings,
  tags = [],
}: {
  ingredients: string[]
  servings: number | null
  tags?: string[]
}) {
  const foodsVersion = useFoodsVersion()
  const { data } = useStore()
  const [servings, setServings] = useState(Math.max(1, recipeServings ?? 1))
  const [basis, setBasis] = useState<Basis>((recipeServings ?? 1) > 1 ? 'serving' : 'total')
  const [allMicros, setAllMicros] = useState(false)

  const n = useMemo(() => {
    void foodsVersion // recompute when the food list changes
    return analyseNutrition(ingredients, servings)
  }, [ingredients, servings, foodsVersion])

  if (ingredients.length === 0) return null

  // Nothing could be counted (no amounts yet): fall back to the label view and say what is missing
  if (n.counted === 0) {
    return (
      <div className="nutrition-fallback">
        <NutritionCard ingredients={ingredients} servings={recipeServings} />
        <p className="muted small">
          Add an amount with a unit to each ingredient, like 100 g rice, to see calories, protein, carbs, fat and
          vitamins here.
        </p>
      </div>
    )
  }

  const factor = basis === 'serving' ? 1 / n.servings : 1
  const show = (t: Totals): Totals => (basis === 'serving' ? perServing(t, n.servings) : t)
  const total = show(n.total)
  // The same "balanced" judgement as the labels on the cards and in the form
  const balanced = analyseRecipe(ingredients, servings).balanced
  const labels = labelsFor(n, balanced)
  const points = pointsFor(n, balanced)
  // Suggestions skip what the recipe has, vegetarian or vegan tags, and foods anyone in the family avoids
  const improvement = improvementFor(n, factor, {
    vegetarian: tags.includes('vegetarian'),
    vegan: tags.includes('vegan'),
    avoid: data.members.flatMap((m) => m.avoid),
  })
  const notCounted = n.lines.filter((l) => l.status !== 'counted' && l.status !== 'ignored')
  const names = ingredients.slice(0, 3).map((l) => l.replace(/^[\d\s./½¼¾-]+(g|gm|kg|ml|l|tsp|tbsp|cups?|pieces?)?\s*/i, '').trim())

  const { carbs, protein, fat } = n.macroPercent
  const donut = `conic-gradient(var(--m-carbs) 0 ${carbs}%, var(--m-protein) ${carbs}% ${carbs + protein}%, var(--m-fat) ${carbs + protein}% 100%)`

  const microKeys = (['fe', 'mg', 'fol', 'k', 'ca', 'c', 'a', 'b12'] as const).slice(0, allMicros ? 8 : 5)

  return (
    <section className="nutri-overview">
      <header className="no-head">
        <div>
          <h2>Nutrition Overview</h2>
          <p className="muted">{names.join(' · ')}</p>
        </div>
        <div className="no-servings">
          <UtensilsCrossed size={16} aria-hidden />
          <span>Servings</span>
          <button type="button" aria-label="Fewer servings" onClick={() => setServings(Math.max(1, servings - 1))}>
            −
          </button>
          <output>{servings}</output>
          <button type="button" aria-label="More servings" onClick={() => setServings(servings + 1)}>
            +
          </button>
        </div>
      </header>

      {/* At a glance */}
      <div className="card no-main">
        <div className="no-toolbar">
          <div className="seg-row" role="group" aria-label="Show nutrition for">
            <button type="button" className={basis === 'total' ? 'on' : ''} onClick={() => setBasis('total')}>
              Total Recipe
            </button>
            <button type="button" className={basis === 'serving' ? 'on' : ''} onClick={() => setBasis('serving')}>
              Per Serving
            </button>
          </div>
          <details className="no-basis">
            <summary>
              <Info size={15} aria-hidden /> Based on raw ingredient weights <ChevronDown size={14} aria-hidden />
            </summary>
            <p className="muted small">
              The numbers assume the amounts you entered are raw or dry, as bought (rice, dal and flour before
              cooking). If you weigh cooked food, calories will look lower, because cooked food holds water. Values are
              typical figures for each food, not lab results.
            </p>
          </details>
        </div>

        {notCounted.length > 0 && (
          <p className="no-notice">
            Counted {n.counted} of {n.expected} ingredients. Not counted:{' '}
            {notCounted.map((l, i) => (
              <span key={l.line}>
                {i > 0 && ', '}
                <strong>{l.name}</strong> ({WHY_NOT_COUNTED[l.status]})
              </span>
            ))}
            . The totals may be higher.
          </p>
        )}

        <div className="no-stats">
          <Stat icon={<Flame size={20} />} value={kcal(total.kcal)} unit=" kcal" label="Calories" tone="kcal" />
          <Stat icon={<Dumbbell size={20} />} value={grams(total.protein).replace(' g', '')} unit=" g" label="Protein" tone="protein" />
          <Stat icon={<Wheat size={20} />} value={grams(total.carbs).replace(' g', '')} unit=" g" label="Carbs" tone="carbs" />
          <Stat icon={<Droplet size={20} />} value={grams(total.fat).replace(' g', '')} unit=" g" label="Fat" tone="fat" />
          <Stat icon={<Leaf size={20} />} value={grams(total.fibre).replace(' g', '')} unit=" g" label="Fibre" tone="fibre" />
          <Stat icon={<Candy size={20} />} value={grams(total.addedSugar).replace(' g', '')} unit=" g" label="Added sugar" tone="sugar" />
        </div>

        <div className="no-split">
          <div className="no-macros">
            <div className="no-donut" style={{ background: donut }} role="img" aria-label={`Calories from carbs ${carbs}%, protein ${protein}%, fat ${fat}%`}>
              <div>
                <strong>Macros</strong>
                <span>by calories</span>
              </div>
            </div>
            <ul className="no-legend">
              {[
                ['carbs', 'Carbs', carbs, total.carbs],
                ['protein', 'Protein', protein, total.protein],
                ['fat', 'Fat', fat, total.fat],
              ].map(([key, label, pct, g]) => (
                <li key={key as string}>
                  <i className={`dot ${key}`} />
                  <span>{label}</span>
                  <b>{pct}%</b>
                  <em>{grams(g as number)}</em>
                </li>
              ))}
            </ul>
          </div>

          <div className="no-labels">
            <h3>Nutrition Labels</h3>
            <div className="no-chips">
              {labels.map((l) => (
                <span key={l.text} className={`no-chip ${l.tone}`}>
                  {LABEL_ICON[l.kind]} {l.text}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* What it means, and how to improve */}
      <div className="no-pair">
        <div className="card no-means">
          <h3>
            <span className="no-title-icon good">
              <Check size={16} aria-hidden />
            </span>
            What this means
          </h3>
          <ul>
            {points.map((p) => (
              <li key={p.text} className={p.tone}>
                {POINT_ICON[p.tone]}
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card no-improve">
          <h3>
            <span className="no-title-icon">
              <Target size={16} aria-hidden />
            </span>
            How to improve this meal
          </h3>
          <p className="muted">{improvement.title}</p>
          {improvement.suggestions.length > 0 && (
            <ul className="no-addons">
              {improvement.suggestions.map((sug) => (
                <li key={sug.name}>
                  <span className="no-addon-emoji" aria-hidden>
                    {sug.emoji}
                  </span>
                  <strong>{sug.name}</strong>
                  <span className="muted">({sug.amount})</span>
                  {sug.gains.map((g) => (
                    <span key={g.nutrient} className="no-gain">
                      <b>{g.text.split(' ').slice(0, 2).join(' ')}</b> {g.text.split(' ').slice(2).join(' ')}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
          {improvement.notes.map((note) => (
            <p key={note} className="no-note">
              {note}
            </p>
          ))}
        </div>
      </div>

      {/* Ingredient by ingredient */}
      <div className="card no-breakdown">
        <h3>Ingredient Breakdown</h3>
        <div className="no-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ingredient (Qty)</th>
                <th>Calories</th>
                <th>Protein</th>
                <th>Carbs</th>
                <th>Fat</th>
                <th>Fibre</th>
                <th>Share of calories</th>
              </tr>
            </thead>
            <tbody>
              {n.lines
                .filter((l) => l.status !== 'ignored')
                .map((l) => (
                  <BreakdownRow key={l.line} line={l} totalKcal={n.total.kcal} show={show} />
                ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total ({basis === 'serving' ? 'per serving' : 'recipe'})</th>
                <td>{kcal(total.kcal)} kcal</td>
                <td>{grams(total.protein)}</td>
                <td>{grams(total.carbs)}</td>
                <td>{grams(total.fat)}</td>
                <td>{grams(total.fibre)}</td>
                <td>100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Vitamins and minerals */}
      <div className="card no-micro">
        <h3>Key Nutrients</h3>
        <p className="muted small">
          Important vitamins and minerals, as a share of the daily value for {basis === 'serving' ? 'one serving' : 'the whole recipe'}.
          Approximate, from the ingredients that have data.
        </p>
        <ul>
          {microKeys.map((k) => {
            const info = MICRO_INFO[k]
            const amount = total.micros[k]
            const pct = Math.round((amount / info.dv) * 100)
            return (
              <li key={k}>
                <span>{info.label}</span>
                <b>{pct}% of DV</b>
                <span className="no-bar" aria-hidden>
                  <i style={{ width: `${Math.min(100, pct)}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
        <button type="button" className="no-more" onClick={() => setAllMicros(!allMicros)} aria-expanded={allMicros}>
          {allMicros ? 'Show fewer nutrients' : 'View all nutrients'} <ChevronDown size={16} aria-hidden className={allMicros ? 'up' : ''} />
        </button>
      </div>
    </section>
  )
}

function BreakdownRow({ line, totalKcal, show }: { line: Line; totalKcal: number; show: (t: Totals) => Totals }) {
  const label = `${line.name}${line.amount ? ` (${line.amount})` : ''}`
  if (line.status !== 'counted') {
    return (
      <tr className="skipped">
        <th>{label}</th>
        <td colSpan={6}>{WHY_NOT_COUNTED[line.status]}</td>
      </tr>
    )
  }
  const t = show(line.nutrition)
  const share = totalKcal > 0 ? Math.round((line.nutrition.kcal / totalKcal) * 100) : 0
  return (
    <tr>
      <th>{label}</th>
      <td>{kcal(t.kcal)} kcal</td>
      <td>{grams(t.protein)}</td>
      <td>{grams(t.carbs)}</td>
      <td>{grams(t.fat)}</td>
      <td>{grams(t.fibre)}</td>
      <td>
        <span className="no-share">
          <span className="no-bar" aria-hidden>
            <i style={{ width: `${share}%` }} />
          </span>
          {share}%
        </span>
      </td>
    </tr>
  )
}
