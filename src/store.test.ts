import { describe, expect, it } from 'vitest'
import { normalize } from './store'

const recipe = { id: 'r1', name: 'Dal', notes: 'Less salt', journal: [{ id: 'j1', date: '2026-11-01', text: 'More lemon' }] }

describe('normalize (older saves)', () => {
  it('folds cooking-journal notes into the recipe notes, once', () => {
    const once = normalize({ recipes: [recipe] })
    expect(once.recipes[0].notes).toBe('Less salt\n2026-11-01: More lemon')
    expect('journal' in once.recipes[0]).toBe(false)
    // Saving and loading again must not repeat the lines
    expect(normalize(once).recipes[0].notes).toBe(once.recipes[0].notes)
  })

  it('drops planned meals and meals eaten from leftovers', () => {
    const data = normalize({
      meals: [
        { id: 'a', date: '2026-11-01', recipeId: 'r1' },
        { id: 'b', date: '2026-11-02', recipeId: 'r1', status: 'planned' } as never,
        { id: 'c', date: '2026-11-03', recipeId: 'r1', leftoverId: 'l1' } as never,
      ],
    })
    expect(data.meals.map((m) => m.id)).toEqual(['a'])
  })
})

describe('normalize: old cook history', () => {
  it('turns a recipe\'s cook ratings into one rating and keeps the latest cook photo', () => {
    const data = normalize({
      recipes: [{ id: 'r1', name: 'Dal' }, { id: 'r2', name: 'Soup', rating: 5, photoId: 'own' }],
      meals: [
        { id: 'm1', recipeId: 'r1', date: '2026-01-01', rating: 3, photoId: 'old' },
        { id: 'm2', recipeId: 'r1', date: '2026-02-01', rating: 4, photoId: 'new' },
        { id: 'm3', recipeId: 'r2', date: '2026-02-01', rating: 1, photoId: 'x' },
      ],
    })
    expect(data.recipes[0]).toMatchObject({ rating: 4, photoId: 'new' })
    expect(data.recipes[1]).toMatchObject({ rating: 5, photoId: 'own' })
  })
})
