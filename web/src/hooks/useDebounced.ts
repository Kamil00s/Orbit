import { useEffect, useState } from 'react'

const PAUSE = 250 // milliseconds

/** The value, but only after it stopped changing for a moment (not after every letter). */
export function useDebounced(value: string): string {
  const [settled, setSettled] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE)
    return () => clearTimeout(timer) // the value changed again -> start waiting from zero
  }, [value])

  return settled
}
