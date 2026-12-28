import { useState } from 'react'

import type { DayItem, Item, User } from '../../api/client'
import { CALENDAR_MODES } from '../../components/calendar/calendarModes'
import { CalendarView } from '../../components/calendar/CalendarView'
import { startOfDay } from '../../components/calendar/days'
import { isDone } from '../../components/item/itemTime'
import { AddButton } from '../../components/ui/AddButton'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCalendarView } from '../../hooks/useCalendarView'
import { useIsPhone } from '../../hooks/useIsPhone'
import { useItemsBetween, useSetCompleted } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { useMe } from '../../hooks/useSession'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useSharedEvents } from '../../hooks/useSharing'
import { useSwipe } from '../../hooks/useSwipe'
import { useTouchpadSwipe } from '../../hooks/useTouchpadSwipe'
import type { VisibleCalendars } from '../../hooks/useVisibleCalendars'
import { formForDay, formForEvent, formForTime, type ItemForm } from '../items/itemForm'
import { NewItem } from '../items/NewItem'
import { QuickAdd } from '../items/QuickAdd'
import { t } from '../../language/language'
import { CalendarDrag } from './CalendarDrag'
import { CalendarHeader } from './CalendarHeader'
import { calendarName } from './calendarName'
import { mergeItems } from './mergeItems'
import { SelectedItem } from './SelectedItem'

type Props = {
  people: User[] // everyone who shares a calendar with me
  visible: VisibleCalendars
  onDeleted: (item: Item) => void
}

/** The Calendar tab: a day, week or month, with other people's calendars laid over mine. */
export function CalendarPage({ people, visible, onDeleted }: Props) {
  const now = useNow()
  const me = useMe()
  const isPhone = useIsPhone()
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
  const shownItems = mergeItems(myItems, shared.events)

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
  const swipe = useSwipe(goForward, goBack) // to the left = forward, like turning a page
  const touchpadSwipe = useTouchpadSwipe(goForward, goBack)
  useShortcuts({
    arrowleft: goBack,
    arrowright: goForward,
    t: goToToday,
    d: () => changeMode('day'),
    w: () => changeMode('week'),
    m: () => changeMode('month'),
  })

  return (
    // on <main>, not on the view: the view disappears for a moment while new days are loading
    <main className="calendar-page" {...touchpadSwipe}>
      <div className="calendar-top">
        <h1 className="calendar-top__name">{calendarName(shownPeople)}</h1>
        <QuickAdd shownDays={days} onShowDay={changeDay} />
        <AddButton label={t('New event')} onClick={() => setNewItem(formForEvent(day))} />
      </div>
      <CalendarHeader
        mode={mode}
        day={day}
        isPhone={isPhone}
        onChangeMode={changeMode}
        onPrevious={goBack}
        onToday={goToToday}
        onNext={goForward}
      />
      {items.isPending && <div className="skeleton skeleton--calendar" />}
      {items.isError && <ErrorMessage error={items.error} />}
      {items.isSuccess && (
        <CalendarDrag>
          <div className="calendar-page__view" {...swipe}>
            <CalendarView
              mode={mode}
              isPhone={isPhone}
              day={day}
              days={days}
              items={shownItems}
              now={now}
              onSelectItem={setSelectedItem}
              onToggleItem={toggleItem}
              onSelectTime={(moment) => setNewItem(formForTime(moment))}
              onSelectDay={(chosen) => setNewItem(formForDay(chosen))}
              onOpenDay={openDay}
            />
          </div>
        </CalendarDrag>
      )}
      {setCompleted.isError && (
        <p className="status status--error">{t('Could not save the change. Try again.')}</p>
      )}
      {shared.isError && (
        <p className="status status--error">{t('Could not load a shared calendar.')}</p>
      )}
      {items.isSuccess && shownItems.length === 0 && (
        <p className="status calendar-page__hint">
          {t('Nothing here. Click an empty place to add something.')}
        </p>
      )}

      {newItem !== null && (
        <NewItem form={newItem} onClose={() => setNewItem(null)} />
      )}
      {selectedItem !== null && (
        <SelectedItem
          item={selectedItem}
          onDeleted={onDeleted}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </main>
  )
}
