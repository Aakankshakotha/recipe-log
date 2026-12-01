import { describe, expect, it } from 'vitest'
import { estimateFibre, fibreSource } from './fibre'

describe('fibreSource', () => {
  it('turns amounts into grams of fibre', () => {
    expect(fibreSource('100 g oats')?.grams).toBeCloseTo(10.6, 1)
    expect(fibreSource('86 gm wheat flour')?.grams).toBeCloseTo(9.8, 1) // atta: 11.4 g per 100 g
    expect(fibreSource('32 gm ragi')?.grams).toBeCloseTo(3.58, 1)
  })

  it('converts cups, spoons and whole items', () => {
    expect(fibreSource('1 cup oats')?.grams).toBeCloseTo(9.5, 1) // 90 g
    expect(fibreSource('1 tbsp chia seeds')?.grams).toBeCloseTo(4.1, 1) // 12 g
    expect(fibreSource('2 carrots')?.grams).toBeCloseTo(3.9, 1) // 2 x 70 g
    expect(fibreSource('1 banana')?.grams).toBeCloseTo(3.1, 1)
  })

  it('tells refined flour from whole wheat, and brown rice from white', () => {
    expect(fibreSource('100 g maida')?.grams).toBeCloseTo(2.7, 1)
    expect(fibreSource('100 g whole wheat flour')?.grams).toBeCloseTo(11.4, 1)
    expect(fibreSource('100 g brown rice')?.grams).toBeCloseTo(3.5, 1)
    expect(fibreSource('100 g basmati rice')?.grams).toBeCloseTo(1.3, 1)
  })

  it('does not mistake whole-wheat pasta for flour', () => {
    expect(fibreSource('250 g whole-wheat penne')?.grams).toBeCloseTo(20, 0) // 8 g per 100 g
  })

  it('leaves out foods without fibre and returns null grams when the amount is unusable', () => {
    expect(fibreSource('1 cup milk')).toBeUndefined()
    expect(fibreSource('28 gm oil')).toBeUndefined()
    expect(fibreSource('oats to taste')?.grams).toBeNull()
    expect(fibreSource('2 tbsp carrot')?.grams).toBeNull() // no spoon weight for carrot
  })
})

describe('estimateFibre', () => {
  const bread = ['86 gm wheat flour', '32 gm ragi', '4 g yeast', '28 gm oil', '120 ml water', '30 ml milk']

  it('divides the total across the servings', () => {
    const e = estimateFibre(bread, 4)
    expect(e.totalGrams).toBeCloseTo(13.4, 1)
    expect(e.gramsPerServing).toBeCloseTo(3.35, 1)
    expect(e.level).toBe('moderate')
  })

  it('uses the FDA bands: 5 g or more is high, 2.5 to 5 g a good source', () => {
    expect(estimateFibre(bread, 2).level).toBe('high')
    expect(estimateFibre(bread, 4).level).toBe('moderate')
    expect(estimateFibre(bread, 6).level).toBe('low')
  })

  it('is unknown when there is nothing to measure', () => {
    expect(estimateFibre(['Carrot', 'Onion'], 2).level).toBe('unknown')
    expect(estimateFibre(['1 cup milk', '1 tsp salt'], 2).level).toBe('unknown')
  })

  it('flags a partial estimate when an amount is missing', () => {
    const e = estimateFibre(['100 g oats', 'chia seeds'], 2)
    expect(e.partial).toBe(true)
    expect(e.gramsPerServing).toBeCloseTo(5.3, 1)
  })

  it('counts a missing serving number as one serving', () => {
    expect(estimateFibre(['100 g oats'], null).gramsPerServing).toBeCloseTo(10.6, 1)
  })
})
