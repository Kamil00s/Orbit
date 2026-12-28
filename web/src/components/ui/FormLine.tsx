import type { ReactNode } from 'react'

/** One line of a form: a small sign on the left says what it is about, the fields follow it.
 * There is no text label, so every field inside needs an aria-label (for screen readers). */
export function FormLine({ sign, children }: { sign: ReactNode; children: ReactNode }) {
  return (
    <div className="form-line">
      <span className="form-line__sign">{sign}</span>
      <div className="form-line__fields">{children}</div>
    </div>
  )
}
