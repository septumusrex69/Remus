/**
 * Renders a sample quote PDF from made-up data, to look at the layout (Remus · Handover 9).
 * Run: npx tsx scripts/qa/render-quote-pdf.ts <out.pdf> <detail> [photo ...]
 * No database, no network: the logo is read from public/brand, the photos from the paths given.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { buildQuotePdf } from '../../api/_lib/quotePdf.js'

const [out = '/tmp/sample-quote.pdf', detail = 'grouped', ...photos] = process.argv.slice(2)
const root = path.resolve(import.meta.dirname, '../..')
const logo = readFileSync(path.join(root, 'public/brand/urban-haus-logo.png'))
globalThis.fetch = (async () => new Response(logo, { headers: { 'content-type': 'image/png' } })) as typeof fetch

const it = (section: string, description: string, kind: string, quantity: number, unit: string, unit_price: number, details: string | null = null) =>
  ({ section, description, kind, quantity, unit, unit_price, details })
const tables: Record<string, unknown> = {
  quotes: { id: 'q', number: 'Q-0018', title: 'Bathroom and kitchen renovation', site_address: '177 Atterbury Street, Garsfontein, Pretoria', issue_date: '2026-12-15', valid_until: '2027-01-14',
    scope: 'Strip and redo the main bathroom, paint the walls, open up the kitchen and replace the sink and taps.', notes: 'Plumbing costs may change depending on the concrete structure.',
    terms: '50% deposit on acceptance, balance on completion. Quote valid for 30 days. Prices exclude unforeseen structural work.', discount: 0, management_fee_pct: 10, deposit_pct: 50,
    show_plan: true, vat_rate: 0, company_id: null, contact_id: 'c', client_detail: detail },
  quote_items: [
    it('Bathroom', 'Toilet suite', 'material', 2, 'each', 2640), it('Bathroom', 'Shower head and mixer', 'material', 1, 'each', 1850),
    it('Bathroom', 'Galvanised pipe', 'material', 12, 'm', 145), it('Bathroom', 'Wall and floor tiles', 'material', 18.5, 'm²', 395),
    it('Bathroom', 'Toilet installation', 'labour', 1, 'sum', 4800), it('Bathroom', 'Shower installation', 'labour', 1, 'sum', 7200),
    it('Bathroom', 'Tiling', 'subcontractor', 1, 'sum', 8000, 'Walls to ceiling height, floor with a 2% fall to the drain.'),
    it('Kitchen', 'Kitchen sink, single bowl', 'material', 1, 'each', 983.94), it('Kitchen', 'Tap mixer', 'material', 1, 'each', 718.8),
    it('Kitchen', 'Plumber: remove and fit sink', 'labour', 1, 'sum', 3600),
    it('Painting', 'Paint interior walls, two coats', 'labour', 120, 'm²', 85),
  ],
  company_settings: { vat_registered: false, name: 'Urban Haus Construction', address: '12 Builders Lane, Centurion, 0157', phone: '012 345 6789', email: 'info@urbanhausgroup.co.za', vat_no: '4123456789',
    bank_details: 'FNB Business Cheque\nAccount 62 1234 5678\nBranch 250655', plan_disclaimer: 'This timeline is an estimate based on our planning at the time of quoting. Days are working days.' },
  quote_attachments: photos.map((p, i) => ({ file_path: p, file_name: path.basename(p), mime_type: p.endsWith('.png') ? 'image/png' : 'image/jpeg', caption: ['Bathroom concept', 'Kitchen today', 'Paint colour'][i] ?? null, show_on_quote: true })),
  quote_stages: [
    { name: 'Bathroom', duration_days: 8, start_mode: 'start', start_ref: null, lag_days: 0 },
    { name: 'Kitchen', duration_days: 3, start_mode: 'after', start_ref: 'Bathroom', lag_days: 0 },
    { name: 'Painting', duration_days: 4, start_mode: 'with', start_ref: 'Kitchen', lag_days: 1 },
  ],
  contacts: { first_name: 'Anita', last_name: 'Botha', address: '177 Atterbury Street, Garsfontein, Pretoria', email: 'anita.botha@example.co.za' },
}
const db = {
  from(t: string) {
    const data = tables[t]
    const q = {
      select: () => q, eq: () => q, order: () => Promise.resolve({ data, error: null }),
      maybeSingle: () => Promise.resolve({ data, error: null }),
      then: (f: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(f),
    }
    return q
  },
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pdf = await buildQuotePdf(db as any, 'q', async (p) => readFileSync(p))
writeFileSync(out, pdf.bytes)
console.log(out, pdf.totals)
