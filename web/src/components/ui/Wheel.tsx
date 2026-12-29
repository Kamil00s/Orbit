import { useLayoutEffect, useRef } from 'react'

type Props = {
  label: string
  options: string[]
  start: string // what is in the middle when the wheel appears
  isChosen: boolean // false = the middle is only a place to start from, so it isn't highlighted
  onChoose: (option: string) => void
}

const OPTION_HEIGHT = 40 // pixels, the same as in styles/picker.css

/** A column to scroll, like on an iPhone: what stops in the middle is chosen. A click works too. */
export function Wheel({ label, options, start, isChosen, onChoose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // The option in the middle now. A ref, because changing it doesn't have to draw anything.
  const middle = useRef(Math.max(0, options.indexOf(start)))

  // Before the first drawing, so the wheel is never seen in a wrong place
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = middle.current * OPTION_HEIGHT
  }, [])

  function handleScroll() {
    const index = Math.round((ref.current?.scrollTop ?? 0) / OPTION_HEIGHT)
    // Still the same one, also right after opening: looking at the wheel chooses nothing
    if (index === middle.current || options[index] === undefined) return
    middle.current = index
    onChoose(options[index])
  }

  function handleClick(option: string, index: number) {
    onChoose(option) // the one in the middle doesn't need any scrolling, so scroll alone isn't enough
    ref.current?.scrollTo({ top: index * OPTION_HEIGHT, behavior: 'smooth' })
  }

  return (
    <div ref={ref} className="wheel" role="group" aria-label={label} onScroll={handleScroll}>
      {options.map((option, index) => (
        <button
          key={option}
          className="picker__option wheel__option"
          type="button"
          tabIndex={-1} // the Tab key skips them: on a keyboard typing the hour is faster
          aria-pressed={isChosen && option === start}
          onClick={() => handleClick(option, index)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}
