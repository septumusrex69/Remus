import { round2 } from './format'
import { priceFromMarkup } from './quoteMath'
import type { LineKind, PrelimBasis, QuoteItem } from '../types'

/*
 * QS COSTING (Remus · Handover 9, migration 0052): the arithmetic learnt from a quantity surveyor's workbook
 * (ContraQS, House Grobbelaar), kept apart from the screens so it can be tested. Four parts:
 *   1. rate build-up  -- a unit's cost in labour, materials, plant and subcontractor;
 *   2. preliminaries  -- fixed, per month of the job, or a % of the rest's cost;
 *   3. buying         -- waste and the size the store sells, rounded up to whole packs;
 *   4. progress claims -- value done to date, less earlier claims, less retention.
 */

type Costed = Pick<QuoteItem, 'quantity' | 'unit_cost' | 'markup_pct' | 'unit_price'> &
  Partial<Pick<QuoteItem, 'kind' | 'rate_labour' | 'rate_material' | 'rate_plant' | 'rate_sub' | 'prelim_basis' | 'prelim_value_pct'>>

// ---------- 1. Rate build-up ----------

export const BUILD_UP_PARTS = [
  { key: 'rate_labour', label: 'Labour' },
  { key: 'rate_material', label: 'Materials' },
  { key: 'rate_plant', label: 'Plant' },
  { key: 'rate_sub', label: 'Subcontractor' },
] as const

export type BuildUpKey = (typeof BUILD_UP_PARTS)[number]['key']

const n = (v: unknown) => (v == null || Number.isNaN(Number(v)) ? 0 : Number(v))

/** Does the line carry a build-up (any of the four filled)? */
export function hasBuildUp(l: Partial<Record<BuildUpKey, number | null>>): boolean {
  return BUILD_UP_PARTS.some((p) => l[p.key] != null)
}

/** One unit's cost from its build-up. */
export function buildUpCost(l: Partial<Record<BuildUpKey, number | null>>): number {
  return round2(BUILD_UP_PARTS.reduce((s, p) => s + n(l[p.key]), 0))
}

/** A line with a build-up costs what its parts add up to; its price follows from the markup. */
export function withBuildUp<T extends Costed>(l: T): T {
  if (!hasBuildUp(l)) return l
  const unit_cost = buildUpCost(l)
  return { ...l, unit_cost, unit_price: priceFromMarkup(unit_cost, n(l.markup_pct)) }
}

export interface CostSplit {
  labour: number
  material: number
  plant: number
  subcontractor: number
}

/**
 * The quote's cost in the four parts. A line with a build-up splits by it; a line without one counts wholly
 * under its kind (no kind = materials), as before.
 */
export function costSplit(lines: Costed[]): CostSplit {
  const out: CostSplit = { labour: 0, material: 0, plant: 0, subcontractor: 0 }
  for (const l of lines) {
    const q = n(l.quantity)
    if (hasBuildUp(l)) {
      out.labour += q * n(l.rate_labour)
      out.material += q * n(l.rate_material)
      out.plant += q * n(l.rate_plant)
      out.subcontractor += q * n(l.rate_sub)
    } else {
      const k: LineKind = l.kind ?? 'material'
      out[k] += q * n(l.unit_cost)
    }
  }
  return { labour: round2(out.labour), material: round2(out.material), plant: round2(out.plant), subcontractor: round2(out.subcontractor) }
}

// ---------- 2. Preliminaries ----------

/** Working days in a month (260 a year over 12), as a QS counts them. */
export const WORKING_DAYS_PER_MONTH = 21.67

/** The job's length in months, to one decimal, from its working days on the plan. */
export function jobMonths(totalDays: number): number {
  if (!(totalDays > 0)) return 0
  return Math.max(0.1, Math.round((totalDays / WORKING_DAYS_PER_MONTH) * 10) / 10)
}

export const PRELIM_LABEL: Record<PrelimBasis, string> = {
  fixed: 'Fixed (once-off)',
  time: 'Per month of the job',
  value: '% of the job',
}

/**
 * Prices the preliminary lines. A per-month line's quantity is the job's months (left alone while the plan has
 * no days). A % line costs its % of the cost of every line that is not itself a % line, one of them.
 */
export function applyPrelims<T extends Costed>(lines: T[], totalDays: number): T[] {
  const months = jobMonths(totalDays)
  const timed = lines.map((l) => (l.prelim_basis === 'time' && months > 0 && n(l.quantity) !== months ? { ...l, quantity: months } : l))
  const base = timed.filter((l) => l.prelim_basis !== 'value').reduce((s, l) => s + n(l.quantity) * n(l.unit_cost), 0)
  return timed.map((l) => {
    if (l.prelim_basis !== 'value') return l
    const unit_cost = round2((base * n(l.prelim_value_pct)) / 100)
    if (unit_cost === n(l.unit_cost) && n(l.quantity) === 1) return l
    return { ...l, quantity: 1, unit_cost, unit_price: priceFromMarkup(unit_cost, n(l.markup_pct)) }
  })
}

// ---------- 3. Buying in ordering units ----------

export interface OrderQty {
  /** What the job needs, waste included, in the line's unit. */
  need: number
  /** Whole packs to buy, when a pack size is set. */
  packs: number | null
}

export function orderQty(quantity: number, wastePct?: number | null, packSize?: number | null): OrderQty {
  const need = Math.round(n(quantity) * (1 + n(wastePct) / 100) * 1000) / 1000
  const size = n(packSize)
  // A hair under a whole pack (float noise) is not a whole extra pack.
  return { need, packs: size > 0 ? Math.ceil(need / size - 1e-9) : null }
}

// ---------- 4. Progress claims ----------

/** Lines in different claims are the same line by their quote line or variation, else by section and words. */
export function claimKey(l: { quote_item_id?: string | null; variation_id?: string | null; section?: string | null; description: string }): string {
  if (l.variation_id) return `v:${l.variation_id}`
  return `t:${(l.section ?? '').trim().toLowerCase()}|${l.description.trim().toLowerCase()}`
}

export interface ClaimLineInput {
  key: string
  contract_amount: number
  pct_complete: number
}

export interface ClaimFigures {
  contract: number
  doneToDate: number
  previous: number
  thisClaim: number
  retention: number
  net: number
  vat: number
  total: number
  /** Done to date over the contract, 0-100. */
  pctOverall: number | null
}

/**
 * A claim: value done to date (each line's amount × its %), less what the claim before it had done to date,
 * less retention on this claim, plus VAT. `previousPct` is the claim before's % per line key.
 */
export function claimFigures(lines: ClaimLineInput[], previousPct: Map<string, number>, retentionPct: number, vatRate: number): ClaimFigures {
  let contract = 0
  let done = 0
  let prev = 0
  for (const l of lines) {
    const amt = n(l.contract_amount)
    contract += amt
    done += (amt * Math.min(100, Math.max(0, n(l.pct_complete)))) / 100
    prev += (amt * Math.min(100, Math.max(0, previousPct.get(l.key) ?? 0))) / 100
  }
  const thisClaim = round2(done - prev)
  const retention = round2((thisClaim * n(retentionPct)) / 100)
  const net = round2(thisClaim - retention)
  const vat = round2((net * n(vatRate)) / 100)
  return {
    contract: round2(contract),
    doneToDate: round2(done),
    previous: round2(prev),
    thisClaim,
    retention,
    net,
    vat,
    total: round2(net + vat),
    pctOverall: contract ? Math.round((done / contract) * 1000) / 10 : null,
  }
}
