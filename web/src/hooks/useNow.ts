import { useEffect, useState } from 'react'

/** The current time, refreshed every minute (moves the "now" line and changes "today"). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer) // stop ticking when the component disappears
  }, [])

  return now
}
