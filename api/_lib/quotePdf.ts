import { clientDetailOf, clientRows, type ClientRow } from './quoteClientLines.js'
import { PDFDocument, StandardFonts, clip, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { SupabaseClient } from '@supabase/supabase-js'
import { quoteFileLoader, shrinkPhoto, type QuoteFileLoader } from './quoteFiles.js'
import { scheduleStageRows, type StageRow } from './quoteSchedule.js'

/**
 * Builds an A4 PDF of a quote, laid out like the in-app print view (src/pages/build/quotes/QuotePrint.tsx):
 * letterhead, client and project, line items by section, totals, visuals, notes, terms, banking
 * details and an acceptance block. Uses pdf-lib's built-in Helvetica, so nothing is read from disk.
 *
 * Reads everything through `db`, the caller's own Supabase client, so RLS applies.
 */

interface QuoteRow {
  id: string
  number: string | null
  title: string
  site_address: string | null
  issue_date: string
  valid_until: string | null
  scope?: string | null
  notes: string | null
  terms: string | null
  discount: number
  management_fee_pct?: number | null
  show_plan?: boolean | null
  deposit_pct?: number | null
  vat_rate: number
  company_id: string | null
  contact_id: string | null
}
interface ItemRow { section: string | null; description: string; details: string | null; quantity: number; unit: string; unit_price: number; kind?: string | null; prelim_basis?: string | null }
interface Settings { vat_registered?: boolean | null; plan_disclaimer?: string | null; name?: string; address?: string | null; phone?: string | null; email?: string | null; reg_no?: string | null; vat_no?: string | null; logo_url?: string | null; bank_details?: string | null }

export class QuotePdfError extends Error {}

/** Same rounding as round2 in src/lib/format.ts: cents, half away from zero, like Postgres round(x, 2). */
export function round2(n: number): number {
  if (!Number.isFinite(n)) return n
  const cents = Math.round(Number((Math.abs(n) * 100).toPrecision(15)))
  return (Math.sign(n) * cents) / 100 || 0
}

export function zar(n: number): string {
  const [int, frac] = Math.abs(n).toFixed(2).split('.')
  return `${n < 0 ? '-' : ''}R ${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${frac}`
}

function formatDate(ymd: string | null): string {
  if (!ymd) return ''
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[m - 1] ?? ''} ${y}`
}

export interface QuotePdf {
  bytes: Uint8Array
  filename: string
  totals: { subtotal: number; totalExcl: number; vat: number; totalIncl: number }
}

const A4 = { w: 595.28, h: 841.89 }
const MARGIN = 44
/** Room kept at the foot of every page for the footer line. */
const FOOT = 40
const INK = rgb(0.16, 0.17, 0.19) // charcoal
const MUTED = rgb(0.43, 0.45, 0.48)
const ACCENT = rgb(0.937, 0.404, 0.137) // Urban Haus orange #EF6723
const RULE = rgb(0.88, 0.87, 0.85)
const STONE = rgb(0.957, 0.945, 0.925) // #F4F1EC, the cards
const WHITE = rgb(1, 1, 1)

/** `load` lets the email share its downloads with the PDF, so each photo is fetched once. */
export async function buildQuotePdf(db: SupabaseClient, quoteId: string, load: QuoteFileLoader = quoteFileLoader(db)): Promise<QuotePdf> {
  const [quoteRes, itemsRes, settingsRes, attRes, stagesRes] = await Promise.all([
    db.from('quotes').select('*').eq('id', quoteId).maybeSingle(),
    // All columns: kind and prelim_basis decide what folds for the client, and prelim_basis exists only after 0052.
    db.from('quote_items').select('*').eq('quote_id', quoteId).order('sort_order'),
    db.from('company_settings').select('*').eq('id', true).maybeSingle(),
    db.from('quote_attachments').select('file_path, file_name, mime_type, caption, show_on_quote').eq('quote_id', quoteId).order('sort_order'),
    db.from('quote_stages').select('name, duration_days, start_mode, start_ref, lag_days').eq('quote_id', quoteId).order('sort_order'),
  ])
  const quote = quoteRes.data as QuoteRow | null
  if (!quote) throw new QuotePdfError('Quote not found.')
  // Leave out the blank placeholder line an empty section keeps (see QuoteEditor).
  const items = ((itemsRes.data ?? []) as ItemRow[]).filter((i) => i.description.trim() || Number(i.unit_price))
  // What the client sees (Remus · Handover 9): every line, grouped, or one line per section. Totals use `items`.
  const shown = clientRows(items, clientDetailOf((quote as { client_detail?: unknown }).client_detail))
  const settings = (settingsRes.data ?? {}) as Settings
  const gallery = ((attRes.data ?? []) as { file_path: string; mime_type: string | null; caption: string | null; show_on_quote: boolean }[])
    .filter((a) => a.show_on_quote && (a.mime_type === 'image/jpeg' || a.mime_type === 'image/png'))
    .slice(0, 8)

  const [company, contact] = await Promise.all([
    quote.company_id ? db.from('companies').select('name, address, email, vat_no').eq('id', quote.company_id).maybeSingle().then((r) => r.data) : null,
    quote.contact_id ? db.from('contacts').select('first_name, last_name, address, email').eq('id', quote.contact_id).maybeSingle().then((r) => r.data) : null,
  ])

  // Same arithmetic as the quote_totals view: VAT and total from the unrounded amount excl. VAT.
  const rawSubtotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unit_price), 0)
  const feePct = Number(quote.management_fee_pct || 0)
  const managementFee = round2((rawSubtotal * feePct) / 100)
  const rawExcl = rawSubtotal + managementFee - Number(quote.discount || 0)
  const rate = Number(quote.vat_rate || 0)
  const subtotal = round2(rawSubtotal)
  const totalExcl = round2(rawExcl)
  const vat = round2((rawExcl * rate) / 100)
  const totalIncl = round2(rawExcl * (1 + rate / 100))

  const pdf = await PDFDocument.create()
  pdf.setTitle(`Quote ${quote.number ?? ''} – ${quote.title}`)
  pdf.setAuthor(settings.name ?? '')
  pdf.setCreator('Remus')
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

  let page: PDFPage = pdf.addPage([A4.w, A4.h])
  let y = A4.h - MARGIN
  const right = A4.w - MARGIN
  const width = right - MARGIN

  // Helvetica here is WinAnsi-encoded: replace anything it can't draw rather than failing.
  const clean = (s: string, font: PDFFont) =>
    [...s.replace(/\t/g, ' ')].map((ch) => {
      try {
        font.encodeText(ch)
        return ch
      } catch {
        return '?'
      }
    }).join('')
  const textWidth = (s: string, size: number, font: PDFFont) => font.widthOfTextAtSize(clean(s, font), size)

  function wrap(s: string, size: number, font: PDFFont, maxWidth: number): string[] {
    const out: string[] = []
    for (const para of s.split(/\r?\n/)) {
      let line = ''
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word
        if (textWidth(next, size, font) <= maxWidth || !line) line = next
        else {
          out.push(line)
          line = word
        }
      }
      out.push(line)
    }
    return out
  }

  function ensure(space: number) {
    if (y - space < FOOT + 14) {
      page = pdf.addPage([A4.w, A4.h])
      y = A4.h - MARGIN
    }
  }

  function draw(s: string, x: number, size: number, opts: { font?: PDFFont; color?: ReturnType<typeof rgb>; align?: 'left' | 'right' } = {}) {
    const font = opts.font ?? regular
    const t = clean(s, font)
    const dx = opts.align === 'right' ? x - font.widthOfTextAtSize(t, size) : x
    page.drawText(t, { x: dx, y, size, font, color: opts.color ?? INK })
  }

  /** A section heading: a short orange bar and the label in spaced capitals. */
  function heading(label: string) {
    ensure(40)
    y -= 18
    page.drawRectangle({ x: MARGIN, y: y - 1, width: 3, height: 10, color: ACCENT })
    draw(label.toUpperCase(), MARGIN + 9, 8, { font: bold, color: INK })
    y -= 15
  }

  function block(label: string, body: string, size = 9) {
    const lines = wrap(body, size, regular, width)
    heading(label)
    for (const l of lines) {
      ensure(size + 4)
      draw(l, MARGIN, size, { color: rgb(0.25, 0.26, 0.28) })
      y -= size + 4
    }
  }

  /** A photo filling the box, cropped to it (centre), like CSS object-fit: cover. */
  function coverImage(img: PDFImage, x: number, bottom: number, w: number, h: number) {
    const sc = Math.max(w / img.width, h / img.height)
    const dw = img.width * sc
    const dh = img.height * sc
    page.pushOperators(pushGraphicsState(), rectangle(x, bottom, w, h), clip(), endPath())
    page.drawImage(img, { x: x + (w - dw) / 2, y: bottom + (h - dh) / 2, width: dw, height: dh })
    page.pushOperators(popGraphicsState())
  }

  // ---------- Photos first: the first one is the cover, the rest go in the Visuals grid ----------
  const images: { img: PDFImage; caption: string | null }[] = []
  {
    // All downloaded and shrunk at once, then embedded in order.
    const photos = await Promise.all(gallery.map(async (a) => {
      const buf = await load(a.file_path)
      return buf ? shrinkPhoto(buf, a.mime_type) : null
    }))
    for (const [i, a] of gallery.entries()) {
      const buf = photos[i]
      if (!buf) continue
      try {
        images.push({ img: a.mime_type === 'image/png' ? await pdf.embedPng(buf) : await pdf.embedJpg(buf), caption: a.caption })
      } catch {
        // skip images pdf-lib can't read (e.g. progressive or CMYK JPEGs it rejects)
      }
    }
  }

  // ---------- Letterhead: logo left; QUOTATION, number and dates right ----------
  let logo: PDFImage | null = null
  // The company's uploaded logo, else the Urban Haus logo that ships with the app (public/brand/).
  const logoUrl = settings.logo_url || `${(process.env.APP_URL || 'https://remus-xi.vercel.app').replace(/\/$/, '')}/brand/urban-haus-logo.png`
  try {
    const r = await fetch(logoUrl)
    const buf = new Uint8Array(await r.arrayBuffer())
    const type = r.headers.get('content-type') ?? ''
    if (!r.ok) throw new Error(`logo HTTP ${r.status}`)
    if (type.includes('png') || logoUrl.toLowerCase().endsWith('.png')) logo = await pdf.embedPng(buf)
    else if (type.includes('jpeg') || type.includes('jpg') || /\.jpe?g$/i.test(logoUrl)) logo = await pdf.embedJpg(buf)
  } catch {
    logo = null // an unreachable or unsupported logo falls back to the company name
  }
  const top = y
  if (logo) {
    const sc = Math.min(54 / logo.height, 190 / logo.width)
    page.drawImage(logo, { x: MARGIN, y: y - logo.height * sc, width: logo.width * sc, height: logo.height * sc })
    y -= logo.height * sc
  } else {
    y -= 18
    draw(settings.name ?? '', MARGIN, 18, { font: bold })
  }
  const leftBottom = y

  y = top - 9
  draw('Q U O T A T I O N', right, 8, { font: bold, color: ACCENT, align: 'right' })
  y -= 23
  draw(quote.number ?? '', right, 21, { font: bold, align: 'right' })
  y -= 15
  draw([`Date ${formatDate(quote.issue_date)}`, quote.valid_until ? `Valid until ${formatDate(quote.valid_until)}` : ''].filter(Boolean).join('   ·   '), right, 8, { color: MUTED, align: 'right' })
  y = Math.min(y, leftBottom) - 16

  // ---------- Cover: the first photo, full width, with the job's name on a dark band ----------
  const siteLine = quote.site_address?.trim() ?? ''
  if (images.length > 0) {
    const h = 200
    coverImage(images[0].img, MARGIN, y - h, width, h)
    const bandH = siteLine ? 46 : 34
    page.drawRectangle({ x: MARGIN, y: y - h, width, height: bandH, color: rgb(0.08, 0.08, 0.09), opacity: 0.72 })
    const titleY = y - h + bandH - 20
    page.drawText(clean(wrap(quote.title, 15, bold, width - 28)[0], bold), { x: MARGIN + 14, y: titleY, size: 15, font: bold, color: WHITE })
    if (siteLine) page.drawText(clean(wrap(siteLine, 8.5, regular, width - 28)[0], regular), { x: MARGIN + 14, y: titleY - 15, size: 8.5, font: regular, color: rgb(0.88, 0.88, 0.88) })
    page.drawRectangle({ x: MARGIN, y: y - h, width: 4, height: bandH, color: ACCENT })
    y -= h + 16
  } else {
    page.drawRectangle({ x: MARGIN, y: y - 50, width, height: 50, color: STONE })
    page.drawRectangle({ x: MARGIN, y: y - 50, width: 4, height: 50, color: ACCENT })
    page.drawText(clean(wrap(quote.title, 15, bold, width - 28)[0], bold), { x: MARGIN + 16, y: y - (siteLine ? 23 : 30), size: 15, font: bold, color: INK })
    if (siteLine) page.drawText(clean(wrap(siteLine, 8.5, regular, width - 28)[0], regular), { x: MARGIN + 16, y: y - 38, size: 8.5, font: regular, color: MUTED })
    y -= 66
  }

  // ---------- Two cards: who it is for, and who it is from ----------
  const gap = 12
  const cardW = (width - gap) / 2
  const pad = 12
  const contactName = contact ? `${contact.first_name} ${contact.last_name}`.trim() : ''
  type Ln = [string, PDFFont, ReturnType<typeof rgb>]
  const clientLines: Ln[] = []
  if (company) clientLines.push([company.name, bold, INK])
  if (contactName) clientLines.push([contactName, company ? regular : bold, INK])
  for (const l of (company?.address ?? contact?.address ?? '').split(/\r?\n/).filter(Boolean)) clientLines.push([l, regular, MUTED])
  const clientEmail = contact?.email ?? company?.email
  if (clientEmail) clientLines.push([clientEmail, regular, MUTED])
  if (company?.vat_no) clientLines.push([`VAT no: ${company.vat_no}`, regular, MUTED])
  const fromLines: Ln[] = []
  if (settings.name) fromLines.push([settings.name, bold, INK])
  for (const l of (settings.address ?? '').split(/\r?\n/).filter(Boolean)) fromLines.push([l, regular, MUTED])
  if (settings.phone) fromLines.push([`Tel ${settings.phone}`, regular, MUTED])
  if (settings.email) fromLines.push([settings.email, regular, MUTED])
  // A VAT number only when the company is registered for VAT (Urban Haus is not: Stephan, 15 Dec "we don't charge VAT").
  const regVat = [settings.reg_no ? `Reg. ${settings.reg_no}` : '', settings.vat_no && settings.vat_registered !== false ? `VAT ${settings.vat_no}` : ''].filter(Boolean).join('  ·  ')
  if (regVat) fromLines.push([regVat, regular, MUTED])
  const wrapCard = (ls: Ln[]) => ls.flatMap(([t, f, c]) => wrap(t, 9, f, cardW - pad * 2).map((w) => [w, f, c] as const))
  const leftCard = wrapCard(clientLines)
  const rightCard = wrapCard(fromLines)
  const cardH = 26 + Math.max(leftCard.length, rightCard.length, 1) * 12 + 6
  ensure(cardH + 10)
  for (const [i, [label, rows]] of ([['Prepared for', leftCard], ['From', rightCard]] as const).entries()) {
    const x = MARGIN + i * (cardW + gap)
    page.drawRectangle({ x, y: y - cardH, width: cardW, height: cardH, color: STONE })
    page.drawText(label.toUpperCase(), { x: x + pad, y: y - 17, size: 7, font: bold, color: ACCENT })
    rows.forEach(([t, f, c], n) => page.drawText(clean(t, f), { x: x + pad, y: y - 32 - n * 12, size: 9, font: f, color: c }))
  }
  y -= cardH + 4

  // ---------- Scope of work: the summary above the lines ----------
  if (quote.scope?.trim()) block('Scope of work', quote.scope.trim(), 9.5)

  // ---------- Line items: a stone band per section with its total ----------
  const cols = { qty: right - 205, unit: right - 195, rate: right - 85, amount: right }
  const descWidth = cols.qty - MARGIN - 40
  function tableHeader() {
    draw('DESCRIPTION', MARGIN, 7, { font: bold, color: MUTED })
    draw('QTY', cols.qty, 7, { font: bold, color: MUTED, align: 'right' })
    draw('UNIT', cols.unit, 7, { font: bold, color: MUTED })
    draw('RATE', cols.rate, 7, { font: bold, color: MUTED, align: 'right' })
    draw('AMOUNT', cols.amount, 7, { font: bold, color: MUTED, align: 'right' })
    y -= 6
    page.drawRectangle({ x: MARGIN, y, width, height: 1.4, color: INK })
    y -= 14
  }
  heading('The work')
  y += 2
  ensure(40)
  tableHeader()

  const groups: { section: string | null; items: ClientRow[] }[] = []
  for (const it of shown) {
    const s = it.section || null
    let g = groups.find((x) => x.section === s)
    if (!g) groups.push((g = { section: s, items: [] }))
    g.items.push(it)
  }
  const showSections = groups.length > 1 || Boolean(groups[0]?.section)
  for (const g of groups) {
    if (showSections) {
      ensure(48)
      const bandTop = y + 9
      page.drawRectangle({ x: MARGIN, y: bandTop - 20, width, height: 20, color: STONE })
      y = bandTop - 14
      draw((g.section ?? 'General').toUpperCase(), MARGIN + 8, 8.5, { font: bold })
      draw(zar(round2(g.items.reduce((s, it) => s + Number(it.quantity) * Number(it.unit_price), 0))), right - 8, 8.5, { font: bold, color: MUTED, align: 'right' })
      y -= 20
    }
    for (const it of g.items) {
      const lines = wrap(it.description || ' ', 9.5, it.lump ? bold : regular, descWidth)
      // The details sit under the description, smaller and grey; a folded line lists what it holds.
      const detail = it.details?.trim() ? wrap(it.details.trim(), 8, regular, descWidth) : []
      const height = lines.length * 12 + detail.length * 10.5
      if (y - height - 8 < FOOT + 14) {
        page = pdf.addPage([A4.w, A4.h])
        y = A4.h - MARGIN
        tableHeader()
      }
      const rowTop = y
      const f = it.lump ? bold : regular
      lines.forEach((l, i) => {
        page.drawText(clean(l, f), { x: MARGIN + (showSections ? 8 : 0), y: rowTop - i * 12, size: 9.5, font: f, color: INK })
      })
      if (!it.lump) {
        draw(String(Number(it.quantity)), cols.qty, 9, { align: 'right' })
        draw(it.unit, cols.unit, 9, { color: MUTED })
        draw(zar(Number(it.unit_price)), cols.rate, 9, { align: 'right', color: MUTED })
      }
      draw(zar(round2(Number(it.quantity) * Number(it.unit_price))), cols.amount, 9.5, { align: 'right' })
      detail.forEach((l, i) => {
        if (l) page.drawText(clean(l, regular), { x: MARGIN + (showSections ? 8 : 0), y: rowTop - lines.length * 12 - i * 10.5 + 1, size: 8, font: regular, color: MUTED })
      })
      y = rowTop - (lines.length - 1) * 12 - detail.length * 10.5 - 8
      page.drawRectangle({ x: MARGIN, y, width, height: 0.5, color: RULE })
      y -= 14
    }
  }

  // ---------- Totals: the figures, then the total on a charcoal band, then the deposit ----------
  const totals: [string, string][] = [
    ['Subtotal', zar(subtotal)],
    ...(managementFee > 0 ? ([[`Project management (${feePct}%)`, zar(managementFee)]] as [string, string][]) : []),
    ...(Number(quote.discount) > 0 ? ([['Discount', `-${zar(Number(quote.discount))}`]] as [string, string][]) : []),
    // No VAT charged (not registered): just the total below, no VAT line of R 0.00.
    ...(rate > 0 ? ([['Total excl. VAT', zar(totalExcl)], [`VAT (${Number(quote.vat_rate)}%)`, zar(vat)]] as [string, string][]) : []),
  ]
  const depositPct = Number(quote.deposit_pct || 0)
  ensure(totals.length * 15 + 60)
  y -= 4
  const boxW = 230
  const labelX = right - boxW
  for (const [k, v] of totals) {
    draw(k, labelX + 10, 9, { color: MUTED })
    draw(v, right - 10, 9, { align: 'right' })
    y -= 15
  }
  y -= 8
  page.drawRectangle({ x: labelX, y: y - 12, width: boxW, height: 28, color: INK })
  y -= 3
  draw('TOTAL', labelX + 10, 9, { font: bold, color: WHITE })
  draw(zar(totalIncl), right - 10, 13, { font: bold, color: WHITE, align: 'right' })
  y -= 25
  if (depositPct > 0) {
    draw(`Deposit on acceptance (${depositPct}%)`, labelX + 10, 8.5, { color: ACCENT, font: bold })
    draw(zar(round2((totalIncl * depositPct) / 100)), right - 10, 8.5, { color: ACCENT, font: bold, align: 'right' })
    y -= 14
  }

  // ---------- Visuals: the other photos, two to a row, cropped to the same size ----------
  const grid = images.length > 1 ? images.slice(1) : []
  // A single photo is the cover; its caption is said once here, so it is not lost.
  if (images.length === 1 && images[0].caption) {
    ensure(16)
    y -= 2
    draw(`Cover: ${images[0].caption}`, MARGIN, 7.5, { color: MUTED })
    y -= 6
  }
  if (grid.length > 0) {
    heading('Visuals')
    const cellW = (width - 12) / 2
    const cellH = cellW * 0.68
    for (let i = 0; i < grid.length; i += 2) {
      ensure(cellH + 26)
      for (let j = 0; j < 2 && i + j < grid.length; j++) {
        const { img, caption } = grid[i + j]
        const x = MARGIN + j * (cellW + 12)
        coverImage(img, x, y - cellH, cellW, cellH)
        if (caption) page.drawText(clean(wrap(caption, 8, regular, cellW)[0], regular), { x, y: y - cellH - 12, size: 8, font: regular, color: MUTED })
      }
      y -= cellH + 24
    }
  }

  // ---------- Estimated timeline, always with the clause that it is only an estimate ----------
  const plan = scheduleStageRows(((stagesRes.data ?? []) as StageRow[]).filter((s) => items.some((i) => (i.section || '') === s.name)))
  if (quote.show_plan !== false && plan.totalDays > 0) {
    const rowH = 17
    const nameW = 120
    const trackX = MARGIN + nameW
    const trackW = width - nameW
    const days = plan.totalDays
    ensure(60 + plan.stages.length * rowH + 50)
    heading('Estimated timeline')
    y += 15
    draw(`About ${days} working day${days === 1 ? '' : 's'}`, right, 8, { color: MUTED, align: 'right' })
    y -= 15
    for (const st of plan.stages) {
      draw(wrap(st.name || 'General', 8.5, regular, nameW - 8)[0], MARGIN, 8.5)
      const barY = y - 3
      page.drawRectangle({ x: trackX, y: barY, width: trackW, height: 9, color: STONE })
      if (st.duration_days > 0) {
        page.drawRectangle({ x: trackX + (st.startDay / days) * trackW, y: barY, width: Math.max(2, (st.duration_days / days) * trackW), height: 9, color: ACCENT })
      }
      y -= rowH
    }
    // Day numbers under the bars; every day for a short job, every 5th for a long one.
    const every = days <= 15 ? 1 : days <= 40 ? 5 : 10
    for (let d = 0; d < days; d += every) draw(`Day ${d + 1}`, trackX + (d / days) * trackW, 6.5, { color: MUTED })
    y -= 13
    const clauseText = (settings.plan_disclaimer ?? '').trim() || 'This timeline is an estimate and may change.'
    for (const l of wrap(clauseText, 7.5, regular, width)) {
      ensure(11)
      draw(l, MARGIN, 7.5, { color: MUTED })
      y -= 10
    }
  }

  if (quote.notes) block('Notes', quote.notes, 9)
  if (quote.terms) block('Terms & conditions', quote.terms, 8.5)

  // ---------- Banking details and acceptance, as two cards side by side ----------
  const bankLines = settings.bank_details ? wrap(settings.bank_details, 8.5, regular, cardW - pad * 2) : []
  const closeH = Math.max(92, 30 + bankLines.length * 11.5)
  ensure(closeH + 34)
  y -= 20
  {
    const x0 = MARGIN
    const x1 = MARGIN + cardW + gap
    if (bankLines.length) {
      page.drawRectangle({ x: x0, y: y - closeH, width: cardW, height: closeH, color: STONE })
      page.drawText('BANKING DETAILS', { x: x0 + pad, y: y - 17, size: 7, font: bold, color: ACCENT })
      bankLines.forEach((l, n) => page.drawText(clean(l, regular), { x: x0 + pad, y: y - 32 - n * 11.5, size: 8.5, font: regular, color: INK }))
    }
    const ax = bankLines.length ? x1 : x0
    const aw = bankLines.length ? cardW : width
    page.drawRectangle({ x: ax, y: y - closeH, width: aw, height: closeH, borderColor: RULE, borderWidth: 1 })
    page.drawText('ACCEPTED BY THE CLIENT', { x: ax + pad, y: y - 17, size: 7, font: bold, color: ACCENT })
    const lineY1 = y - closeH + 44
    const lineY2 = y - closeH + 16
    page.drawRectangle({ x: ax + pad, y: lineY1, width: aw - pad * 2, height: 0.6, color: MUTED })
    page.drawText('Name and signature', { x: ax + pad, y: lineY1 - 9, size: 7, font: regular, color: MUTED })
    page.drawRectangle({ x: ax + pad, y: lineY2, width: (aw - pad * 2) / 2, height: 0.6, color: MUTED })
    page.drawText('Date', { x: ax + pad, y: lineY2 - 9, size: 7, font: regular, color: MUTED })
  }
  y -= closeH

  // ---------- Footer on every page: who, which quote, page x of y ----------
  const pages = pdf.getPages()
  const footLeft = clean([settings.name, settings.phone, settings.email].filter(Boolean).join('   ·   '), regular)
  pages.forEach((p, i) => {
    p.drawRectangle({ x: MARGIN, y: FOOT - 8, width, height: 0.6, color: RULE })
    p.drawText(footLeft, { x: MARGIN, y: FOOT - 20, size: 7, font: regular, color: MUTED })
    const label = clean(`Quote ${quote.number ?? ''}   ·   Page ${i + 1} of ${pages.length}`, regular)
    p.drawText(label, { x: right - regular.widthOfTextAtSize(label, 7), y: FOOT - 20, size: 7, font: regular, color: MUTED })
  })

  const safe = (quote.number || quote.title || 'quote').replace(/[^A-Za-z0-9._-]+/g, '_')
  return { bytes: await pdf.save(), filename: `Quote-${safe}.pdf`, totals: { subtotal, totalExcl, vat, totalIncl } }
}
