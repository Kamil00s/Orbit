import type { ReactNode } from 'react'

type Props = { isOn: boolean; onClick: () => void; children: ReactNode }

/** A button that stays pressed, like an invited person. */
export function ToggleButton({ isOn, onClick, children }: Props) {
  return (
    // aria-pressed: "is it on"; CSS draws the color from it
    <button className="toggle-button" type="button" aria-pressed={isOn} onClick={onClick}>
      {children}
    </button>
  )
}
