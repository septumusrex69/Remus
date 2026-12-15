import { useState } from 'react'
import type { Project } from '../../../types'

/** The list's last choice: shows the jobs that are not running. Never a real project id. */
const SHOW_OTHERS = '__show_other_jobs__'

/*
 * Pick a job. Only RUNNING jobs (status active) are listed (Stephan, 15 Dec 2026: "only the current projects that
 * are running ... unless you ... say like a closed project ... then you can open that and choose one"). The last
 * choice, "Show other jobs", adds the planned, on-hold and finished ones underneath. A job already chosen stays in
 * the list whatever its status. Cancelled jobs are never offered.
 */
export function ProjectSelect({
  projects,
  value,
  onChange,
  allowOverhead = true,
  className,
  highlight,
}: {
  projects: Project[]
  value: string | null
  onChange: (id: string | null) => void
  allowOverhead?: boolean
  className?: string
  highlight?: boolean
}) {
  const [showOthers, setShowOthers] = useState(false)
  const running = projects.filter((p) => p.status === 'active')
  const others = projects.filter((p) => p.status !== 'active' && p.status !== 'cancelled')
  const chosen = value ? projects.find((p) => p.id === value) : undefined
  const label = (p: Project) => `${p.code ? `${p.code} · ` : ''}${p.name}${p.status !== 'active' ? ` (${p.status.replace('_', ' ')})` : ''}`
  return (
    <select
      className={`input ${highlight ? 'border-brand-400 bg-brand-50 ring-2 ring-brand-300/40' : ''} ${className ?? ''}`}
      value={value ?? ''}
      onChange={(e) => {
        if (e.target.value === SHOW_OTHERS) {
          setShowOthers(true)
          return
        }
        onChange(e.target.value || null)
      }}
    >
      {allowOverhead && <option value="">Company overhead (no project)</option>}
      {!allowOverhead && <option value="">— Select project —</option>}
      {running.length > 0 && (
        <optgroup label="Running jobs">
          {running.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
        </optgroup>
      )}
      {!showOthers && chosen && chosen.status !== 'active' && <option value={chosen.id}>{label(chosen)}</option>}
      {showOthers && others.length > 0 && (
        <optgroup label="Other jobs (planned, on hold, finished)">
          {others.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
        </optgroup>
      )}
      {!showOthers && others.length > 0 && <option value={SHOW_OTHERS}>Show other jobs (planned, finished)…</option>}
    </select>
  )
}
