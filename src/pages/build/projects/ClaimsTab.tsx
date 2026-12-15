import { useMemo, useState } from 'react'
import { FileText, Plus, Trash2 } from 'lucide-react'
import {
  invoices as invoicesApi,
  listClaimLines,
  listQuoteItems,
  progressClaims,
  saveClaimLines,
  type ClaimLineDraft,
} from '../../../lib/api'
import { formatDate, formatZAR, round2, todayYmd } from '../../../lib/format'
import { quoteTotals } from '../../../lib/quoteMath'
import { claimFigures, claimKey } from '../../../lib/qsCosting'
import { useLoad } from '../../../hooks/useLoad'
import { useAuth } from '../../../store/AuthContext'
import { Button, Card, EmptyState, ErrorBanner, Field, Spinner } from '../../../components/ui'
import { NumInput } from '../../../components/ui/NumInput'
import type { Invoice, Project, ProgressClaim, ProgressClaimLine, Quote, Variation } from '../../../types'

/*
 * PROGRESS CLAIMS (Remus · Handover 9, migration 0052; learnt from the QS workbook's "% complete" column and its
 * payment certificates). Each claim records how far every quoted line, and every approved variation, is done to
 * date. What the claim asks for is the value done to date less what the claim before had done, less retention,
 * plus VAT; "Make invoice" turns it into a draft invoice on the job.
 *
 * Lines are copied into the claim when it is made, so a quote changed later does not rewrite old claims. Lines in
 * different claims are matched by section and wording (lib/qsCosting.ts claimKey): saving a quote gives its lines
 * new ids, so the id alone would lose the trail.
 */

type Draft = ClaimLineDraft & { key: string }

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e))

async function load(projectId: string, quoteId: string | null) {
  const [claims, items] = await Promise.all([
    progressClaims.list({ project_id: projectId }),
    quoteId ? listQuoteItems(quoteId) : Promise.resolve([]),
  ])
  const lines = await listClaimLines(claims.map((c) => c.id))
  return { claims, items, lines }
}

