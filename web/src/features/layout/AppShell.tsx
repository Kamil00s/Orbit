import { useState } from 'react'

import type { Item } from '../../api/client'
import { itemKey } from '../../components/item/itemTime'
import { useNotificationSettings, usePushDevice } from '../../hooks/useNotifications'
import { useLogout } from '../../hooks/useSession'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useReceivedShares } from '../../hooks/useSharing'
import { useVisibleCalendars } from '../../hooks/useVisibleCalendars'
import { Agents } from '../agent/Agents'
import { CalendarPage } from '../calendar/CalendarPage'
import { CategorySection } from '../categories/CategorySection'
import { Feed } from '../feed/Feed'
import { UndoDelete } from '../items/UndoDelete'
import { Notifications } from '../notifications/Notifications'
import { Search } from '../search/Search'
import { CalendarsSection } from '../sharing/CalendarsSection'
import { StatsPage } from '../stats/StatsPage'
import { TasksPage } from '../tasks/TasksPage'
import { Tour } from '../tour/Tour'
import { NextEvents } from '../upcoming/NextEvents'
import { Sidebar, type View } from './Sidebar'

/** Everything after login: the sidebar and the chosen tab. The calendar is home. */
export function AppShell() {
  const [view, setView] = useState<View>('calendar')
  const [isFeedOpen, setIsFeedOpen] = useState(false)
  const [isAgentsOpen, setIsAgentsOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isTourOpen, setIsTourOpen] = useState(false)
  const [deletedItem, setDeletedItem] = useState<Item | null>(null) // can still be undone
  const logout = useLogout()
  const received = useReceivedShares()
  const { visible, showPerson, hidePerson, toggleMine } = useVisibleCalendars()
  // every start of the app: tells the server the current address and language of this browser
  usePushDevice(useNotificationSettings().data?.public_key)
  const people = (received.data ?? []).map((share) => share.user)

  function startTour() {
    setView('calendar') // most bubbles point at the calendar
    setIsTourOpen(true)
  }
  useShortcuts({ '?': startTour, '/': () => setIsSearchOpen(true) })

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        onChangeView={setView}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenFeed={() => setIsFeedOpen(true)}
        onOpenAgents={() => setIsAgentsOpen(true)}
        onStartTour={startTour}
        onLogout={() => logout.mutate()}
      >
        <NextEvents onDeleted={setDeletedItem} />
        <CalendarsSection
          people={people}
          visible={visible}
          onToggleMine={toggleMine}
          onShowPerson={showPerson}
          onHidePerson={hidePerson}
        />
        <CategorySection />
      </Sidebar>
      {view === 'calendar' && (
        <CalendarPage people={people} visible={visible} onDeleted={setDeletedItem} />
      )}
      {view === 'tasks' && <TasksPage onDeleted={setDeletedItem} />}
      {view === 'stats' && <StatsPage onDeleted={setDeletedItem} />}
      {deletedItem !== null && (
        // key: another deleted thing gets a fresh message
        <UndoDelete
          key={itemKey(deletedItem)}
          item={deletedItem}
          onClose={() => setDeletedItem(null)}
        />
      )}
      {isSearchOpen && (
        <Search onDeleted={setDeletedItem} onClose={() => setIsSearchOpen(false)} />
      )}
      {isNotificationsOpen && <Notifications onClose={() => setIsNotificationsOpen(false)} />}
      {isFeedOpen && <Feed onClose={() => setIsFeedOpen(false)} />}
      {isAgentsOpen && <Agents onClose={() => setIsAgentsOpen(false)} />}
      {isTourOpen && <Tour onClose={() => setIsTourOpen(false)} />}
    </div>
  )
}
