import { useState } from 'react'

import type { DayItem, Item, User } from '../../api/client'
import { CALENDAR_MODES } from '../../components/calendar/calendarModes'
import { startOfDay } from '../../components/calendar/days'
import { DaysView } from '../../components/calendar/DaysView'
import { MonthView } from '../../components/calendar/MonthView'
import { isDone, isTimed } from '../../components/item/itemTime'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCalendarView } from '../../hooks/useCalendarView'
import { useItemsBetween, useSetCompleted } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { useMe } from '../../hooks/useSession'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useSharedEvents } from '../../hooks/useSharing'
import type { VisibleCalendars } from '../../hooks/useVisibleCalendars'
import { EditItem } from '../items/EditItem'
import { formForDay, formForTime, type ItemForm } from '../items/itemForm'
import { NewItem } from '../items/NewItem'
import { QuickAdd } from '../items/QuickAdd'
import { SharedEvent } from '../sharing/SharedEvent'
import { CalendarDrag } from './CalendarDrag'
import { CalendarHeader } from './CalendarHeader'
import { calendarName } from './calendarName'

type Props = {
  people: User[] // everyone who shares a calendar with me
  visible: VisibleCalendars
  onShowPerson: (personId: number) => void
  onDeleted: (item: Item) => void
}

/** The Calendar tab: a day, week or month, with other people's calendars laid over mine. */
export function CalendarPage({ people, visible, onShowPerson, onDeleted }: Props) {
  const now = useNow()
  const me = useMe()
  const { mode, day, changeMode, changeDay } = useCalendarView() // shows what's around `day`
  const [newItem, setNewItem] = useState<ItemForm | null>(null) // null = window closed
  const [selectedItem, setSelectedItem] = useState<Item | null>(null)
  const setCompleted = useSetCompleted()
  const { days: daysFor, move } = CALENDAR_MODES[mode]
  const days = daysFor(day)
  const lastDay = days[days.length - 1]
  const items = useItemsBetween(days[0], lastDay)
  const visiblePeople = people.filter((person) => visible.ownerIds.includes(person.id))
  const shared = useSharedEvents(visiblePeople, days[0], lastDay)

  const shownPeople = visible.mine && me.data ? [me.data, ...visiblePeople] : visiblePeople
  const myItems = visible.mine ? (items.data ?? []) : []
  const shownItems = [...myItems, ...shared.events]
  // Filled when the selected event is someone else's: it opens in a read-only window
  const selectedOwner =
    selectedItem !== null && isTimed(selectedItem) ? selectedItem.sharedBy : undefined

  function openDay(chosen: Date) {
    changeDay(chosen)
    changeMode('day')
  }

  function toggleItem(item: DayItem) {
    setCompleted.mutate({ id: item.id, completed: !isDone(item) })
  }

  const goBack = () => changeDay(move(day, -1))
  const goToToday = () => changeDay(startOfDay(now))
  const goForward = () => changeDay(move(day, 1))
  useShortcuts({
    arrowleft: goBack,
    arrowright: goForward,
    t: goToToday,
    d: () => changeMode('day'),
    w: () => changeMode('week'),
    m: () => changeMode('month'),
  })

  return (
    <main className="calendar-page">
      <div className="calendar-top">
        <h1 className="calendar-top__name">{calendarName(shownPeople)}</h1>
        <QuickAdd shownDays={days} onShowDay={changeDay} />
      </div>
      <CalendarHeader
        mode={mode}
        day={day}
        onChangeMode={changeMode}
        onPrevious={goBack}
        onToday={goToToday}
        onNext={goForward}
      />
      {items.isPending && <div className="skeleton skeleton--calendar" />}
      {items.isError && <ErrorMessage error={items.error} />}
      {items.isSuccess && (
        <CalendarDrag>
          {mode === 'month' ? (
            <MonthView
              month={day}
              days={days}
              items={shownItems}
              now={now}
              onSelectItem={setSelectedItem}
              onToggleItem={toggleItem}
              onSelectDay={(chosen) => setNewItem(formForDay(chosen))}
              onOpenDay={openDay}
            />
          ) : (
            <DaysView
              days={days}
              items={shownItems}
              now={now}
              onSelectItem={setSelectedItem}
              onToggleItem={toggleItem}
              onSelectTime={(moment) => setNewItem(formForTime(moment))}
              onSelectDay={(chosen) => setNewItem(formForDay(chosen))}
              onOpenDay={openDay}
            />
          )}
        </CalendarDrag>
      )}
      {setCompleted.isError && (
        <p className="status status--error">Could not save the change. Try again.</p>
      )}
      {shared.isError && (
        <p className="status status--error">Could not load a shared calendar.</p>
      )}
      {items.isSuccess && shownItems.length === 0 && (
        <p className="status calendar-page__hint">
          Nothing here. Click an empty place to add something.
        </p>
      )}

      {newItem !== null && (
        <NewItem
          form={newItem}
          people={people}
          onSuggested={onShowPerson} // so the waiting suggestion is visible at once
          onClose={() => setNewItem(null)}
        />
      )}
      {selectedItem !== null && isTimed(selectedItem) && selectedOwner && (
        <SharedEvent
          event={selectedItem}
          owner={selectedOwner}
          onClose={() => setSelectedItem(null)}
        />
      )}
      {selectedItem !== null && !selectedOwner && (
        <EditItem
          item={selectedItem}
          onDeleted={onDeleted}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </main>
  )
}
