import { useState } from 'react'

export type VisibleCalendars = {
  mine: boolean
  ownerIds: number[] // other people whose calendars are laid over mine
}

// localStorage = a small memory in the browser; it survives refreshing the page
const STORAGE_KEY = 'orbit.visibleCalendars'
const ONLY_MINE: VisibleCalendars = { mine: true, ownerIds: [] }

function load(): VisibleCalendars {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === null) return ONLY_MINE
  try {
    return { ...ONLY_MINE, ...JSON.parse(saved) }
  } catch {
    return ONLY_MINE // someone broke the saved text; not worth bothering the user
  }
}

/** Which calendars are ticked in the sidebar. */
export function useVisibleCalendars() {
  const [visible, setVisible] = useState(load)

  function save(next: VisibleCalendars) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setVisible(next)
  }

  function showPerson(ownerId: number) {
    if (visible.ownerIds.includes(ownerId)) return
    save({ ...visible, ownerIds: [...visible.ownerIds, ownerId] })
  }

  function hidePerson(ownerId: number) {
    save({ ...visible, ownerIds: visible.ownerIds.filter((id) => id !== ownerId) })
  }

  function toggleMine() {
    save({ ...visible, mine: !visible.mine })
  }

  return { visible, showPerson, hidePerson, toggleMine }
}
