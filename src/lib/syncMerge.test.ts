import { describe, expect, it } from 'vitest'
import { normalize } from '../store'
import { diff, mergeSnapshot, stable, toSnapshot, type RemoteRow } from './syncCore'
import { applyPull, canonical } from './syncMerge'

// A recipe as an OLDER version of the app saved it: no description, cook time or effort
const oldShape = { id: 'r1', name: 'Palak pulav', category: 'Lunch', prepMinutes: null, servings: 2, ingredients: ['rice'], steps: [], notes: '', tags: [], favorite: false, photoId: null, createdAt: '2026-11-01T00:00:00Z' }
// The same recipe after being edited elsewhere: ingredients and a method added
const edited = { ...oldShape, ingredients: ['100 g rice', '100 g palak'], steps: ['Wash the rice', 'Cook with palak'] }

const remoteRow = (data: object): RemoteRow => ({ collection: 'recipes', id: 'r1', data: data as Record<string, unknown>, deleted: false })
const dataWith = (recipe: object) => normalize({ recipes: [recipe] } as never)

describe('an app upgrade is not an edit', () => {
  it('does not push a recipe just because newer versions add fields to it', () => {
    const snapshot = toSnapshot({ recipes: [oldShape], meals: [], members: [], settings: {} } as never) // saved by the old version
    const inMemory = dataWith(oldShape) // the new version fills in the new fields
    expect(diff(snapshot, inMemory)).toHaveLength(1) // without the fix: looks edited, would be pushed
    expect(diff(snapshot, inMemory, canonical)).toEqual([]) // with it: unchanged
  })

  it('still pushes a real edit', () => {
    const snapshot = toSnapshot({ recipes: [oldShape], meals: [], members: [], settings: {} } as never)
    const rows = diff(snapshot, dataWith({ ...oldShape, steps: ['Boil'] }), canonical)
    expect(rows).toHaveLength(1)
  })
})

describe('applyPull keeps the newer edits', () => {
  it('takes the server version when this device only has an older copy it never edited', () => {
    const snapshot = toSnapshot({ recipes: [oldShape], meals: [], members: [], settings: {} } as never)
    const { data, copies } = applyPull(dataWith(oldShape), snapshot, [remoteRow(edited)])
    expect(data.recipes).toHaveLength(1)
    expect(data.recipes[0].steps).toEqual(['Wash the rice', 'Cook with palak'])
    expect(copies).toEqual([])
  })

  it('does not send the old copy back after pulling (the bug that lost edits)', () => {
    // Phone: has the old recipe, was synced before. Cloud: the edited version.
    const snapshot = toSnapshot({ recipes: [oldShape], meals: [], members: [], settings: {} } as never)
    const phone = dataWith(oldShape)
    const pulled = applyPull(phone, snapshot, [remoteRow(edited)])
    const afterPull = mergeSnapshot(snapshot, pulled.snapshot)
    // The push that follows must compare the data it has NOW (the edited recipe), not the old copy
    expect(diff(afterPull, pulled.data, canonical)).toEqual([])
    // ...whereas comparing the old copy with the fresh snapshot would have sent the old one back
    expect(diff(afterPull, phone, canonical)).toHaveLength(1)
  })

  it('first sign-in on a device with an old copy of the same recipe: the cloud edit wins, the old copy is kept', () => {
    // Never synced from here (empty snapshot), e.g. restored from an old backup
    const { data, copies } = applyPull(dataWith(oldShape), {}, [remoteRow(edited)])
    const main = data.recipes.find((r) => r.id === 'r1')!
    expect(main.steps).toEqual(['Wash the rice', 'Cook with palak']) // the edit survived
    expect(copies).toEqual(['Palak pulav'])
    const copy = data.recipes.find((r) => r.id !== 'r1')!
    expect(copy.name).toBe('Palak pulav (from this device)')
    expect(copy.ingredients).toEqual(['rice']) // nothing from this device was thrown away
  })

  it('keeps this device\'s version as a copy when both sides edited the recipe', () => {
    const snapshot = toSnapshot({ recipes: [oldShape], meals: [], members: [], settings: {} } as never)
    const editedHere = dataWith({ ...oldShape, notes: 'less salt' })
    const { data, copies } = applyPull(editedHere, snapshot, [remoteRow(edited)])
    expect(data.recipes.find((r) => r.id === 'r1')!.steps).toEqual(['Wash the rice', 'Cook with palak'])
    expect(copies).toEqual(['Palak pulav'])
    expect(data.recipes.find((r) => r.name.endsWith('(from this device)'))!.notes).toBe('less salt')
  })

  it('does not make a copy when the two versions are the same', () => {
    const same = dataWith(edited)
    const { data, copies } = applyPull(same, {}, [remoteRow(edited)])
    expect(copies).toEqual([])
    expect(data.recipes).toHaveLength(1)
  })

  it('the copy is new, so the next push sends it and nothing is lost', () => {
    const { data, snapshot: update } = applyPull(dataWith(oldShape), {}, [remoteRow(edited)])
    const rows = diff(mergeSnapshot({}, update), data, canonical)
    expect(rows.map((r) => r.id)).not.toContain('r1') // the cloud's recipe is not re-sent
    expect(rows).toHaveLength(1) // only the copy
  })

  it('ignores a recipe the server deleted', () => {
    const deleted: RemoteRow = { collection: 'recipes', id: 'r1', data: null, deleted: true }
    expect(applyPull(dataWith(oldShape), {}, [deleted]).data.recipes).toEqual([])
  })
})

describe('stable', () => {
  it('compares the same whatever the key order', () => {
    expect(stable({ b: 1, a: 2 })).toBe(stable({ a: 2, b: 1 }))
  })
})
