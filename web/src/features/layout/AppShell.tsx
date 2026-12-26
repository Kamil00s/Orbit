import { useState } from 'react'

import type { Item } from '../../api/client'
import { useLogout } from '../../hooks/useSession'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useReceivedShares } from '../../hooks/useSharing'
import { useVisibleCalendars } from '../../hooks/useVisibleCalendars'
import { CalendarPage } from '../calendar/CalendarPage'
import { CategorySection } from '../categories/CategorySection'
import { Feed } from '../feed/Feed'
import { UndoDelete } from '../items/UndoDelete'
import { CalendarsSection } from '../sharing/CalendarsSection'
import { StatsPage } from '../stats/StatsPage'
import { TasksPage } from '../tasks/TasksPage'
import { Tour } from '../tour/Tour'
import { Sidebar, type View } from './Sidebar'

/** Everything after login: the sidebar and the chosen tab. The calendar is home. */
export function AppShell() {
  const [view, setView] = useState<View>('calendar')
  const [isFeedOpen, setIsFeedOpen] = useState(false)
  const [isTourOpen, setIsTourOpen] = useState(false)
  const [deletedItem, setDeletedItem] = useState<Item | null>(null) // can still be undone
  const logout = useLogout()
  const received = useReceivedShares()
  const { visible, showPerson, hidePerson, toggleMine } = useVisibleCalendars()
  const people = (received.data ?? []).map((share) => share.user)

  function startTour() {
    setView('calendar') // most bubbles point at the calendar
    setIsTourOpen(true)
  }
  useShortcuts({ '?': startTour })

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        onChangeView={setView}
        onOpenFeed={() => setIsFeedOpen(true)}
        onStartTour={startTour}
        onLogout={() => logout.mutate()}
      >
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
        <CalendarPage
          people={people}
          visible={visible}
          onShowPerson={showPerson}
          onDeleted={setDeletedItem}
        />
      )}
      {view === 'tasks' && <TasksPage onDeleted={setDeletedItem} />}
      {view === 'stats' && <StatsPage />}
      {deletedItem !== null && (
        // key: another deleted thing gets a fresh message
        <UndoDelete key={deletedItem.id} item={deletedItem} onClose={() => setDeletedItem(null)} />
      )}
      {isFeedOpen && <Feed onClose={() => setIsFeedOpen(false)} />}
      {isTourOpen && <Tour onClose={() => setIsTourOpen(false)} />}
    </div>
  )
}
