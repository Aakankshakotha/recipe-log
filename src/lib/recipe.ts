import type { Effort, Recipe } from '../types'

/** Prep plus cook time, or null when neither is known. */
export function totalMinutes(r: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>): number | null {
  if (r.prepMinutes == null && r.cookMinutes == null) return null
  return (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0)
}

export const EFFORTS: { value: Effort; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'weekend', label: 'Weekend project' },
]

export const effortLabel = (e: Effort | '') => EFFORTS.find((x) => x.value === e)?.label ?? ''
