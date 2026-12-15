import { describe, expect, it } from 'vitest'
import { clientDetailOf, clientRows, type ClientItemIn } from './quoteClientLines'
import * as server from '../../api/_lib/quoteClientLines'

const bathroom: ClientItemIn[] = [
  { section: 'Bathroom', description: 'Toilet', quantity: 1, unit: 'each', unit_price: 3000, kind: 'material' },
  { section: 'Bathroom', description: 'Shower head', quantity: 2, unit: 'each', unit_price: 500, kind: 'material' },
  { section: 'Bathroom', description: 'Galvanised pipe', quantity: 12, unit: 'm', unit_price: 100, kind: 'material' },
  { section: 'Bathroom', description: 'Toilet installation', quantity: 1, unit: 'sum', unit_price: 8000, kind: 'labour' },
  { section: 'Bathroom', description: 'Shower installation', quantity: 1, unit: 'sum', unit_price: 12000, kind: 'subcontractor' },
  { section: 'Kitchen', description: 'Sink', quantity: 1, unit: 'each', unit_price: 900, kind: 'material' },
  { section: 'Kitchen', description: 'Fit sink', quantity: 1, unit: 'sum', unit_price: 600, kind: 'labour' },
  { section: 'Site', description: 'Site office', quantity: 3, unit: 'sum', unit_price: 1000, kind: 'material', prelim_basis: 'time' },
  { section: 'Site', description: 'Skip', quantity: 1, unit: 'each', unit_price: 1500, kind: 'material' },
  { section: 'Site', description: '', quantity: 0, unit: 'each', unit_price: 0 },
]
const total = (rows: { quantity: number; unit_price: number }[]) => Math.round(rows.reduce((s, r) => s + r.quantity * r.unit_price, 0) * 100) / 100

describe("what the client sees on a quote", () => {
  it('detailed: every line, placeholders left out', () => {
    const r = clientRows(bathroom, 'detailed')
    expect(r).toHaveLength(9)
    expect(r.every((x) => !x.lump)).toBe(true)
  })
  it('grouped: one Materials line listing what goes in, one labour line; singles and site costs as they are', () => {
    const r = clientRows(bathroom, 'grouped')
    expect(r.map((x) => `${x.section}|${x.description}|${x.lump}`)).toEqual([
      'Bathroom|Materials|true', 'Bathroom|Labour and installation|true',
      'Kitchen|Sink|false', 'Kitchen|Fit sink|false',
      'Site|Site office|false', 'Site|Skip|false',
    ])
    expect(r[0].details).toBe('Toilet\n2 × Shower head\n12 m Galvanised pipe')
    expect(r[0].unit_price).toBe(5200)
    expect(r[1].details).toBeNull()
    expect(r[1].unit_price).toBe(20000)
  })
  it('simple: one line per section', () => {
    const r = clientRows(bathroom, 'simple')
    expect(r.map((x) => [x.description, x.unit_price])).toEqual([['Bathroom', 25200], ['Kitchen', 1500], ['Site', 4500]])
  })
  it('every level adds up to the same total', () => {
    for (const d of ['detailed', 'grouped', 'simple'] as const) expect(total(clientRows(bathroom, d))).toBe(31200)
  })
  it('the PDF copy says the same as the screen copy', () => {
    for (const d of ['detailed', 'grouped', 'simple'] as const) expect(server.clientRows(bathroom, d)).toEqual(clientRows(bathroom, d))
    expect(clientDetailOf(undefined)).toBe('detailed')
    expect(clientDetailOf('grouped')).toBe('grouped')
  })
})
