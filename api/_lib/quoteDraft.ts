import type Anthropic from '@anthropic-ai/sdk'
import sharp from 'sharp'

/**
 * DRAFT A QUOTE WITH CLAUDE (Remus · Handover 9, Stephan 15 Dec 2026: "connect Claude to that so that Claude can do
 * the [quotes] according to the pictures, or it could just do a normal quotation ... ask Claude to make [it] or just
 * generate [it]").
 *
 * Claude looks at the quote's photos and the brief and proposes sections and lines: what, how many, the unit, and
 * what it should cost Urban Haus (before markup). Nothing is saved here: the lines come back to the quote editor,
 * which adds them with the company's markup, for a person to check and change before the quote is approved.
 *
 * Labour is priced as a fixed price per piece of work (unit "sum" or per m²), never as guessed hours or days
 * (Stephan's standing rule: fixed prices; hourly work is billed on actuals).
 *
 * Cost: Sonnet, photos shrunk to 1200 px. A draft with four photos is about 8 000 tokens in and 2 000 out,
 * about US$0.04 (well under R1). Each draft is written to ai_usage.
 */
export const DRAFT_MODEL = 'claude-sonnet-5-5'
export const DRAFT_MAX_TOKENS = 6000
/** The photos Claude looks at, at most. */
export const DRAFT_MAX_PHOTOS = 6
const EDGE = 1200

export const DRAFT_UNITS = ['m²', 'm³', 'm', 'each', 'sum'] as const
export const DRAFT_KINDS = ['material', 'labour', 'subcontractor'] as const

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] })

export const DRAFT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['scope', 'sections', 'questions'],
  properties: {
    scope: { ...nullable('string'), description: 'A short scope of work for the client, 1-3 plain sentences; null if the brief already says it well' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'lines'],
        properties: {
          name: { type: 'string', description: 'A room or stage, e.g. Bathroom, Kitchen, Painting, Site' },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['description', 'kind', 'unit', 'quantity', 'unit_cost', 'details'],
              properties: {
                description: { type: 'string' },
                kind: { type: 'string', enum: [...DRAFT_KINDS] },
                unit: { type: 'string', enum: [...DRAFT_UNITS] },
                quantity: { type: 'number' },
                unit_cost: { type: 'number', description: 'Rand excl. VAT, what one unit costs the builder before markup' },
                details: { ...nullable('string'), description: 'What the line includes, for the client; null if obvious' },
              },
            },
          },
        },
      },
    },
    questions: { type: 'array', items: { type: 'string' }, description: 'Things the builder must check or measure before sending, short' },
  },
} as const

export const DRAFT_SYSTEM = `You are an experienced South African quantity surveyor helping Urban Haus Construction (renovations and building, Pretoria and Hartbeespoort) draft a quotation. Look at the site photos and the brief, and propose the work as sections (rooms or stages) and lines.

Rules:
- Prices are in rand, excluding VAT, at current Gauteng trade prices: unit_cost is what one unit costs the builder BEFORE markup (the app adds markup).
- Materials: one line per real item a supplier sells (e.g. toilet suite, shower mixer, tile adhesive, 15 mm copper pipe), with a sensible quantity and unit.
- Labour: a fixed price per piece of work (e.g. "Install toilet suite", unit sum; or "Tiling", per m²). Never price labour by hours or days.
- Subcontractor: specialist trades the builder hires (electrician, plumber's certificate of compliance, glazier) as a fixed price.
- Only what the brief and photos call for; no padding. Measure from the photos only roughly, and list what must be measured on site in questions.
- Keep descriptions short and in plain English. Details only when a client needs them.
- If the photos show nothing useful (e.g. a mood-board picture), quote from the brief and say so in questions.`

export interface DraftLine { description: string; kind: (typeof DRAFT_KINDS)[number]; unit: (typeof DRAFT_UNITS)[number]; quantity: number; unit_cost: number; details: string | null }
export interface QuoteDraft { scope: string | null; sections: { name: string; lines: DraftLine[] }[]; questions: string[] }

