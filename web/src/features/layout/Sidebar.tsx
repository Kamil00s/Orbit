import type { ReactNode } from 'react'

import { Icon, type IconName } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import { useTheme } from '../../hooks/useTheme'
import { Invitations } from '../sharing/Invitations'
import { Suggestions } from '../sharing/Suggestions'

export type View = 'calendar' | 'tasks' | 'stats'

type Props = {
  view: View
  onChangeView: (view: View) => void
  onOpenFeed: () => void
  onStartTour: () => void
  onLogout: () => void
  children: ReactNode // sections below the tabs
}

const VIEWS: { name: View; label: string; icon: IconName }[] = [
  { name: 'calendar', label: 'Calendar', icon: 'calendar' },
  { name: 'tasks', label: 'Tasks', icon: 'tasks' },
  { name: 'stats', label: 'Stats', icon: 'stats' },
]

export function Sidebar({ view, onChangeView, onOpenFeed, onStartTour, onLogout, children }: Props) {
  const { theme, toggleTheme } = useTheme()

  return (
    <aside className="sidebar">
      <div className="sidebar__logo">
        <Logo />
      </div>
      <nav data-tour="tabs">
        {VIEWS.map(({ name, label, icon }) => (
          <button
            key={name}
            className="sidebar__item"
            type="button"
            aria-current={view === name ? 'page' : undefined} // CSS highlights the current one
            onClick={() => onChangeView(name)}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
        <Invitations />
        <Suggestions />
      </nav>
      {children}
      <div className="sidebar__bottom">
        <button className="sidebar__item" type="button" onClick={toggleTheme}>
          <Icon name="theme" />
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
        <button
          className="sidebar__item"
          type="button"
          onClick={onOpenFeed}
          data-tour="calendar-apps"
        >
          <Icon name="link" />
          Calendar apps
        </button>
        <button className="sidebar__item" type="button" onClick={onStartTour}>
          <Icon name="help" />
          How it works
        </button>
        <button className="sidebar__item" type="button" onClick={onLogout}>
          <Icon name="logout" />
          Log out
        </button>
      </div>
    </aside>
  )
}
