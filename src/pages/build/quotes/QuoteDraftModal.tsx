import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button, Modal } from '../../../components/ui'
import { draftQuoteWithClaude, type QuoteDraft } from '../../../lib/api'

/*
 * ASK CLAUDE TO DRAFT THE QUOTE (Remus · Handover 9). Stephan: "ask Claude to make [it] or just generate [it]".
 * Claude reads the quote's photos (the Photos & files card) and what you type here, and proposes sections and
 * lines with costs. They are ADDED to the quote, unsaved, with the company's markup; nothing goes to the client
 * until someone checks the prices and approves the quote as usual.
 */
export function QuoteDraftModal({ open, onClose, quoteId, photoCount, defaultBrief, onDraft, beforeDraft }: {
  open: boolean
  onClose: () => void
  quoteId: string
  photoCount: number
  defaultBrief: string
  onDraft: (draft: QuoteDraft) => void
  /** Saves the quote first, so the server reads what is on the screen. False stops the draft. */
  beforeDraft: () => Promise<boolean>
}) {
  const [brief, setBrief] = useState(defaultBrief)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function go() {
    setMessage(null)
    setBusy(true)
    try {
      if (!(await beforeDraft())) return
      const r = await draftQuoteWithClaude(quoteId, brief)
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
    <Modal open={open} onClose={onClose} title="Draft this quote with Claude"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={() => void go()} loading={busy}><Sparkles size={14} /> {busy ? 'Claude is drafting…' : 'Draft the lines'}</Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="grid gap-1">
          <span className="font-medium text-slate-700">What is the job?</span>
          <textarea className="input min-h-28" value={brief} onChange={(e) => setBrief(e.target.value)}
            placeholder="e.g. Redo the main bathroom: new toilet, shower with glass door, tiles to the ceiling. Paint the passage." />
        </label>
        <p className="text-slate-500">
          {photoCount > 0
            ? `Claude will also look at the ${photoCount === 1 ? 'photo' : `${Math.min(photoCount, 6)} photos`} on this quote${photoCount > 6 ? ' (the first 6)' : ''}.`
            : 'Tip: add site photos under Renders, photos &amp; documents first, and Claude will quote from them too.'}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
          <li>The lines are added to this quote with your markup. Nothing is sent to the client.</li>
          <li>Claude&rsquo;s prices are estimates. Check every price and quantity before you approve the quote.</li>
          <li>Labour comes as a fixed price per job, never by the hour. Each draft costs well under R1.</li>
        </ul>
        {message && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">{message}</p>}
      </div>
    </Modal>
  )
}
