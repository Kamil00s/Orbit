import { useEffect, useRef, useState } from 'react'

/** Height of an element in pixels, updated when it changes. Give `ref` to that element. */
export function useHeight() {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)

  // ResizeObserver = the browser tells us about every change of size
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height))
    if (ref.current !== null) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return { ref, height }
}
