import { useSyncExternalStore } from 'react'
import { foodsVersion, subscribeFoods } from './foods'

/** A number that changes whenever the list of foods does. Use it as a dependency so labels recompute. */
export const useFoodsVersion = () => useSyncExternalStore(subscribeFoods, foodsVersion)
