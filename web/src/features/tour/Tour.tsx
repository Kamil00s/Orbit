import { useEffect, useRef, useState } from 'react'

import { useIsPhone } from '../../hooks/useIsPhone'
import { t } from '../../language/language'
import { BUBBLE_WIDTH, bubblePlace } from './bubblePlace'
import { TOUR_STEPS } from './tourSteps'
import { useTargetBox } from './useTargetBox'

/** The guide: bubbles that point at parts of the page, one after another. */
export function Tour({ onClose }: { onClose: () => void }) {
  const isPhone = useIsPhone()
  const steps = TOUR_STEPS.filter((one) => !isPhone || !one.needsKeyboard)
  const [index, setIndex] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const box = useTargetBox(step.target)
  const isLast = index === steps.length - 1

  // <dialog> like in Dialog.tsx: it covers the page and handles Escape
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog !== null && !dialog.open) dialog.showModal()
  }, [])

  // Every bubble starts with the cursor on "Next", so Enter leads through the whole guide
  useEffect(() => nextRef.current?.focus(), [index])

  const light =
    box === null
      ? { top: '50%', left: '50%', width: 0, height: 0 } // nothing to show: all is dimmed
      : {
          top: box.top,
          left: box.left,
          width: box.right - box.left,
          height: box.bottom - box.top,
        }

  return (
    <dialog ref={dialogRef} className="tour" aria-label={t('How it works')} onClose={onClose}>
      <div className="tour__light" style={light} />
      <div
        className="tour__bubble"
        style={{
          ...bubblePlace(box, { width: window.innerWidth, height: window.innerHeight }),
          width: BUBBLE_WIDTH,
        }}
        aria-live="polite" // a screen reader reads the new text
      >
        <h2 className="dialog__title">{step.title}</h2>
        <p className="tour__text">{step.text}</p>
        <div className="tour__actions">
          <span className="status">
            {index + 1} / {steps.length}
          </span>
          {!isLast && (
            <button className="button button--quiet" type="button" onClick={onClose}>
              {t('Skip')}
            </button>
          )}
          {index > 0 && (
            <button
              className="button button--outline"
              type="button"
              onClick={() => setIndex(index - 1)}
            >
              {t('Back')}
            </button>
          )}
          <button
            ref={nextRef}
            className="button"
            type="button"
            onClick={() => (isLast ? onClose() : setIndex(index + 1))}
          >
            {isLast ? t('Done') : t('Next')}
          </button>
        </div>
      </div>
    </dialog>
  )
}
