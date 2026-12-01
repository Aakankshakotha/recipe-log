import { Star } from 'lucide-react'
import type { Recipe } from '../types'
import { coverPhoto, type RecipeStats } from '../lib/derived'
import type { Nutrition } from '../lib/nutrition'
import { formatDate } from '../lib/dates'
import { totalMinutes } from '../lib/recipe'
import { NutritionBadges } from './NutritionBadges'
import { DishImage } from './ui'

/** A recipe as a photo card: category badge, when it was last cooked, time, rating and nutrition labels. */
export function RecipeCard({
  recipe,
  stats,
  nutrition,
  onOpen,
}: {
  recipe: Recipe
  stats: RecipeStats | undefined
  nutrition: Nutrition
  onOpen: () => void
}) {
  const minutes = totalMinutes(recipe)
  const meta = [stats?.lastCooked ? formatDate(stats.lastCooked) : 'Not cooked yet', minutes != null && `${minutes} min`].filter(Boolean)
  return (
    <button className="card recipe-card journal-card" onClick={onOpen}>
      <div className="journal-photo">
        <DishImage photoId={coverPhoto(recipe, stats)} name={recipe.name} category={recipe.category} className="recipe-photo" />
        {recipe.category && <span className="journal-badge">{recipe.category}</span>}
      </div>
      <div className="recipe-card-body">
        <strong className="journal-title">{recipe.name}</strong>
        <div className="journal-meta muted small">
          <span>{meta.join(' · ')}</span>
          {stats?.avgRating != null && (
            <span className="journal-rating">
              <Star size={13} fill="currentColor" aria-hidden /> {Math.round(stats.avgRating * 10) / 10}
            </span>
          )}
        </div>
        <NutritionBadges n={nutrition} />
      </div>
    </button>
  )
}
