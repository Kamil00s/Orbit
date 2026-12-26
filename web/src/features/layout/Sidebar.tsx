import type { ReactNode } from 'react'

import { useTheme } from '../../hooks/useTheme'
import { Invitations } from '../sharing/Invitations'
import { Suggestions } from '../sharing/Suggestions'

export type View = 'calendar' | 'tasks'

type Props = {
  view: View
  onChangeView: (view: View) => void
  onOpenFeed: () => void
  onStartTour: () => void
  onLogout: () => void
  children: ReactNode // sections below the tabs
}

const VIEWS: { name: View; label: string }[] = [
  { name: 'calendar', label: 'Calendar' },
  { name: 'tasks', label: 'Tasks' },
]

export function Sidebar({ view, onChangeView, onOpenFeed, onStartTour, onLogout, children }: Props) {
  const { theme, toggleTheme } = useTheme()

  return (
    <aside className="sidebar">
      <p className="sidebar__logo">Orbit</p>
      <nav data-tour="tabs">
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
        <Invitations />
        <Suggestions />
      </nav>
      {children}
      <div className="sidebar__bottom">
        <button className="sidebar__item" type="button" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
        <button
          className="sidebar__item"
          type="button"
          onClick={onOpenFeed}
          data-tour="calendar-apps"
        >
          Calendar apps
        </button>
        <button className="sidebar__item" type="button" onClick={onStartTour}>
          How it works
        </button>
        <button className="sidebar__item" type="button" onClick={onLogout}>
          Log out
        </button>
      </div>
    </aside>
  )
}