/** A photo made small for Claude: upright, at most 1200 px, JPEG. Null when it cannot be read. */
export async function photoForDraft(bytes: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { failOn: 'none' }).rotate().resize({ width: EDGE, height: EDGE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()
  } catch {
    return null
  }
}

const num = (v: unknown, min = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.round(v * 100) / 100) : 0)

/** Only well-formed lines, numbers rounded, nothing negative. */
export function cleanDraft(raw: Partial<QuoteDraft>): QuoteDraft {
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .map((s) => ({
      name: String(s?.name ?? '').trim().slice(0, 80) || 'General',
      lines: (Array.isArray(s?.lines) ? s.lines : [])
        .filter((l) => l && String(l.description ?? '').trim())
        .map((l) => ({
          description: String(l.description).trim().slice(0, 200),
          kind: (DRAFT_KINDS as readonly string[]).includes(l.kind) ? l.kind : 'material',
          unit: (DRAFT_UNITS as readonly string[]).includes(l.unit) ? l.unit : 'each',
          quantity: num(l.quantity) || 1,
          unit_cost: num(l.unit_cost),
          details: l.details && String(l.details).trim() ? String(l.details).trim().slice(0, 500) : null,
        })),
    }))
    .filter((s) => s.lines.length)
  return {
    scope: raw.scope && String(raw.scope).trim() ? String(raw.scope).trim() : null,
    sections,
    questions: (Array.isArray(raw.questions) ? raw.questions : []).map((q) => String(q).trim()).filter(Boolean).slice(0, 12),
  }
}

export type DraftResult =
  | { ok: true; draft: QuoteDraft; usage: { inputTokens: number; outputTokens: number } }
  | { ok: false; reason: 'refusal' | 'max_tokens' | 'empty'; usage: { inputTokens: number; outputTokens: number } }

/*
 * CHANGING A QUOTE (Stephan, 15 Dec: "edit it ... put a dictate button in ... add one thing"): with `current`, Claude
 * gets the quote as it stands and the instruction, and returns the WHOLE quote after the change, everything the
 * instruction does not touch kept exactly as it was.
 */
export const REVISE_NOTE = `This quote already exists (JSON below). Apply the builder's instruction and return the COMPLETE quote after the change, in the same form. Keep every section and line the instruction does not mention exactly as it is: same description, kind, unit, quantity, unit_cost and details. Only add, remove or change what the instruction asks for. If the instruction is unclear, change nothing and ask in questions.`

export async function draftQuote(client: Anthropic, input: { brief: string; title: string; site: string | null; photos: { data: Buffer; caption: string | null }[]; current?: QuoteDraft | null }): Promise<DraftResult> {
  const content: Anthropic.ContentBlockParam[] = []
  input.photos.forEach((p, i) => {
    content.push({ type: 'text', text: `Photo ${i + 1}${p.caption ? `: ${p.caption}` : ''}` })
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.data.toString('base64') } })
  })
  const head = [`Job: ${input.title || '(untitled)'}`, input.site ? `Site: ${input.site}` : '']
  content.push({
    type: 'text',
    text: input.current?.sections.length
      ? [...head, REVISE_NOTE, `Current quote: ${JSON.stringify({ sections: input.current.sections })}`, `Instruction: ${input.brief}`].filter(Boolean).join('\n')
      : [...head, `Brief: ${input.brief || '(none; work from the photos)'}`].filter(Boolean).join('\n'),
  })
  const response = await client.messages.create({
    model: DRAFT_MODEL,
    max_tokens: DRAFT_MAX_TOKENS,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: DRAFT_SCHEMA } },
    system: DRAFT_SYSTEM,
    messages: [{ role: 'user', content }],
  })
  const u = response.usage
  const usage = { inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), outputTokens: u.output_tokens }
  if (response.stop_reason === 'refusal') return { ok: false, reason: 'refusal', usage }
  if (response.stop_reason === 'max_tokens') return { ok: false, reason: 'max_tokens', usage }
  const text = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text
  if (!text) return { ok: false, reason: 'empty', usage }
  return { ok: true, draft: cleanDraft(JSON.parse(text) as Partial<QuoteDraft>), usage }
}
