import type { VercelRequest, VercelResponse } from '@vercel/node'
import Anthropic from '@anthropic-ai/sdk'
import { requireCaller, supabaseEnv } from '../_lib/auth.js'
import { recordUsage } from '../_lib/aiUsage.js'
import { quoteFileLoader } from '../_lib/quoteFiles.js'
import { cleanDraft, DRAFT_MAX_PHOTOS, DRAFT_MODEL, draftQuote, photoForDraft, type QuoteDraft } from '../_lib/quoteDraft.js'

/**
 * POST { quoteId, brief, current? } -> { configured: true, draft } | { configured: false, message }
 * With `current` (the quote's lines as they stand), `brief` is an instruction and the answer is the whole quote
 * after the change.
 *
 * Claude drafts a quote's lines from its photos and a brief (api/_lib/quoteDraft.ts, Remus · Handover 9). The
 * caller's own Supabase session reads the quote and its photos, so RLS applies. Nothing is written but the cost row.
 * Without ANTHROPIC_API_KEY, or when Claude cannot help, the answer says so and the quote is built by hand.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  if (!supabaseEnv()) {
    res.status(500).json({ error: 'Server is missing Supabase configuration.' })
    return
  }
  const caller = await requireCaller(req)
  if (!caller) {
    res.status(401).json({ error: 'Invalid or expired session.' })
    return
  }
  const { quoteId, brief, current } = (req.body ?? {}) as { quoteId?: unknown; brief?: unknown; current?: unknown }
  const currentDraft: QuoteDraft | null = current && typeof current === 'object' ? cleanDraft(current as Partial<QuoteDraft>) : null
  if (currentDraft && currentDraft.sections.length && !(typeof brief === 'string' && brief.trim())) {
    res.status(200).json({ configured: false, message: 'Say what should change.' })
    return
  }
  if (typeof quoteId !== 'string' || !/^[0-9a-f-]{36}$/i.test(quoteId)) {
    res.status(400).json({ error: 'A quote is required.' })
    return
  }
  const briefText = typeof brief === 'string' ? brief.trim().slice(0, 4000) : ''
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(200).json({ configured: false, message: 'Claude is not set up on this server, so build the quote by hand.' })
    return
  }

  const { db, user } = caller
  const [quoteRes, attRes] = await Promise.all([
    db.from('quotes').select('id, number, title, site_address, scope').eq('id', quoteId).maybeSingle(),
    db.from('quote_attachments').select('file_path, mime_type, caption').eq('quote_id', quoteId).order('sort_order'),
  ])
  const quote = quoteRes.data as { number: string | null; title: string; site_address: string | null; scope: string | null } | null
  if (!quote) {
    res.status(404).json({ error: 'Quote not found.' })
    return
  }
  const pics = ((attRes.data ?? []) as { file_path: string; mime_type: string | null; caption: string | null }[])
    .filter((a) => (a.mime_type ?? '').startsWith('image/'))
    .slice(0, DRAFT_MAX_PHOTOS)
  if (!briefText && !quote.scope?.trim() && !pics.length) {
    res.status(200).json({ configured: false, message: 'Tell Claude what the job is, or add photos to the quote first.' })
    return
  }
  const load = quoteFileLoader(db)
  const photos = (await Promise.all(pics.map(async (a) => {
    const buf = await load(a.file_path)
    const small = buf ? await photoForDraft(buf) : null
    return small ? { data: small, caption: a.caption } : null
  }))).filter((p): p is { data: Buffer; caption: string | null } => p !== null)

  try {
    const result = await draftQuote(new Anthropic(), { brief: briefText || quote.scope?.trim() || '', title: quote.title, site: quote.site_address, photos, current: currentDraft })
    // ai_usage's feature list (0019) has no "quote draft" yet; filed under find_prices with a note, so the
    // dashboard's Claude credit still counts it. Add the feature when the next migration is approved.
    await recordUsage(db, user.id, { feature: 'find_prices', model: DRAFT_MODEL, inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens, note: `quote draft ${quote.number ?? quoteId}` })
    if (!result.ok) {
      res.status(200).json({ configured: false, message: result.reason === 'max_tokens' ? 'The job is too big to draft in one go. Draft it a room at a time.' : 'Claude could not draft this quote. Build it by hand.' })
      return
    }
    if (!result.draft.sections.length) {
      res.status(200).json({ configured: false, message: 'Claude found nothing to quote from the brief and photos. Say more about the job.' })
      return
    }
    res.status(200).json({ configured: true, draft: result.draft, photosUsed: photos.length })
  } catch (error) {
    let message = 'Drafting failed. Try again, or build the quote by hand.'
    if (error instanceof Anthropic.AuthenticationError) message = 'The AI key is invalid. Build the quote by hand.'
    else if (error instanceof Anthropic.RateLimitError) message = 'Claude is busy right now. Try again in a minute.'
    else console.error('Quote draft failed', error)
    res.status(200).json({ configured: false, message })
  }
}
