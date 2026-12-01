import { Check, Plus, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { MEAL_TYPES, type Effort, type MealType, type Recipe } from '../types'
import { newId, useStore } from '../store'
import { splitIngredientParts } from '../lib/ingredients'
import { EFFORTS, totalMinutes } from '../lib/recipe'
import { capitalize, todayISO } from '../lib/dates'
import { RATING_LABELS } from '../lib/rating'
import { NutritionCheck } from './NutritionCheck'
import { PhotoTile, Stars } from './ui'

/** What the "How was it?" card records when a brand-new recipe is logged as eaten. */
export interface LoggedMeal {
  date: string
  mealType: MealType
  rating: number | null
  notes: string
}

interface Props {
  initial?: Partial<Recipe>
  onSave: (recipe: Recipe, logged?: LoggedMeal) => void
  onCancel: () => void
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim().replace(/^([-*•]|\d+[.)])\s+/, ''))
    .filter(Boolean)

const toNumber = (v: string) => (v.trim() === '' ? null : Number(v))

const UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'clove', 'pinch', 'piece', 'slice', 'can', 'bunch', 'sprig']

const STARTER_TAGS = ['weeknight', 'quick', 'comfort food', 'baking', 'vegetarian', 'party', 'kids']

function guessMealType(category: string): MealType {
  const c = category.toLowerCase()
  if (/breakfast|brunch|pancake/.test(c)) return 'breakfast'
  if (/lunch|salad|sandwich/.test(c)) return 'lunch'
  if (/snack|dessert|baking/.test(c)) return 'snack'
  return 'dinner'
}

/** A form card with a numbered heading, like "1  Photo & basics". */
function Section({ n, title, action, children }: { n: number; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card form-section">
      <div className="form-section-head">
        <span className="section-num" aria-hidden>
          {n}
        </span>
        <h3>{title}</h3>
        {action && <span className="form-section-action">{action}</span>}
      </div>
      {children}
    </section>
  )
}

