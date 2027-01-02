import { useEffect, useRef, type ReactNode } from 'react'

type Props = {
  title: string
  isTitleHidden?: boolean // then only screen readers read it
  onClose: () => void
  children: ReactNode
}

/** A window over the page. <dialog> is built into the browser: it handles Escape and focus. */
export function Dialog({ title, isTitleHidden = false, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const wasKeyboardUsed = useRef(false)

  // showModal() is a browser function, React has no prop for it -> useEffect
  useEffect(() => {
    const dialog = ref.current
    if (dialog === null || dialog.open) return
    // :focus-visible = what was clicked has a frame, so someone moves around with the keyboard
    wasKeyboardUsed.current = document.activeElement?.matches(':focus-visible') ?? false
    dialog.showModal()
  }, [])

  /** After Escape the browser goes back to the clicked thing and draws a frame around it. With
   * the keyboard that's needed; after a mouse click it looks as if the thing stayed chosen. */
  function handleClosed() {
    const focused = document.activeElement
    if (!wasKeyboardUsed.current && focused instanceof HTMLElement) focused.blur()
    onClose()
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onClose={handleClosed} // the browser closed it (Escape)
      onClick={(event) => {
        // the dark background belongs to <dialog> itself, so a click there has it as the target
        if (event.target === ref.current) onClose()
      }}
    >
      <div className="dialog__body">
        {!isTitleHidden && <h2 className="dialog__title">{title}</h2>}
        {children}
      </div>
    </dialog>
  )
}
