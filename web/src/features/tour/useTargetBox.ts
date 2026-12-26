import { useLayoutEffect, useState } from 'react'

import type { Box } from './bubblePlace'

/** Where on the screen the element with this data-tour is. Null = it isn't there. */
export function useTargetBox(target: string | null): Box | null {
  const [box, setBox] = useState<Box | null>(null)

  // Only the browser knows the positions. "Layout" effect = measured before the screen is
  // painted, so the bubble doesn't flash in the wrong place first.
  useLayoutEffect(() => {
    function measure() {
      const element = document.querySelector(`[data-tour="${target}"]`)
      element?.scrollIntoView({ block: 'nearest' }) // in a low window the sidebar scrolls
      setBox(element?.getBoundingClientRect() ?? null)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [target])

  return box
}
