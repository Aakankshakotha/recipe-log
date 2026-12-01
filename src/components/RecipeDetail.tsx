import {
  ChevronDown,
  ChevronRight,
  Copy,
  Heart,
  Lightbulb,
  Pencil,
  Share2,
  Star,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import type { Recipe } from '../types'
import { useStore } from '../store'
import { useNav } from '../nav'
import { formatDate } from '../lib/dates'
import { formatQuantity, parseIngredient, scaleIngredient } from '../lib/ingredients'
import { effortLabel, totalMinutes } from '../lib/recipe'
import { avoidWarnings, coverPhoto, useRecipeStats } from '../lib/derived'
import { CookHistory } from './CookLog'
import { NutritionOverview } from './NutritionOverview'
import { RATING_LABELS } from '../lib/rating'
import { DishImage } from './ui'

interface Props {
  recipe: Recipe
  onBack: () => void
  onEdit: () => void
}

type Tab = 'ingredients' | 'steps' | 'nutrition' | 'history'

/** An ingredient line split into the amount ("1 cup") and the rest, for the two-column list on phones. */
function splitAmount(line: string): { amount: string; name: string } {
  const p = parseIngredient(line)
  const quantity = p.quantityMax ?? p.quantity
  if (quantity == null) return { amount: '', name: line }
  const amount = `${p.quantity != null && p.quantityMax != null ? `${formatQuantity(p.quantity)}–` : ''}${formatQuantity(quantity)}${p.unit ? ` ${p.unit === 'cup' && quantity > 1 ? 'cups' : p.unit}` : ''}`
  return { amount, name: p.name || line }
}

export function RecipeDetail({ recipe, onBack, onEdit }: Props) {
  const store = useStore()
  const { data } = store
  const nav = useNav()
  const stats = useRecipeStats().get(recipe.id)
  const cooks = data.meals.filter((m) => m.recipeId === recipe.id).sort((a, b) => b.date.localeCompare(a.date))
  const base = recipe.servings ?? 0
  const [servings, setServings] = useState(base || 1)
  const [historyOpen, setHistoryOpen] = useState(false)
  const factor = base ? servings / base : servings

  const total = totalMinutes(recipe)
  const twoColumns = recipe.steps.length > 0 || !!recipe.notes
  const tabs: { id: Tab; label: string }[] = [
    ...(recipe.ingredients.length > 0 ? [{ id: 'ingredients' as const, label: 'Ingredients' }] : []),
    ...(twoColumns ? [{ id: 'steps' as const, label: 'Steps' }] : []),
    { id: 'nutrition', label: 'Nutrition' },
    { id: 'history', label: 'History' },
  ]
  const [chosen, setChosen] = useState<Tab>(tabs[0].id)
  const tab = tabs.some((t) => t.id === chosen) ? chosen : tabs[0].id
  const warnings = avoidWarnings([recipe.name, ...recipe.ingredients], data.members)
  const scaled = recipe.ingredients.map((l) => scaleIngredient(l, factor))

  const copyIngredients = async () => {
    try {
      await navigator.clipboard.writeText(scaled.join('\n'))
      nav.toast('Ingredients copied')
    } catch {
      nav.toast('Could not copy the ingredients')
    }
  }

  const share = async () => {
    const text = [
      recipe.name,
      '',
      'Ingredients',
      ...recipe.ingredients.map((i) => `- ${i}`),
      '',
      'Method',
      ...recipe.steps.map((st, i) => `${i + 1}. ${st}`),
    ].join('\n')
    try {
      if (navigator.share) await navigator.share({ title: recipe.name, text })
      else {
        await navigator.clipboard.writeText(text)
        nav.toast('Recipe copied')
      }
    } catch {
      // The share sheet was dismissed
    }
  }

  const remove = () => {
    if (confirm(`Delete “${recipe.name}” and its ${cooks.length} logged cook${cooks.length === 1 ? '' : 's'}?`)) {
      store.deleteRecipe(recipe)
      onBack()
    }
  }

  const rating = stats?.avgRating ?? null
  const ratingLabel = rating == null ? '' : RATING_LABELS[Math.round(rating)]

  return (
    <article className="detail" data-tab={tab}>
      <header className="detail-top">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <button className="crumb" onClick={onBack}>
              Journal
            </button>
            {recipe.category && (
              <>
                <ChevronRight size={13} aria-hidden />
                <span>{recipe.category}</span>
              </>
            )}
          </nav>
          <h2>{recipe.name}</h2>
          {recipe.description && <p className="detail-desc">{recipe.description}</p>}
        </div>
        <div className="detail-actions">
          <button
            className={`ghost icon-only ${recipe.favorite ? 'on' : ''}`}
            onClick={() => store.upsert('recipes', { ...recipe, favorite: !recipe.favorite })}
            aria-label={recipe.favorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={recipe.favorite}
          >
            <Heart size={17} fill={recipe.favorite ? 'currentColor' : 'none'} aria-hidden />
          </button>
          <button className="ghost" onClick={share}>
            <Share2 size={15} aria-hidden /> Share
          </button>
          <button onClick={onEdit}>
            <Pencil size={15} aria-hidden /> Edit
          </button>
        </div>
      </header>

      {/* Hero: the photo and the summary side by side, the same height */}
      <div className="detail-hero">
        <DishImage photoId={coverPhoto(recipe, stats)} name={recipe.name} category={recipe.category} className="detail-photo" />

        <section className="card summary-card">
          <div className="stat-strip">
            {total != null && (
              <div>
                <strong>{total}m</strong>
                <span>Total</span>
              </div>
            )}
            <div>
              <strong>{recipe.servings ?? '–'}</strong>
              <span>Serves</span>
            </div>
            <div>
              <strong>{stats?.lastCooked ? formatDate(stats.lastCooked) : '–'}</strong>
              <span>Last cooked</span>
            </div>
          </div>
          {recipe.prepMinutes != null && recipe.cookMinutes != null && (
            <p className="muted small time-split">
              Prep {recipe.prepMinutes} min · Cook {recipe.cookMinutes} min
            </p>
          )}
          <div className="rating-row">
            <span className="stars-row" aria-label={rating != null ? `Rated ${rating.toFixed(1)} out of 5` : 'Not rated yet'}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={15} fill={rating != null && n <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden />
              ))}
            </span>
            <span className="muted small">{rating != null ? ratingLabel : 'Not rated yet'}</span>
          </div>
          {(recipe.tags.length > 0 || recipe.effort) && (
            <div className="tags">
              {recipe.effort && <span className="tag effort">{effortLabel(recipe.effort)}</span>}
              {recipe.tags.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
          )}
          {warnings.length > 0 && (
            <p className="warning">
              <TriangleAlert size={16} aria-hidden /> {warnings.map((w) => `${w.member.name} avoids ${w.matched.join(', ')}`).join(' · ')}
            </p>
          )}
        </section>
      </div>

      {/* Phones only: one section at a time, so the page is not one long scroll */}
      <div className="detail-tabs" role="tablist" aria-label="Recipe sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'on' : ''}
            onClick={() => setChosen(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Body: ingredients (and history) on the left, method and notes on the right. With neither method nor notes
          there is nothing for a right column, so it becomes one full-width column and nothing is left empty. */}
      <div className={`detail-body ${twoColumns ? '' : 'single'}`}>
        <div className="detail-col" data-panel="ingredients">
          {recipe.ingredients.length > 0 && (
            <section className="card ingredients-card">
              <div className="section-head">
                <h3>Ingredients</h3>
                <div className="scaler">
                  <button className="icon-btn small" onClick={() => setServings(Math.max(1, servings - 1))} aria-label="Fewer servings">
                    −
                  </button>
                  <span>
                    {servings} {base ? 'servings' : '×'}
                  </span>
                  <button className="icon-btn small" onClick={() => setServings(servings + 1)} aria-label="More servings">
                    +
                  </button>
                  {servings !== (base || 1) && (
                    <button className="ghost small" onClick={() => setServings(base || 1)}>
                      reset
                    </button>
                  )}
                </div>
              </div>
              <ul className="ingredients">
                {scaled.map((line, idx) => {
                  const { amount, name } = splitAmount(line)
                  return (
                    <li key={idx}>
                      <label>
                        <input type="checkbox" />
                        <span className="ing-name">{name}</span>
                        {amount && <span className="ing-amt">{amount}</span>}
                      </label>
                    </li>
                  )
                })}
              </ul>
              <button className="link-btn" onClick={copyIngredients}>
                <Copy size={14} aria-hidden /> Copy ingredients
              </button>
            </section>
          )}
        </div>

        {twoColumns && (
          <div className="detail-col" data-panel="steps">
          {recipe.steps.length > 0 && (
            <section className="card method">
              <h3>Method</h3>
              <ol>
                {recipe.steps.map((step, idx) => (
                  <li key={idx}>
                    <span className="step-num">{idx + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {recipe.notes && (
            <section className="notes-card">
              <h4>
                <Lightbulb size={13} aria-hidden /> Notes for next time
              </h4>
              <p className="notes">{recipe.notes}</p>
            </section>
          )}
          </div>
        )}
      </div>

      <div data-panel="nutrition">
        <NutritionOverview ingredients={recipe.ingredients} servings={recipe.servings} tags={recipe.tags} />
      </div>

      {/* Rarely needed, so it sits at the bottom and stays closed until you ask for it */}
      <section className="card history-card" data-panel="history">
        <button
          type="button"
          className="history-toggle"
          aria-expanded={historyOpen}
          aria-controls="cook-history"
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <h3>Cook history</h3>
          <span className="muted small">
            {cooks.length ? `Cooked ${cooks.length} time${cooks.length === 1 ? '' : 's'}` : 'Not cooked yet'}
          </span>
          <ChevronDown size={18} aria-hidden className={historyOpen ? 'up' : ''} />
        </button>
        <div id="cook-history" hidden={!historyOpen}>
          <CookHistory cooks={cooks} />
        </div>
      </section>

      <button className="ghost danger small delete-btn" onClick={remove}>
        Delete recipe
      </button>
    </article>
  )
}
