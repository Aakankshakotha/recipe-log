import { fibreLabel, sugarLabel, type Nutrition } from '../lib/nutrition'

/** Up to three small labels for a recipe card. Shows nothing when no ingredient is recognised. */
export function NutritionBadges({ n, max = 3 }: { n: Nutrition; max?: number }) {
  if (n.counted === 0) return null
  const labels: [string, string][] = []
  if (n.balanced) labels.push(['balanced', 'Balanced'])
  if (n.highProtein) labels.push(['protein', 'High protein'])
  else if (n.proteinLevel === 'moderate') labels.push(['protein-mid', 'Moderate protein'])
  const sugar = sugarLabel(n)
  if (sugar) labels.push(sugar)
  const fibre = fibreLabel(n)
  if (fibre) labels.push(fibre)
  if (labels.length === 0) return null
  return (
    <div className="nutri-badges small-badges">
      {labels.slice(0, max).map(([kind, text]) => (
        <span key={kind} className={`nbadge ${kind}`}>
          {text}
        </span>
      ))}
    </div>
  )
}
