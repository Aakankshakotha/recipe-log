import { Star } from 'lucide-react'
import type { Recipe } from '../types'
import type { Nutrition } from '../lib/nutrition'
import { totalMinutes } from '../lib/recipe'
import { NutritionBadges } from './NutritionBadges'
import { DishImage } from './ui'

/** A recipe as a photo card: category badge, time, rating and nutrition labels. */
export function RecipeCard({
  recipe,
  nutrition,
  onOpen,
}: {
  recipe: Recipe
  nutrition: Nutrition
  onOpen: () => void
}) {
  const minutes = totalMinutes(recipe)
  const meta = [minutes != null && `${minutes} min`].filter(Boolean)
  return (
    <button className="card recipe-card journal-card" onClick={onOpen}>
      <div className="journal-photo">
        <DishImage photoId={recipe.photoId} name={recipe.name} category={recipe.category} className="recipe-photo" />
        {recipe.category && <span className="journal-badge">{recipe.category}</span>}
      </div>
      <div className="recipe-card-body">
        <strong className="journal-title">{recipe.name}</strong>
        <div className="journal-meta muted small">
          <span>{meta.join(' · ')}</span>
          {recipe.rating != null && (
            <span className="journal-rating">
              <Star size={13} fill="currentColor" aria-hidden /> {recipe.rating}
            </span>
          )}
        </div>
        <NutritionBadges n={nutrition} />
      </div>
    </button>
  )
}
