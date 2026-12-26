import { useState } from 'react'

import { CALENDAR_MODE_NAMES, type CalendarMode } from '../components/calendar/calendarModes'
import { fromDayString, startOfDay, toDayString } from '../components/calendar/days'

const MODE_KEY = 'orbit.calendarMode'
const DAY_KEY = 'orbit.calendarDay'

const PHONE_WIDTH = 700 // the same as in styles/phone.css

function loadMode(): CalendarMode {
  const saved = localStorage.getItem(MODE_KEY)
  // nothing chosen yet: seven days would be too narrow on a phone
  const firstMode = window.innerWidth <= PHONE_WIDTH ? 'day' : 'week'
  return CALENDAR_MODE_NAMES.find((name) => name === saved) ?? firstMode
}

function loadDay(): Date {
  const day = fromDayString(sessionStorage.getItem(DAY_KEY) ?? '')
  return Number.isNaN(day.getTime()) ? startOfDay(new Date()) : day // nothing saved -> today
}

/**
 * What the calendar shows, remembered after a refresh and after visiting another tab.
 * The mode stays for good (localStorage). The day only until the browser tab is closed
 * (sessionStorage), so that tomorrow the calendar opens on tomorrow.
 */
export function useCalendarView() {
  const [mode, setMode] = useState(loadMode)
  const [day, setDay] = useState(loadDay)

  function changeMode(next: CalendarMode) {
    localStorage.setItem(MODE_KEY, next)
    setMode(next)
  }

  function changeDay(next: Date) {
    sessionStorage.setItem(DAY_KEY, toDayString(next))
    setDay(next)
  }

  return { mode, day, changeMode, changeDay }
}
