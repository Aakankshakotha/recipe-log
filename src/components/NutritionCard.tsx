import { useMemo } from 'react'
import { useFoodsVersion } from '../lib/useFoods'
import { NEED_LABEL, analyseRecipe, fibreLabel, namesFor, sugarLabel } from '../lib/nutrition'
import { GOOD_SOURCE_MIN, HIGH_MIN as FIBRE_HIGH } from '../lib/fibre'
import { HIGH_MIN as SUGAR_HIGH, LOW_MAX } from '../lib/sugar'

const unique = (names: string[]) => [...new Set(names)]
const grams = (g: number) => `${g < 10 ? Math.round(g * 10) / 10 : Math.round(g)} g`

type Tone = 'good' | 'warn' | 'plain'

function Tile({ label, value, caption, tone = 'plain' }: { label: string; value: string; caption?: string; tone?: Tone }) {
  return (
    <div className={`nutri-tile ${tone}`}>
      <span className="nutri-tile-label">{label}</span>
      <strong>{value}</strong>
      {caption && <span className="nutri-tile-caption">{caption}</span>}
    </div>
  )
}

/** How a recipe stacks up: protein, fibre and sugar at a glance, which food groups it covers, and what it needs. */
export function NutritionCard({
  ingredients,
  servings,
  alwaysShow = false,
}: {
  ingredients: string[]
  servings?: number | null
  alwaysShow?: boolean
}) {
  const foodsVersion = useFoodsVersion()
  const n = useMemo(() => {
    void foodsVersion // recompute when the food list changes
    return analyseRecipe(ingredients, servings)
  }, [ingredients, servings, foodsVersion])
  if (ingredients.length === 0 && !alwaysShow) return null

  const sugar = n.sugar
  const fibre = n.fibre
  const sugarBadge = sugarLabel(n)
  const fibreBadge = fibreLabel(n)
  const any = n.highProtein || fibreBadge || n.balanced || sugarBadge

  const groups: [string, string[]][] = [
    ['Main protein', unique(namesFor(n, 'strong'))],
    ['Mild protein', unique(namesFor(n, 'mild'))],
    ['Veg & fruit', unique(namesFor(n, 'veg'))],
    ['Grains & starch', unique(namesFor(n, 'grain'))],
  ]

  // Ingredients that couldn't be turned into grams, so they add nothing to the fibre or sugar figures
  const notCounted = unique([
    ...n.fibreUnmeasured,
    ...fibre.sources.filter((s) => s.grams == null).map((s) => s.name),
    ...sugar.sources.filter((s) => s.grams == null).map((s) => s.name),
  ])

  // With real amounts the protein tile gives the grams per serving, the same as the Nutrition Overview
  const proteinValue = n.measured
    ? n.proteinLevel === 'high'
      ? 'High'
      : n.proteinLevel === 'moderate'
        ? 'Moderate'
        : 'Low'
    : n.highProtein
      ? 'High'
      : n.proteinPoints > 0
        ? 'Some'
        : 'None'
  const proteinNames = unique([...namesFor(n, 'strong'), ...namesFor(n, 'mild')]).slice(0, 2).join(', ')
  const proteinCaption = n.proteinGrams != null ? `${grams(n.proteinGrams)} / serving` : proteinNames || 'none found'
  const fibreWord = fibre.level === 'high' ? 'rich' : fibre.level

  return (
    <section className="card nutrition">
      <h3>Nutrition balance</h3>
      {n.counted === 0 ? (
        <p className="muted small">Add a few ingredients and the labels (protein-rich, fibre-rich, balanced…) appear here.</p>
      ) : (
        <>
          <div className="nutri-badges">
            {n.balanced && <span className="nbadge balanced">Balanced meal</span>}
            {n.highProtein && <span className="nbadge protein">High protein</span>}
            {fibreBadge && <span className={`nbadge ${fibreBadge[0]}`}>{fibreBadge[1]}</span>}
            {sugarBadge && <span className={`nbadge ${sugarBadge[0]}`}>{sugarBadge[1]}</span>}
            {!any && <span className="muted small">No standout labels</span>}
          </div>

          <div className="nutri-tiles">
            <Tile
              label="Protein"
              value={proteinValue}
              caption={proteinCaption}
              tone={n.highProtein ? 'good' : 'plain'}
            />
            <Tile
              label="Fibre"
              value={fibre.gramsPerServing != null ? grams(fibre.gramsPerServing) : '—'}
              caption={fibre.gramsPerServing != null ? `${fibreWord} / serving` : 'add amounts'}
              tone={fibre.level === 'high' ? 'good' : 'plain'}
            />
            <Tile
              label="Added sugar"
              value={sugar.level === 'none' ? 'None' : sugar.gramsPerServing != null ? grams(sugar.gramsPerServing) : '—'}
              caption={
                sugar.level === 'none'
                  ? n.enough
                    ? 'in this recipe'
                    : 'none listed'
                  : sugar.gramsPerServing != null
                    ? `${sugar.level} / serving`
                    : 'no amount given'
              }
              tone={sugar.level === 'high' ? 'warn' : sugar.level === 'low' || (sugar.level === 'none' && n.enough) ? 'good' : 'plain'}
            />
          </div>

          {groups.some(([, names]) => names.length > 0) && (
            <dl className="nutri-groups">
              {groups
                .filter(([, names]) => names.length > 0)
                .map(([label, names]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{names.join(', ')}</dd>
                  </div>
                ))}
            </dl>
          )}

          {notCounted.length > 0 && (
            <p className="nutri-unknown">
              Couldn&apos;t count <strong>{notCounted.join(', ')}</strong> for fibre or sugar. Give each an amount and a unit,
              like 30 g, and it will be included.
            </p>
          )}

          {!n.enough ? (
            <p className="nutri-tip">Add more ingredients to see whether it is a balanced meal.</p>
          ) : (
            !n.balanced &&
            (n.missing.length > 0 || n.ease.length > 0) && (
              <p className="nutri-tip">
                To balance it
                {n.missing.length > 0 && `, add ${n.missing.map((m) => NEED_LABEL[m]).join(' and ')}`}
                {n.missing.length > 0 && n.ease.length > 0 && ', and'}
                {n.ease.length > 0 && ` ease off the ${n.ease.join(' and ')} (more than ${n.ease.includes('carbs') ? 'three quarters' : 'a third'} of the calories)`}.
              </p>
            )
          )}
        </>
      )}

      <details className="how-note">
        <summary>How this is worked out</summary>
        <p className="muted small">
          Estimated from the ingredient names and amounts, not exact lab figures. Protein-rich means two main protein
          foods&apos; worth: meat, fish, eggs, paneer, tofu and pulses count as one, and milk, yogurt, cheese, nuts and
          sprouts as half. Fibre: moderate is {GOOD_SOURCE_MIN} g a serving and fibre-rich is {FIBRE_HIGH} g or more.
          Sugar: low is up to {LOW_MAX} g a serving and high is over {SUGAR_HIGH} g, against the WHO guideline of under
          about 50 g a day (ideally 25 g).
        </p>
      </details>
    </section>
  )
}
