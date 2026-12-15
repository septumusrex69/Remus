/**
 * WHAT THE CLIENT SEES on a quote (Remus · Handover 9, Stephan 15 Dec 2026): "a really detailed versus a semi-detailed
 * versus a super simple quotation". The lines stay as Urban Haus built them; only the client's copy (PDF, print
 * view, signing page) is folded:
 *
 *   detailed -- every line, as built.
 *   grouped  -- per section, the materials become one "Materials" line listing what goes in (no prices per item),
 *               and the labour and subcontractor lines become one "Labour and installation" line. A section with
 *               one line of a kind keeps it as it is. Site costs (preliminaries) stay on their own.
 *   simple   -- one line per section, its total.
 *
 * A folded row is `lump`: quantity 1, the amount as its rate; the PDF and print view leave Qty, Unit and Rate
 * blank for it. The totals do not change: every rand of every line is still counted, once.
 *
 * A copy of api/_lib/quoteClientLines.ts, which the PDF and signing page use (api/ cannot import from src/);
 * src/lib/quoteClientLines.test.ts runs both on the same lines, so the PDF and the screen cannot drift apart.
 */
export const CLIENT_DETAILS = ['detailed', 'grouped', 'simple'] as const
export type ClientDetail = (typeof CLIENT_DETAILS)[number]

export interface ClientItemIn {
  section: string | null
  description: string
  details?: string | null
  quantity: number
  unit: string
  unit_price: number
  kind?: string | null
  prelim_basis?: string | null
}

export interface ClientRow {
  section: string | null
  description: string
  details: string | null
  quantity: number
  unit: string
  unit_price: number
  /** A folded row: show only its description, details and amount. */
  lump: boolean
}

const r2 = (n: number) => Math.round(n * 100) / 100
const amountOf = (i: ClientItemIn) => Number(i.quantity) * Number(i.unit_price)
const qtyText = (n: number) => String(Math.round(n * 100) / 100)

/** "2 × Toilet", "12.5 m² Floor tiles". */
function itemText(i: ClientItemIn): string {
  const q = Number(i.quantity)
  const what = i.description.trim()
  if (!q || (q === 1 && (i.unit === 'each' || i.unit === 'sum' || i.unit === 'item'))) return what
  return i.unit === 'each' || i.unit === 'sum' || i.unit === 'item' ? `${qtyText(q)} × ${what}` : `${qtyText(q)} ${i.unit} ${what}`
}

const asIs = (i: ClientItemIn): ClientRow => ({
  section: i.section || null, description: i.description, details: i.details ?? null,
  quantity: Number(i.quantity), unit: i.unit, unit_price: Number(i.unit_price), lump: false,
})

const lump = (section: string | null, description: string, details: string | null, amount: number): ClientRow => ({
  section, description, details, quantity: 1, unit: '', unit_price: r2(amount), lump: true,
})

export function clientDetailOf(v: unknown): ClientDetail {
  return v === 'grouped' || v === 'simple' ? v : 'detailed'
}

/** The client's rows, in section order. Blank placeholder lines (no words, no money) are left out. */
export function clientRows(items: ClientItemIn[], detail: ClientDetail): ClientRow[] {
  const real = items.filter((i) => i.description.trim() || Number(i.unit_price))
  if (detail === 'detailed') return real.map(asIs)

  const sections: { section: string | null; items: ClientItemIn[] }[] = []
  for (const i of real) {
    const s = i.section || null
    let g = sections.find((x) => x.section === s)
    if (!g) sections.push((g = { section: s, items: [] }))
    g.items.push(i)
  }

  if (detail === 'simple') {
    return sections.map((g) => lump(null, g.section ?? 'Work', null, g.items.reduce((s, i) => s + amountOf(i), 0)))
  }

  const out: ClientRow[] = []
  for (const g of sections) {
    const isLabour = (i: ClientItemIn) => !i.prelim_basis && (i.kind === 'labour' || i.kind === 'subcontractor')
    const isMaterial = (i: ClientItemIn) => !i.prelim_basis && !isLabour(i)
    const mats = g.items.filter(isMaterial)
    const labs = g.items.filter(isLabour)
    let matDone = false
    let labDone = false
    for (const i of g.items) {
      if (isMaterial(i) && mats.length > 1) {
        if (!matDone) {
          out.push(lump(g.section, 'Materials', mats.map(itemText).filter(Boolean).join('\n'), mats.reduce((s, x) => s + amountOf(x), 0)))
          matDone = true
        }
      } else if (isLabour(i) && labs.length > 1) {
        if (!labDone) {
          out.push(lump(g.section, 'Labour and installation', null, labs.reduce((s, x) => s + amountOf(x), 0)))
          labDone = true
        }
      } else {
        out.push(asIs(i))
      }
    }
  }
  return out
}
