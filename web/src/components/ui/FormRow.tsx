import type { ReactNode } from 'react'

/** One line of a form: the name on the left, the field on the right. */
export function FormRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="form-row">
      <span className="form-row__label">{label}</span>
      {children}
    </label>
  )
}
