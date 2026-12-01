import { useMemo } from 'react'
import { analyseRecipe } from '../lib/nutrition'
import { WHY_NOT_COUNTED, analyseNutrition } from '../lib/recipeNutrition'
import { useFoodsVersion } from '../lib/useFoods'
import { NutritionBadges } from './NutritionBadges'

/**
 * A slim read-out under the ingredients while you type: the labels so far, and which ingredients couldn't be
 * counted and why (a misspelling, a missing unit). The full breakdown is on the recipe page.
 */
export function NutritionCheck({ ingredients, servings }: { ingredients: string[]; servings: number }) {
  const foodsVersion = useFoodsVersion()
  const { labels, skipped } = useMemo(() => {
    void foodsVersion // recompute when the food list changes
    return {
      labels: analyseRecipe(ingredients, servings),
      skipped: analyseNutrition(ingredients, servings).lines.filter((l) => l.status !== 'counted' && l.status !== 'ignored'),
    }
  }, [ingredients, servings, foodsVersion])

  if (ingredients.length === 0) return null
  const hasLabels = labels.counted > 0
  if (!hasLabels && skipped.length === 0) return null

  return (
    <div className="nutri-check" aria-live="polite">
      {hasLabels && (
        <div className="nutri-check-labels">
          <span className="nutri-check-title">Nutrition check</span>
          <NutritionBadges n={labels} max={5} />
        </div>
      )}
      {skipped.length > 0 && (
        <p className="nutri-unknown">
          Not counted:{' '}
          {skipped.map((l, i) => (
            <span key={l.line}>
              {i > 0 && '; '}
              <strong>{l.name}</strong> ({WHY_NOT_COUNTED[l.status]})
            </span>
          ))}
          .
        </p>
      )}
    </div>
  )
}
