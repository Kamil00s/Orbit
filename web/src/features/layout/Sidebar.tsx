import { useState, type ReactNode } from 'react'

import { Icon, type IconName } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import { useInvitations } from '../../hooks/useInvitations'
import { useTheme } from '../../hooks/useTheme'
import { Invitations } from '../sharing/Invitations'
import { LANGUAGE, switchLanguage, t } from '../../language/language'

export type View = 'calendar' | 'tasks' | 'stats'

type Props = {
  view: View
  onChangeView: (view: View) => void
  onOpenSearch: () => void
  onOpenNotifications: () => void
  onOpenFeed: () => void
  onOpenAgents: () => void
  onStartTour: () => void
  onLogout: () => void
  children: ReactNode // sections below the tabs
}

const VIEWS: { name: View; label: string; icon: IconName }[] = [
  { name: 'calendar', label: t('Calendar'), icon: 'calendar' },
  { name: 'tasks', label: t('Tasks'), icon: 'tasks' },
  { name: 'stats', label: t('Stats'), icon: 'stats' },
]

/** On a computer: a column on the left. On a phone (phone.css): tabs at the bottom, and the rest
 * of the column becomes a screen opened with the "More" button. */
export function Sidebar({
  view,
  onChangeView,
  onOpenSearch,
  onOpenNotifications,
  onOpenFeed,
  onOpenAgents,
  onStartTour,
  onLogout,
  children,
}: Props) {
  const { theme, toggleTheme } = useTheme()
  const [isMenuOpen, setIsMenuOpen] = useState(false) // matters only on a phone
  const invitations = useInvitations()
  // On a phone they are hidden under "More", so the button gets a dot
  const isSomethingWaiting = (invitations.data ?? []).length > 0

  function choose(chosen: View) {
    setIsMenuOpen(false)
    onChangeView(chosen)
  }

  function startTour() {
    setIsMenuOpen(false) // the bubbles point at what is under it
    onStartTour()
  }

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
            aria-current={view === name && !isMenuOpen ? 'page' : undefined} // highlighted by CSS
            onClick={() => choose(name)}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
        <button className="sidebar__item" type="button" onClick={onOpenSearch}>
          <Icon name="search" />
          {t('Search')}
        </button>
        <button
          className="sidebar__item sidebar__more"
          type="button"
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          data-tour="more"
        >
          <Icon name="more" />
          {t('More')}
          {isSomethingWaiting && <span className="sidebar__dot" />}
        </button>
      </nav>
      <div className={isMenuOpen ? 'sidebar__menu sidebar__menu--open' : 'sidebar__menu'}>
        <div className="sidebar__waiting">
          <Invitations />
        </div>
        {children}
        <div className="sidebar__bottom">
          <div className="sidebar__pair">
            <button
              className="sidebar__item"
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('Light theme') : t('Dark theme')}
            >
              <Icon name="theme" />
              {theme === 'dark' ? t('Light') : t('Dark')}
            </button>
            <button className="sidebar__item" type="button" onClick={switchLanguage}>
              <Icon name="language" />
              {/* the name of the other language, in that language, so everyone can find it */}
              {LANGUAGE === 'pl' ? 'English' : 'Polski'}
            </button>
          </div>
          <button
            className="sidebar__item"
            type="button"
            onClick={onOpenNotifications}
            data-tour="notifications"
          >
            <Icon name="bell" />
            {t('Notifications')}
          </button>
          <button
            className="sidebar__item"
            type="button"
            onClick={onOpenFeed}
            data-tour="calendar-apps"
          >
            <Icon name="link" />
            {t('Calendar apps')}
          </button>
          <button className="sidebar__item" type="button" onClick={onOpenAgents}>
            <Icon name="key" />
            {t('AI agents')}
          </button>
          <button className="sidebar__item" type="button" onClick={startTour}>
            <Icon name="help" />
            {t('How it works')}
          </button>
          <button className="sidebar__item" type="button" onClick={onLogout}>
            <Icon name="logout" />
            {t('Log out')}
          </button>
        </div>
      </div>
    </aside>
  )
}
