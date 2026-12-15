import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button, Modal } from '../../../components/ui'
import { DictateButton } from '../../../components/ui/Dictate'
import { draftQuoteWithClaude, type QuoteDraft } from '../../../lib/api'

/*
 * ASK CLAUDE TO DRAFT THE QUOTE (Remus · Handover 9). Stephan: "ask Claude to make [it] or just generate [it]".
 * Claude reads the quote's photos (the Photos & files card) and what you type here, and proposes sections and
 * lines with costs. They are ADDED to the quote, unsaved, with the company's markup; nothing goes to the client
 * until someone checks the prices and approves the quote as usual.
 */
export function QuoteDraftModal({ open, onClose, quoteId, photoCount, defaultBrief, onDraft, beforeDraft, current }: {
  open: boolean
  onClose: () => void
  quoteId: string
  photoCount: number
  defaultBrief: string
  onDraft: (draft: QuoteDraft) => void
  /** Saves the quote first, so the server reads what is on the screen. False stops the draft. */
  beforeDraft: () => Promise<boolean>
  /** The quote's lines as they stand. With lines, the dialog CHANGES the quote ("add one thing") instead of drafting. */
  current: QuoteDraft | null
}) {
  const revise = Boolean(current?.sections.length)
  const [brief, setBrief] = useState(revise ? '' : defaultBrief)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function go() {
    setMessage(null)
    setBusy(true)
    try {
      if (!(await beforeDraft())) return
      const r = await draftQuoteWithClaude(quoteId, brief, revise ? current : null)
      if (!r.configured) {
        setMessage(r.message)
        return
      }
      onDraft(r.draft)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={revise ? 'Change this quote with Claude' : 'Draft this quote with Claude'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={() => void go()} loading={busy}><Sparkles size={14} /> {busy ? 'Claude is working…' : revise ? 'Make the change' : 'Draft the lines'}</Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="grid gap-1">
          <span className="font-medium text-slate-700">{revise ? 'What should change?' : 'What is the job?'}</span>
          <textarea className="input min-h-28" value={brief} onChange={(e) => setBrief(e.target.value)}
            placeholder={revise
              ? 'e.g. Add a heated towel rail to the bathroom. Take out the painting. Make the tiles 22 m².'
              : 'e.g. Redo the main bathroom: new toilet, shower with glass door, tiles to the ceiling. Paint the passage.'} />
        </label>
        {/* Say it instead of typing it (Stephan, 15 Dec: "put a dictate button in"). */}
        <DictateButton value={brief} onChange={setBrief} />
        <p className="text-slate-500">
          {photoCount > 0
            ? `Claude will also look at the ${photoCount === 1 ? 'photo' : `${Math.min(photoCount, 6)} photos`} on this quote${photoCount > 6 ? ' (the first 6)' : ''}.`
            : 'Tip: add site photos under Renders, photos & documents first, and Claude will quote from them too.'}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
          <li>{revise ? 'Claude changes only what you ask; you see the result before saving. Nothing is sent to the client.' : 'The lines are added to this quote with your markup. Nothing is sent to the client.'}</li>
          <li>Claude&rsquo;s prices are estimates. Check every price and quantity before you approve the quote.</li>
          <li>Labour comes as a fixed price per job, never by the hour. Each draft costs well under R1.</li>
        </ul>
        {message && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">{message}</p>}
      </div>
    </Modal>
  )
}
