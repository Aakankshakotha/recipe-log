import { useMemo, useState, type ReactNode } from 'react'
import { BookOpen, CalendarCheck, Heart, Plus, Scale, RotateCcw, Users } from 'lucide-react'
import { MEAL_TYPES, type MealEntry, type MealType, type Recipe } from '../types'
import { useStore } from '../store'
import { useNav } from '../nav'
import { daysBetween, formatDate, fromISODate, mealTypeNow, todayISO } from '../lib/dates'
import { coverPhoto, mealTitle, useRecipeStats, type RecipeStats } from '../lib/derived'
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
  const stats = useRecipeStats()
  const name = data.settings.name.trim()

  const eaten = [...data.meals]
    .sort((a, b) => b.date.localeCompare(a.date) || MEAL_TYPES.indexOf(b.mealType) - MEAL_TYPES.indexOf(a.mealType))
  const latestWithPhoto = eaten.find((m) => m.photoId || data.recipes.find((r) => r.id === m.recipeId)?.photoId)

  const monthStart = today.slice(0, 8) + '01'
  const cookedThisMonth = eaten.filter((m) => m.date >= monthStart && m.recipeId).length
  const rated = eaten.filter((m) => m.rating != null)
  const avgRating = rated.length ? rated.reduce((s, m) => s + m.rating!, 0) / rated.length : null

  const cookAgain = pickCookAgain(data.recipes, stats, today)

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

  // The latest pictures from cooks (with or without a recipe) and from recipes' own photos, each shown once
  const [viewing, setViewing] = useState<{ photoId: string; name: string; date: string; note: string } | null>(null)
  const photos = useMemo(() => {
    const byId = new Map(data.recipes.map((r) => [r.id, r]))
    const all: { photoId: string; recipeId: string | null; name: string; date: string; note: string }[] = []
    for (const m of data.meals) {
      if (!m.photoId) continue
      const r = m.recipeId ? byId.get(m.recipeId) : undefined
      all.push({ photoId: m.photoId, recipeId: r?.id ?? null, name: r?.name ?? (m.description || 'Meal'), date: m.date, note: m.notes })
    }
    for (const r of data.recipes) {
      if (r.photoId) all.push({ photoId: r.photoId, recipeId: r.id, name: r.name, date: r.createdAt.slice(0, 10), note: '' })
    }
    const seen = new Set<string>()
    return all
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((p) => !seen.has(p.photoId) && seen.add(p.photoId))
      .slice(0, 6)
  }, [data.meals, data.recipes])

  const isNewUser = data.recipes.length === 0 && data.meals.length === 0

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
            {data.recipes.length} recipe{data.recipes.length === 1 ? '' : 's'} · {cookedThisMonth} cooked this month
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
        <HeroImage meal={latestWithPhoto} fallbackName={cookAgain?.name ?? 'Dinner'} />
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
          <StatCard icon={<CalendarCheck size={19} />} value={String(cookedThisMonth)} label="Cooked this month" tone="green" />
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
            <DishImage photoId={coverPhoto(cookAgain, stats.get(cookAgain.id))} name={cookAgain.name} category={cookAgain.category} className="cook-again-img" />
            <span className="recent-body">
              <strong className="recent-title">{cookAgain.name}</strong>
              <span className="recent-meta">
                <span>
                  <RotateCcw size={13} aria-hidden /> Last cooked {formatDate(stats.get(cookAgain.id)!.lastCooked!)}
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

function HeroImage({ meal, fallbackName }: { meal: MealEntry | undefined; fallbackName: string }) {
  const { data } = useStore()
  const recipe = meal && data.recipes.find((r) => r.id === meal.recipeId)
  const name = meal ? mealTitle(meal, data) : fallbackName
  return (
    <DishImage
      photoId={meal?.photoId ?? recipe?.photoId}
      name={name}
      category={recipe?.category}
      className="hero-img"
    />
  )
}

/** A recipe worth making again: favorites and well-rated dishes you haven't had for a while. */
function pickCookAgain(recipes: Recipe[], stats: Map<string, RecipeStats>, today: string): Recipe | undefined {
  return recipes
    .filter((r) => {
      const last = stats.get(r.id)?.lastCooked
      return !!last && daysBetween(last, today) >= 7
    })
    .map((r) => {
      const s = stats.get(r.id)!
      const since = s.lastCooked ? daysBetween(s.lastCooked, today) : 0
      return { r, score: (r.favorite ? 30 : 0) + (s.avgRating ?? 3) * 5 + Math.min(since, 30) }
    })
    .sort((a, b) => b.score - a.score)[0]?.r
}
