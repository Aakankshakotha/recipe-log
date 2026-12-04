import type { Member } from '../types'
import { findAvoided } from './ingredients'

export interface AvoidWarning {
  member: Member
  matched: string[]
}

export function avoidWarnings(ingredients: string[], members: Member[]): AvoidWarning[] {
  return members
    .map((member) => ({ member, matched: findAvoided(ingredients, member.avoid) }))
    .filter((w) => w.matched.length > 0)
}

export const describeWarnings = (warnings: AvoidWarning[]) =>
  warnings.map((w) => `${w.member.name}: ${w.matched.join(', ')}`).join(' · ')