export function RecipeForm({ initial, onSave, onCancel }: Props) {
  const isNew = !initial?.id
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [date, setDate] = useState(todayISO())
  const [description, setDescription] = useState(initial?.description ?? '')
  const [prep, setPrep] = useState(initial?.prepMinutes?.toString() ?? '')
  const [cook, setCook] = useState(initial?.cookMinutes?.toString() ?? '')
  const [effort, setEffort] = useState<Effort | ''>(initial?.effort ?? '')
  const [servings, setServings] = useState(initial?.servings ?? 2)
  const [ingredients, setIngredients] = useState<[string, string, string][]>(() => {
    const rows = (initial?.ingredients ?? []).map(splitIngredientParts)
    return rows.length ? rows : [['', '', ''], ['', '', '']]
  })
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [steps, setSteps] = useState<string[]>(() => (initial?.steps?.length ? initial.steps : ['']))
  const { data } = useStore()
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [tagDraft, setTagDraft] = useState('')
  const addTags = (text: string) => {
    const next = text
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t && !tags.includes(t))
    if (next.length) setTags([...tags, ...new Set(next)])
    setTagDraft('')
  }
  // Tags you already use first, then a few ideas to get started
  const tagIdeas = [...new Set([...data.recipes.flatMap((r) => r.tags), ...STARTER_TAGS])]
    .filter((t) => !tags.includes(t))
    .slice(0, 8)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  // A new recipe can also log a first cook: when, how it went, and a note about it
  const [cooked, setCooked] = useState(true)
  const [rating, setRating] = useState<number | null>(null)
  const [cookNote, setCookNote] = useState('')
  const [photoId, setPhotoId] = useState<string | null>(initial?.photoId ?? null)
  const [mealChoice, setMealChoice] = useState<MealType | ''>('')
  const mealType = mealChoice || guessMealType(category)

  const setIngredient = (i: number, part: 0 | 1 | 2, value: string) =>
    setIngredients(ingredients.map((row, idx) => (idx === i ? (row.map((v, p) => (p === part ? value : v)) as [string, string, string]) : row)))
  const addPasted = () => {
    const rows = lines(pasted).map(splitIngredientParts)
    if (rows.length) setIngredients([...ingredients.filter((r) => r.some(Boolean)), ...rows])
    setPasted('')
    setPasting(false)
  }
  const ingredientLines = ingredients.map((row) => row.join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
  const total = totalMinutes({ prepMinutes: toNumber(prep), cookMinutes: toNumber(cook) })
  const setStep = (i: number, value: string) => setSteps(steps.map((s, idx) => (idx === i ? value : s)))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const recipe: Recipe = {
      id: initial?.id ?? newId(),
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      favorite: initial?.favorite ?? false,
      photoId,
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      prepMinutes: toNumber(prep),
      cookMinutes: toNumber(cook),
      effort,
      servings,
      ingredients: ingredientLines,
      steps: lines(steps.join('\n')),
      tags: [...new Set([...tags, ...tagDraft.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)])],
      notes: notes.trim(),
    }
    onSave(recipe, isNew && cooked ? { date, mealType, rating, notes: cookNote } : undefined)
  }

  return (
    <form className="recipe-form" onSubmit={submit}>
      <header className="detail-top">
        <div>
          <p className="page-eyebrow form-eyebrow">{isNew ? 'A new page for your cookbook' : 'Editing your recipe'}</p>
          <h2>{isNew ? 'Log a recipe' : 'Edit recipe'}</h2>
          <p className="muted form-sub">
            {isNew ? 'Capture it while it’s fresh. You can always add details later.' : 'Change anything and save.'}
          </p>
        </div>
        <div className="detail-actions">
          <button type="button" className="ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" disabled={!name.trim()}>
            <Check size={16} aria-hidden /> Save recipe
          </button>
        </div>
      </header>

      <div className="form-column">
        <div className="form-stack">
          <Section n={1} title="Photo & basics">
            <div className="basics">
              <PhotoTile photoId={photoId} onChange={setPhotoId} />
              <div className="basics-fields">
                <label className="field">
                  <span className="f-label">Recipe name</span>
                  <input
                    className="name-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="What did you make?"
                    autoFocus={!initial?.name}
                    required
                  />
                </label>
                <label className="field">
                  <span className="f-label">
                    Short description <em>(optional)</em>
                  </span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="A line or two about it"
                  />
                </label>
              </div>
            </div>

            <div className="two-col-fields">
              <label className="field">
                <span className="f-label">Category</span>
                <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Dinner" list="categories" />
              </label>
              {isNew && (
                <div className="field">
                  <span className="f-label">Meal type</span>
                  <div className="seg-row" role="group" aria-label="Meal type">
                    {MEAL_TYPES.map((t) => (
                      <button type="button" key={t} className={mealType === t ? 'on' : ''} onClick={() => setMealChoice(t)}>
                        {capitalize(t)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="field">
              <span className="f-label">Tags</span>
              <div className="tag-input">
                {tags.map((t) => (
                  <span key={t} className="tag removable">
                    {t}
                    <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>
                      <X size={11} aria-hidden />
                    </button>
                  </span>
                ))}
                <input
                  value={tagDraft}
                  onChange={(e) => (e.target.value.endsWith(',') ? addTags(e.target.value) : setTagDraft(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && tagDraft.trim()) {
                      e.preventDefault()
                      addTags(tagDraft)
                    } else if (e.key === 'Backspace' && !tagDraft && tags.length) setTags(tags.slice(0, -1))
                  }}
                  onBlur={() => tagDraft.trim() && addTags(tagDraft)}
                  placeholder={tags.length ? 'Add a tag…' : 'Add a tag, e.g. weeknight'}
                  aria-label="Tags"
                />
              </div>
              {tagIdeas.length > 0 && (
                <div className="tag-ideas">
                  {tagIdeas.map((t) => (
                    <button type="button" key={t} className="chip small" onClick={() => addTags(t)}>
                      + {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Section>

          <Section n={2} title="Time & servings">
            <div className="time-grid">
              <label className="field">
                <span className="f-label">Prep time</span>
                <span className="unit-input">
                  <input type="number" min={0} value={prep} onChange={(e) => setPrep(e.target.value)} placeholder="0" />
                  <i>min</i>
                </span>
              </label>
              <label className="field">
                <span className="f-label">Cook time</span>
                <span className="unit-input">
                  <input type="number" min={0} value={cook} onChange={(e) => setCook(e.target.value)} placeholder="0" />
                  <i>min</i>
                </span>
              </label>
              <div className="field">
                <span className="f-label">Total</span>
                <output className="total-box">{total != null ? `${total} min` : '—'}</output>
              </div>
              <div className="field">
                <span className="f-label">Servings</span>
                <div className="stepper-box">
                  <button type="button" aria-label="Fewer servings" onClick={() => setServings(Math.max(1, servings - 1))}>
                    −
                  </button>
                  <output>{servings}</output>
                  <button type="button" aria-label="More servings" onClick={() => setServings(servings + 1)}>
                    +
                  </button>
                </div>
              </div>
            </div>
            <div className="field">
              <span className="f-label">Effort</span>
              <div className="chips" role="group" aria-label="Effort">
                {EFFORTS.map((e) => (
                  <button
                    type="button"
                    key={e.value}
                    className={`chip effort ${effort === e.value ? 'on' : ''}`}
                    onClick={() => setEffort(effort === e.value ? '' : e.value)}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <Section
            n={3}
            title="Ingredients"
            action={
              <>
                <button type="button" className="link-btn" onClick={() => setPasting(!pasting)}>
                  Paste a list
                </button>
                <button type="button" className="link-btn" onClick={() => setIngredients([...ingredients, ['', '', '']])}>
                  <Plus size={14} aria-hidden /> Add ingredient
                </button>
              </>
            }
          >
            {pasting && (
              <div className="paste-box">
                <textarea
                  rows={5}
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder={'One ingredient per line, e.g.\n400 g pasta\n2 cloves garlic'}
                  aria-label="Ingredient list"
                  autoFocus
                />
                <div className="actions">
                  <button type="button" className="ghost small" onClick={() => setPasting(false)}>
                    Cancel
                  </button>
                  <button type="button" className="small" onClick={addPasted} disabled={!pasted.trim()}>
                    Add these
                  </button>
                </div>
              </div>
            )}
            <datalist id="units">
              {UNITS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
            <div className="ingredient-head" aria-hidden>
              <span>Qty</span>
              <span>Unit</span>
              <span>Ingredient</span>
            </div>
            <div className="form-rows">
              {ingredients.map(([qty, unit, item], i) => (
                <div key={i} className="ingredient-row">
                  <input value={qty} onChange={(e) => setIngredient(i, 0, e.target.value)} placeholder="250" aria-label="Quantity" inputMode="decimal" />
                  <input value={unit} onChange={(e) => setIngredient(i, 1, e.target.value)} placeholder="g" aria-label="Unit" list="units" />
                  <input value={item} onChange={(e) => setIngredient(i, 2, e.target.value)} placeholder="Ingredient" aria-label="Ingredient" />
                  {ingredients.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn small row-remove"
                      aria-label="Remove ingredient"
                      onClick={() => setIngredients(ingredients.filter((_, idx) => idx !== i))}
                    >
                      <X size={14} aria-hidden />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <NutritionCheck ingredients={ingredientLines} servings={servings} />
          </Section>

          <Section
            n={4}
            title="Instructions"
            action={
              <button type="button" className="link-btn" onClick={() => setSteps([...steps, ''])}>
                <Plus size={14} aria-hidden /> Add step
              </button>
            }
          >
            <div className="form-rows">
              {steps.map((step, i) => (
                <div key={i} className="step-row">
                  <span className="step-num">{i + 1}</span>
                  <input value={step} onChange={(e) => setStep(i, e.target.value)} placeholder="Describe this step…" aria-label={`Step ${i + 1}`} />
                  {steps.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn small row-remove"
                      aria-label={`Remove step ${i + 1}`}
                      onClick={() => setSteps(steps.filter((_, idx) => idx !== i))}
                    >
                      <X size={14} aria-hidden />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Section>

          <Section n={5} title="Notes">
            <label className="field">
              <span className="f-label">
                Notes for next time <em>(optional)</em>
              </span>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Too salty, double the garlic…" />
            </label>
          </Section>

          {isNew && (
            <Section n={6} title="Did you cook it today?">
              <button
                type="button"
                role="switch"
                aria-checked={cooked}
                className={`switch-row ${cooked ? 'on' : ''}`}
                onClick={() => setCooked(!cooked)}
              >
                <span className="switch" aria-hidden>
                  <i />
                </span>
                <span>
                  <strong>{cooked ? 'Yes, I cooked it' : 'No, just save the recipe'}</strong>
                  <small>
                    {cooked
                      ? 'This adds a cook to its history, so you can rate it and see when you last made it.'
                      : 'Nothing is logged as cooked. Use “I cooked this” on its page when you make it.'}
                  </small>
                </span>
              </button>
              {cooked && (
                <>
                  <div className="cook-fields">
                    <label className="field">
                      <span className="f-label">Cooked on</span>
                      <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
                    </label>
                    <div className="field">
                      <span className="f-label">How was it?</span>
                      <span className="rate-inline">
                        <Stars value={rating} onChange={setRating} />
                        <span className="muted small">{rating ? RATING_LABELS[rating] : 'Tap to rate'}</span>
                      </span>
                    </div>
                  </div>
                  <label className="field">
                    <span className="f-label">
                      A note about this time <em>(optional)</em>
                    </span>
                    <input value={cookNote} onChange={(e) => setCookNote(e.target.value)} placeholder="Came out crispy, a bit too spicy…" />
                  </label>
                </>
              )}
            </Section>
          )}
        </div>

      </div>
    </form>
  )
}
