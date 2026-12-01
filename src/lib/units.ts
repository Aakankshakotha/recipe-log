/** Grams in one spoon, cup or piece of a particular food. Millilitres default to 1 g. */
export interface Weights {
  tsp?: number
  tbsp?: number
  cup?: number
  ml?: number
  /** One whole item: a carrot, a banana. */
  piece?: number
}

/**
 * How many grams a quantity of an ingredient weighs, or null when it can't be told ("a handful", "1 jar",
 * or "2 tbsp" of something we have no spoon weight for).
 */
export function weightInGrams(quantity: number, unit: string | null, w: Weights): number | null {
  switch (unit) {
    case 'g': return quantity
    case 'kg': return quantity * 1000
    case 'oz': return quantity * 28.35
    case 'lb': return quantity * 453.6
    case 'pinch': return quantity * 0.4
    case 'tsp': return w.tsp ? quantity * w.tsp : null
    case 'tbsp': return w.tbsp ? quantity * w.tbsp : null
    case 'cup': return w.cup ? quantity * w.cup : null
    case 'ml': return quantity * (w.ml ?? 1)
    case 'l': return quantity * 1000 * (w.ml ?? 1)
    case 'piece':
    case null: return w.piece ? quantity * w.piece : null
    default: return null
  }
}
