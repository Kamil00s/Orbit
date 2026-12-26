import { useEffect } from 'react'

/** Names of keys (small letters) and what they do: { n: openForm, arrowleft: goBack } */
type Shortcuts = Record<string, () => void>

/** Places where a key means a letter or a choice, not a shortcut. */
const TYPING = 'input:not([type="checkbox"]), textarea, select'

function shouldIgnore(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return true // Ctrl+T belongs to the browser
  if (event.target instanceof Element && event.target.matches(TYPING)) return true
  return document.querySelector('dialog[open]') !== null // an open window covers the page
}

/** Single keys that work anywhere on the page. */
export function useShortcuts(shortcuts: Shortcuts) {
  // The keyboard is outside React -> useEffect. No dependency list: after every render we listen
  // again, so the functions always see the current state.
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const action = shortcuts[event.key.toLowerCase()]
      if (action === undefined || shouldIgnore(event)) return
      event.preventDefault() // otherwise "n" would also be typed into the field it opens
      action()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })
}
