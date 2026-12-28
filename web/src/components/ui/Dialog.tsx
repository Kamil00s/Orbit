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

  // showModal() is a browser function, React has no prop for it -> useEffect
  useEffect(() => {
    const dialog = ref.current
    if (dialog !== null && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onClose={onClose} // the browser closed it (Escape)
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
