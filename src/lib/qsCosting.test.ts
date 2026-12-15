import { describe, expect, it } from 'vitest'
import { applyPrelims, buildUpCost, claimFigures, claimKey, costSplit, hasBuildUp, jobMonths, orderQty, withBuildUp } from './qsCosting'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const line = (p: Record<string, unknown> = {}): any => ({ quantity: 1, unit_cost: 0, markup_pct: 0, unit_price: 0, ...p })

describe('rate build-up', () => {
  it('a line with any part filled costs the sum of its parts', () => {
    const l = withBuildUp(line({ quantity: 10, markup_pct: 20, rate_labour: 100, rate_material: 250.5, rate_plant: null, rate_sub: 0 }))
    expect(hasBuildUp(l)).toBe(true)
    expect(l.unit_cost).toBe(350.5)
    expect(l.unit_price).toBe(420.6)
  })
  it('a line without a build-up is left alone', () => {
    const l = line({ unit_cost: 99, unit_price: 120 })
    expect(withBuildUp(l)).toBe(l)
    expect(buildUpCost({})).toBe(0)
  })
  it('splits cost by build-up, else wholly by kind', () => {
    const s = costSplit([
      line({ quantity: 2, unit_cost: 300, rate_labour: 100, rate_material: 150, rate_plant: 50 }),
      line({ quantity: 3, unit_cost: 10, kind: 'labour' }),
      line({ quantity: 1, unit_cost: 500, kind: 'subcontractor' }),
      line({ quantity: 4, unit_cost: 5 }),
    ])
    expect(s).toEqual({ labour: 230, material: 320, plant: 100, subcontractor: 500 })
  })
})

describe('preliminaries', () => {
  it('months from working days', () => {
    expect(jobMonths(0)).toBe(0)
    expect(jobMonths(260)).toBe(12)
    expect(jobMonths(1)).toBe(0.1)
  })
  it('per-month lines follow the plan, % lines take a share of the rest', () => {
    const out = applyPrelims([
      line({ quantity: 1, unit_cost: 1000 }),
      line({ quantity: 2, unit_cost: 500, prelim_basis: 'time' }),
      line({ quantity: 0, unit_cost: 0, markup_pct: 10, prelim_basis: 'value', prelim_value_pct: 5 }),
    ], 65)
    expect(out[1].quantity).toBe(3)
    expect(out[2].quantity).toBe(1)
    expect(out[2].unit_cost).toBe(125) // 5% of 1000 + 3 × 500
    expect(out[2].unit_price).toBe(137.5)
  })
  it('leaves per-month lines alone while the plan has no days', () => {
    const l = line({ quantity: 4, prelim_basis: 'time' })
    expect(applyPrelims([l], 0)[0]).toBe(l)
  })
})

describe('buying', () => {
  it('adds waste and rounds up to whole packs', () => {
    expect(orderQty(109.2, 10, 6)).toEqual({ need: 120.12, packs: 21 })
    expect(orderQty(12, 0, 6)).toEqual({ need: 12, packs: 2 })
    expect(orderQty(5, null, null)).toEqual({ need: 5, packs: null })
  })
})

describe('progress claims', () => {
  it('this claim is done to date less the claim before, less retention, plus VAT', () => {
    const lines = [
      { key: 'a', contract_amount: 10000, pct_complete: 50 },
      { key: 'b', contract_amount: 5000, pct_complete: 100 },
    ]
    const f = claimFigures(lines, new Map([['a', 20], ['b', 100]]), 5, 15)
    expect(f.doneToDate).toBe(10000)
    expect(f.previous).toBe(7000)
    expect(f.thisClaim).toBe(3000)
    expect(f.retention).toBe(150)
    expect(f.net).toBe(2850)
    expect(f.vat).toBe(427.5)
    expect(f.total).toBe(3277.5)
    expect(f.pctOverall).toBe(66.7)
  })
  it('matches lines by words when the quote line was saved again', () => {
    expect(claimKey({ quote_item_id: 'x', section: 'Roof ', description: 'Sheeting' })).toBe(claimKey({ quote_item_id: 'y', section: 'roof', description: 'sheeting ' }))
    expect(claimKey({ variation_id: 'v1', description: 'Extra' })).toBe('v:v1')
  })
})
