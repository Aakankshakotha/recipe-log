import type { AppData } from '../types'
import { newId, normalize, normalizeItem } from '../store'
import { applyRemote, findConflicts, stable, type Canonical, type RemoteRow, type Snapshot, type SnapshotUpdate } from './syncCore'

/** Compares a stored record with today's shape of it (see `Canonical`). */
export const canonical: Canonical = (key, stored) => {
  const collection = key.split(':')[0]
  try {
    const item = normalizeItem(collection, JSON.parse(stored))
    return item === undefined ? stored : stable(item)
  } catch {
    return stored
  }
}

export interface PullResult {
  data: AppData
  snapshot: SnapshotUpdate
  /** Recipes kept as copies because they changed in two places. */
  copies: string[]
}

/**
 * Applies rows from the server to this device's data. The server's version wins, except that a recipe edited
 * here as well (or never synced from here and different) is kept as a copy named "(from this device)", so no edit
 * is lost silently. The copies are new, so the next push sends them to the server too.
 */
export function applyPull(local: AppData, snapshot: Snapshot, rows: RemoteRow[]): PullResult {
  const conflicts = findConflicts(local, snapshot, rows, canonical)
  const { data, snapshot: update } = applyRemote(local, rows)
  const merged = normalize(data)
  const copies = conflicts.map((r) => ({ ...r, id: newId(), name: `${r.name} (from this device)`, favorite: false }))
  return {
    data: copies.length ? { ...merged, recipes: [...merged.recipes, ...copies] } : merged,
    snapshot: update,
    copies: conflicts.map((r) => r.name),
  }
}