export function ClaimsTab({ project, quote, variations, invoices, reload }: {
  project: Project
  quote: Quote | null
  variations: Variation[]
  invoices: Invoice[]
  reload: () => void
}) {
  const { currentUser } = useAuth()
  const { data, error, loading, reload: reloadClaims } = useLoad(() => load(project.id, quote?.id ?? null), [project.id, quote?.id], 'claims')
  /** The claim open for editing: an existing one's id, 'new', or none. */
  const [open, setOpen] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft[]>([])
  const [head, setHead] = useState<Pick<ProgressClaim, 'claim_date' | 'retention_pct' | 'vat_rate' | 'notes'>>({ claim_date: todayYmd(), retention_pct: 0, vat_rate: 15, notes: null })
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const claims = useMemo(() => data?.claims ?? [], [data])
  const linesByClaim = useMemo(() => {
    const m = new Map<string, ProgressClaimLine[]>()
    for (const l of data?.lines ?? []) m.set(l.claim_id, [...(m.get(l.claim_id) ?? []), l])
    return m
  }, [data])
  /** A claim's % per line key. */
  const pctOf = (claimId: string | undefined) => new Map((claimId ? linesByClaim.get(claimId) ?? [] : []).map((l) => [claimKey(l), Number(l.pct_complete)]))
  const before = (number: number) => [...claims].filter((c) => c.number < number).sort((a, b) => b.number - a.number)[0]

  /** What a claim asks for, from its saved lines and the one before it. */
  const figuresFor = (c: ProgressClaim) =>
    claimFigures((linesByClaim.get(c.id) ?? []).map((l) => ({ key: claimKey(l), contract_amount: l.contract_amount, pct_complete: l.pct_complete })), pctOf(before(c.number)?.id), c.retention_pct, c.vat_rate)

  if (loading && !data) return <Spinner />

  /** The lines a new claim starts from: the quote's lines, its fee and discount, and approved variations. */
  function freshLines(): Draft[] {
    const items = data?.items ?? []
    const out: Draft[] = items
      .filter((i) => i.description.trim() && Number(i.quantity) * Number(i.unit_price) !== 0)
      .map((i) => ({ source: 'quote', quote_item_id: i.id, variation_id: null, section: i.section, description: i.description, contract_amount: round2(Number(i.quantity) * Number(i.unit_price)), pct_complete: 0, key: '' }))
    if (quote) {
      const t = quoteTotals(items, quote.discount, quote.vat_rate, quote.management_fee_pct)
      if (t.managementFee) out.push({ source: 'quote', quote_item_id: null, variation_id: null, section: 'Quote totals', description: `Management fee (${Number(quote.management_fee_pct)}%)`, contract_amount: t.managementFee, pct_complete: 0, key: '' })
      if (t.discount) out.push({ source: 'quote', quote_item_id: null, variation_id: null, section: 'Quote totals', description: 'Discount', contract_amount: -t.discount, pct_complete: 0, key: '' })
    }
    for (const v of variations.filter((x) => x.approved)) {
      out.push({ source: 'variation', quote_item_id: null, variation_id: v.id, section: 'Variations', description: v.description, contract_amount: Number(v.amount_excl), pct_complete: 0, key: '' })
    }
    return out.map((l) => ({ ...l, key: claimKey(l) }))
  }

  function startNew() {
    const last = [...claims].sort((a, b) => b.number - a.number)[0]
    const prev = pctOf(last?.id)
    // Each line starts where the last claim left it.
    setDraft(freshLines().map((l) => ({ ...l, pct_complete: prev.get(l.key) ?? 0 })))
    setHead({ claim_date: todayYmd(), retention_pct: last?.retention_pct ?? 0, vat_rate: last?.vat_rate ?? Number(quote?.vat_rate ?? 15), notes: null })
    setErr(null)
    setOpen('new')
  }

  function edit(c: ProgressClaim) {
    setDraft((linesByClaim.get(c.id) ?? []).map((l) => ({ ...l, key: claimKey(l) })))
    setHead({ claim_date: c.claim_date, retention_pct: c.retention_pct, vat_rate: c.vat_rate, notes: c.notes })
    setErr(null)
    setOpen(c.id)
  }

  const editing = open && open !== 'new' ? claims.find((c) => c.id === open) ?? null : null
  const number = editing?.number ?? Math.max(0, ...claims.map((c) => c.number)) + 1
  const prevPct = pctOf(before(number)?.id)
  const live = claimFigures(draft, prevPct, head.retention_pct, head.vat_rate)

  async function save(): Promise<string | null> {
    if (!head.claim_date) { setErr('Enter the claim date.'); return null }
    setErr(null)
    setBusy('save')
    try {
      const row = { claim_date: head.claim_date, retention_pct: Number(head.retention_pct) || 0, vat_rate: Number(head.vat_rate) || 0, notes: head.notes?.trim() || null }
      const claim = editing
        ? await progressClaims.update(editing.id, row)
        : await progressClaims.create({ ...row, project_id: project.id, number, created_by: currentUser?.id ?? null })
      await saveClaimLines(claim.id, draft)
      setOpen(null)
      reloadClaims()
      return claim.id
    } catch (e) {
      setErr(errMsg(e))
      return null
    } finally {
      setBusy(null)
    }
  }

  /** A draft invoice for what the claim asks for (net of retention), linked to the claim. */
  async function makeInvoice(c: ProgressClaim) {
    const f = figuresFor(c)
    if (!(f.net > 0)) return setErr(`Claim ${c.number} asks for nothing more than the claim before it, so there is nothing to invoice.`)
    setErr(null)
    setBusy(`inv-${c.id}`)
    try {
      const inv = await invoicesApi.create({
        project_id: project.id, company_id: project.company_id, contact_id: project.contact_id,
        issue_date: todayYmd(), due_date: null, status: 'draft',
        description: `Progress claim ${c.number} (${f.pctOverall ?? 0}% complete)${f.retention ? `, less ${Number(c.retention_pct)}% retention` : ''}: ${project.name}`,
        amount_excl: f.net, vat: f.vat,
      })
      await progressClaims.update(c.id, { invoice_id: inv.id })
      reloadClaims()
      reload()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  async function remove(c: ProgressClaim) {
    const later = claims.some((x) => x.number > c.number)
    if (!window.confirm(`Delete claim ${c.number}?${later ? ' Later claims will then count from the claim before it.' : ''}${c.invoice_id ? ' Its invoice stays.' : ''}`)) return
    setBusy(`del-${c.id}`)
    try {
      await progressClaims.remove(c.id)
      reloadClaims()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  const setPct = (key: string, pct: number) => setDraft((d) => d.map((l) => (l.key === key ? { ...l, pct_complete: Math.min(100, Math.max(0, pct)) } : l)))
  const sections = [...new Set(draft.map((l) => l.section ?? 'General'))]

  return (
    <div className="space-y-4">
      <ErrorBanner error={err ?? error} />
      <Card
        title="Progress claims"
        subtitle="How far each line of the quote is done, claim by claim. Each claim asks for the work done since the last one."
        padded={false}
        actions={!open && <Button size="sm" variant="primary" onClick={startNew} disabled={!quote && !variations.some((v) => v.approved)}><Plus size={13} /> New claim</Button>}
      >
        {!claims.length && !open && (
          <EmptyState title="No claims yet">
            {quote ? 'Start the first claim and fill in how far each line is.' : 'This job has no quote yet. Claims are made from the quote’s lines.'}
          </EmptyState>
        )}
        {claims.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-4 py-2">Claim</th><th className="px-2 py-2">Date</th><th className="px-2 py-2 text-right">Done to date</th><th className="px-2 py-2 text-right">This claim</th><th className="px-2 py-2 text-right">Incl. VAT</th><th className="px-2 py-2">Invoice</th><th /></tr>
              </thead>
              <tbody>
                {[...claims].sort((a, b) => a.number - b.number).map((c) => {
                  const f = figuresFor(c)
                  const inv = c.invoice_id ? invoices.find((i) => i.id === c.invoice_id) : null
                  return (
                    <tr key={c.id} className="tabular border-t border-slate-100">
                      <td className="px-4 py-2 font-medium text-slate-800">
                        <button className="hover:underline" onClick={() => edit(c)}>Claim {c.number}</button>
                        <span className="block text-xs font-normal text-slate-400">{f.pctOverall ?? 0}% complete</span>
                      </td>
                      <td className="px-2 py-2 text-slate-600">{formatDate(c.claim_date, 'd MMM yyyy')}</td>
                      <td className="px-2 py-2 text-right">{formatZAR(f.doneToDate)}</td>
                      <td className="px-2 py-2 text-right">{formatZAR(f.net)}{f.retention > 0 && <span className="block text-xs text-slate-400">after {formatZAR(f.retention)} retention</span>}</td>
                      <td className="px-2 py-2 text-right font-medium">{formatZAR(f.total)}</td>
                      <td className="px-2 py-2">
                        {inv ? <span className="text-xs text-emerald-700">{inv.number ?? 'Invoice'} · {inv.status}</span> : (
                          <Button size="sm" onClick={() => void makeInvoice(c)} loading={busy === `inv-${c.id}`}><FileText size={13} /> Make invoice</Button>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => void remove(c)} aria-label={`Delete claim ${c.number}`}><Trash2 size={14} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open && (
        <Card
          title={editing ? `Claim ${editing.number}` : `New claim ${number}`}
          subtitle="Fill in how far each line is done to date (not just since the last claim)."
          padded={false}
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={() => setOpen(null)}>Cancel</Button>
              <Button size="sm" variant="primary" onClick={() => void save()} loading={busy === 'save'}>Save claim</Button>
            </>
          }
        >
          <div className="grid gap-3 p-4 sm:grid-cols-4">
            <Field label="Claim date"><input type="date" className="input" value={head.claim_date} onChange={(e) => setHead({ ...head, claim_date: e.target.value })} /></Field>
            <Field label="Retention"><NumInput suffix="%" className="text-right" value={head.retention_pct} onValue={(n) => setHead({ ...head, retention_pct: Math.min(100, Math.max(0, n)) })} aria-label="Retention %" /></Field>
            <Field label="VAT"><NumInput suffix="%" className="text-right" value={head.vat_rate} onValue={(n) => setHead({ ...head, vat_rate: Math.min(100, Math.max(0, n)) })} aria-label="VAT %" /></Field>
            <Field label="Notes"><input className="input" value={head.notes ?? ''} onChange={(e) => setHead({ ...head, notes: e.target.value })} /></Field>
          </div>
          <div className="hidden grid-cols-[1fr_110px_70px_96px_110px] gap-2 border-t border-slate-100 px-4 pt-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400 sm:grid">
            <span>Line</span><span className="text-right">Value</span><span className="text-right">Last claim</span><span className="text-right">Done to date</span><span className="text-right">This claim</span>
          </div>
          {sections.map((s) => {
            const rows = draft.filter((l) => (l.section ?? 'General') === s)
            return (
              <section key={s} className="border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700">
                  <span className="flex-1">{s}</span>
                  <span className="text-xs font-normal text-slate-500">Set all to</span>
                  {[0, 25, 50, 75, 100].map((p) => (
                    <button key={p} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-normal text-slate-600 hover:border-brand-300" onClick={() => setDraft((d) => d.map((l) => ((l.section ?? 'General') === s ? { ...l, pct_complete: p } : l)))}>{p}%</button>
                  ))}
                </div>
                {rows.map((l) => {
                  const prev = prevPct.get(l.key) ?? 0
                  const thisOne = round2((Number(l.contract_amount) * (Number(l.pct_complete) - prev)) / 100)
                  return (
                    <div key={l.key} className="tabular grid grid-cols-2 items-center gap-2 border-t border-slate-100 px-4 py-2 text-sm sm:grid-cols-[1fr_110px_70px_96px_110px]">
                      <span className="col-span-2 text-slate-800 sm:col-span-1">{l.description}</span>
                      <span className="text-right text-slate-500" title="Value of the line">{formatZAR(l.contract_amount)}</span>
                      <span className="text-right text-xs text-slate-400" title="Done at the last claim">{prev ? `${prev}%` : '–'}</span>
                      <NumInput suffix="%" className="py-1 text-right" value={l.pct_complete} onValue={(n) => setPct(l.key, n)} aria-label={`% done: ${l.description}`} />
                      <span className={`text-right ${thisOne < 0 ? 'text-red-600' : 'text-slate-700'}`} title="This claim">{formatZAR(thisOne)}</span>
                    </div>
                  )
                })}
              </section>
            )
          })}
          <dl className="tabular space-y-1 border-t border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Contract value</dt><dd>{formatZAR(live.contract)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Done to date ({live.pctOverall ?? 0}%)</dt><dd>{formatZAR(live.doneToDate)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Less earlier claims</dt><dd>-{formatZAR(live.previous)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">This claim</dt><dd>{formatZAR(live.thisClaim)}</dd></div>
            {live.retention > 0 && <div className="flex justify-between"><dt className="text-slate-500">Less retention ({Number(head.retention_pct)}%)</dt><dd>-{formatZAR(live.retention)}</dd></div>}
            <div className="flex justify-between"><dt className="text-slate-500">VAT</dt><dd>{formatZAR(live.vat)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold"><dt>To claim</dt><dd>{formatZAR(live.total)}</dd></div>
          </dl>
        </Card>
      )}
    </div>
  )
}
