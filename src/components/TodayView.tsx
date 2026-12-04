import { useMemo, useState, type ReactNode } from 'react'
import { BookOpen, Heart, Plus, Scale, Star, Users } from 'lucide-react'
import type { MealType, Recipe } from '../types'
import { useStore } from '../store'
import { useNav } from '../nav'
import { formatDate, fromISODate, mealTypeNow, todayISO } from '../lib/dates'
import { useFoodsVersion } from '../lib/useFoods'
import { NUTRITION_FILTERS, analyseRecipe } from '../lib/nutrition'
import { DishImage, Modal } from './ui'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const SLOT_LABEL: Record<MealType, string> = {
  breakfast: 'This morning',
  lunch: 'Lunchtime',
  dinner: 'Tonight',
  snack: 'Snack time',
}

export function TodayView() {
  const store = useStore()
  const { data } = store
  const nav = useNav()
  const today = todayISO()
  const now = mealTypeNow()
  const name = data.settings.name.trim()

  const latestWithPhoto = [...data.recipes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).find((r) => r.photoId)

  const rated = data.recipes.filter((r) => r.rating != null)
  const avgRating = rated.length ? rated.reduce((s, r) => s + r.rating!, 0) / rated.length : null
  const lovedCount = rated.filter((r) => r.rating! >= 4).length

  const cookAgain = pickCookAgain(data.recipes)

  const foodsVersion = useFoodsVersion()
  const analysis = useMemo(
    () => new Map(data.recipes.map((r) => [r.id, analyseRecipe(r.ingredients, r.servings)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.recipes, foodsVersion],
  )
  const balancedCount = [...analysis.values()].filter((n) => n.balanced).length
  const nutritionShortcuts = NUTRITION_FILTERS.filter((f) => f.key !== 'lowsugar' && f.key !== 'highsugar').map((f) => ({
    ...f,
    count: [...analysis.values()].filter((n) => f.test(n)).length,
  }))

  // The latest recipe photos
  const [viewing, setViewing] = useState<{ photoId: string; name: string; date: string; note: string } | null>(null)
  const photos = useMemo(
    () =>
      data.recipes
        .filter((r) => r.photoId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6)
        .map((r) => ({ photoId: r.photoId!, recipeId: r.id, name: r.name, date: r.createdAt.slice(0, 10), note: '' })),
    [data.recipes],
  )

  const isNewUser = data.recipes.length === 0

  return (
    <section className="home">
      <header className="home-head">
        <p className="page-eyebrow">
          {fromISODate(today).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
        <h1 className="home-title">
          {greeting()}
          {name && `, ${name}`}
        </h1>
        {!isNewUser && (
          <p className="home-summary">
            {data.recipes.length} recipe{data.recipes.length === 1 ? '' : 's'} 
            {avgRating != null && ` · ★ ${avgRating.toFixed(1)}`}
          </p>
        )}
      </header>

      <div className="hero card">
        <div className="hero-copy">
          <span className="hero-pill">{SLOT_LABEL[now]}</span>
          <h2 className="hero-heading">What did you cook today?</h2>
          <p className="hero-text">Snap a photo, add the ingredients and steps, and rate it. It takes less than a minute.</p>
          <div className="hero-actions">
            <button onClick={nav.logRecipe}>
              <Plus size={17} strokeWidth={2.4} aria-hidden /> Log a recipe
            </button>
          </div>
        </div>
        <HeroImage recipe={latestWithPhoto} fallbackName={cookAgain?.name ?? 'Dinner'} />
      </div>

      {isNewUser ? (
        <div className="steps-row">
          <button className="step-card" onClick={() => nav.go('journal')}>
            <span className="step-icon">
              <BookOpen size={20} />
            </span>
            <strong>Add your recipes</strong>
            <span className="muted small">Type them in or import from a photo</span>
          </button>
          <button className="step-card" onClick={() => nav.go('settings')}>
            <span className="step-icon">
              <Users size={20} />
            </span>
            <strong>Add your family</strong>
            <span className="muted small">Get warnings for allergies</span>
          </button>
        </div>
      ) : (
        <div className="home-stats">
          <StatCard icon={<BookOpen size={19} />} value={String(data.recipes.length)} label="Total recipes" />
          <StatCard icon={<Heart size={19} />} value={String(data.recipes.filter((r) => r.favorite).length)} label="Favorites" />
          <StatCard icon={<Star size={19} />} value={String(lovedCount)} label="Rated 4★ or more" tone="green" />
          <StatCard icon={<Scale size={19} />} value={String(balancedCount)} label="Balanced recipes" />
        </div>
      )}

      {photos.length > 0 && (
        <section className="photo-strip">
          <div className="section-title">
            <h2>From your kitchen</h2>
          </div>
          <ul>
            {photos.map((p) => (
              <li key={p.photoId}>
                <button
                  onClick={() => (p.recipeId ? nav.openRecipe(p.recipeId) : setViewing(p))}
                  aria-label={p.recipeId ? `Open ${p.name}` : `View photo of ${p.name}`}
                  title={p.name}
                >
                  <DishImage photoId={p.photoId} name={p.name} className="photo-strip-img" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {viewing && (
        <Modal title={viewing.name} onClose={() => setViewing(null)}>
          <DishImage photoId={viewing.photoId} name={viewing.name} className="photo-viewer-img" />
          <p className="muted small photo-viewer-meta">{formatDate(viewing.date)}</p>
          {viewing.note && <p>{viewing.note}</p>}
        </Modal>
      )}

      {data.recipes.length > 0 && (
        <section className="nutrition-shortcuts">
          <div className="section-title">
            <h2>Browse by nutrition</h2>
          </div>
          <div className="chips">
            {nutritionShortcuts.map((f) => (
              <button key={f.key} className="chip" disabled={f.count === 0} onClick={() => nav.browseNutrition(f.key)}>
                {f.label} · {f.count}
              </button>
            ))}
          </div>
        </section>
      )}

      {cookAgain && (
        <section className="cook-again">
          <div className="section-title">
            <h2>Cook this again</h2>
          </div>
          <button className="recent-card cook-again-card" onClick={() => nav.openRecipe(cookAgain.id)}>
            <DishImage photoId={cookAgain.photoId} name={cookAgain.name} category={cookAgain.category} className="cook-again-img" />
            <span className="recent-body">
              <strong className="recent-title">{cookAgain.name}</strong>
              <span className="recent-meta">
                <span>
                  <Star size={13} aria-hidden /> {cookAgain.rating != null ? `Rated ${cookAgain.rating}★` : 'A favorite'}
                </span>
              </span>
            </span>
          </button>
        </section>
      )}
    </section>
  )
}

function StatCard({ icon, value, label, tone }: { icon: ReactNode; value: string; label: string; tone?: 'green' }) {
  return (
    <div className="card stat-card">
      <span className={`stat-card-icon ${tone ?? ''}`} aria-hidden>
        {icon}
      </span>
      <span>
        <span className="stat-card-value">{value}</span>
        <span className="stat-card-label">{label}</span>
      </span>
    </div>
  )
}

function HeroImage({ recipe, fallbackName }: { recipe: Recipe | undefined; fallbackName: string }) {
  return <DishImage photoId={recipe?.photoId} name={recipe?.name ?? fallbackName} category={recipe?.category} className="hero-img" />
}

/** A recipe worth making again: your favorites and the best rated. */
function pickCookAgain(recipes: Recipe[]): Recipe | undefined {
  return recipes
    .filter((r) => r.favorite || (r.rating ?? 0) >= 4)
    .map((r) => ({ r, score: (r.favorite ? 30 : 0) + (r.rating ?? 3) * 5 }))
    .sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name))[0]?.r
}
