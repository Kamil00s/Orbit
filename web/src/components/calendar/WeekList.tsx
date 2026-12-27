import { useEffect, useRef } from 'react'

import type { DayItem, Item } from '../../api/client'
import { toDayString } from './days'
import { WeekListDay } from './WeekListDay'

type Props = {
  days: Date[]
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** The week on a phone: days one under another. Seven columns would leave room for two letters. */
export function WeekList({ days, now, ...rest }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const today = toDayString(now)
  const firstDay = toDayString(days[0])

  // Begin at today, not at Monday. Only the browser can scroll, so it's an effect.
  useEffect(() => {
    const todayElement = ref.current?.querySelector<HTMLElement>('.week-list__day--today')
    if (ref.current) ref.current.scrollTop = todayElement?.offsetTop ?? 0
  }, [firstDay])

  return (
    <div className="week-list" data-tour="calendar" ref={ref}>
      {days.map((day) => (
        <WeekListDay
          key={toDayString(day)}
          day={day}
          isToday={toDayString(day) === today}
          {...rest}
        />
      ))}
    </div>
  )
}
