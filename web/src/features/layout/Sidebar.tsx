import type { ReactNode } from 'react'

import { Suggestions } from '../sharing/Suggestions'

export type View = 'calendar' | 'tasks'

type Props = {
  view: View
  onChangeView: (view: View) => void
  onLogout: () => void
  children: ReactNode // sections below the tabs
}

const VIEWS: { name: View; label: string }[] = [
  { name: 'calendar', label: 'Calendar' },
  { name: 'tasks', label: 'Tasks' },
]

export function Sidebar({ view, onChangeView, onLogout, children }: Props) {
  return (
    <aside className="sidebar">
      <p className="sidebar__logo">Orbit</p>
      <nav>
        {VIEWS.map(({ name, label }) => (
          <button
            key={name}
            className="sidebar__item"
            type="button"
            aria-current={view === name ? 'page' : undefined} // CSS highlights the current one
            onClick={() => onChangeView(name)}
          >
            {label}
          </button>
        ))}
        <Suggestions />
      </nav>
      {children}
      <button className="sidebar__item sidebar__logout" type="button" onClick={onLogout}>
        Log out
      </button>
    </aside>
  )
}
