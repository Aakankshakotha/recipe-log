import { createContext, useContext } from 'react'
import type { NutritionFilter } from './lib/nutrition'

export type Tab = 'today' | 'journal' | 'collections' | 'favorites' | 'settings'

export interface Nav {
  go: (tab: Tab) => void
  openRecipe: (id: string) => void
  /** Opens the Journal straight on the "Log a recipe" form. */
  logRecipe: () => void
  /** Opens the Journal already filtered by a nutrition label. */
  browseNutrition: (filter: NutritionFilter) => void
  toast: (message: string) => void
}

export const NavContext = createContext<Nav | null>(null)

export function useNav(): Nav {
  const nav = useContext(NavContext)
  if (!nav) throw new Error('useNav must be used inside NavContext')
  return nav
}
