import { PL } from './pl'

export type Language = 'en' | 'pl'
export type Text = keyof typeof PL // only texts that have a translation

const STORAGE_KEY = 'orbit.language'

/** Chosen before in this browser; the first time, the same as the browser's own language. */
function chosenLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'en' || saved === 'pl') return saved
  return navigator.language.startsWith('pl') ? 'pl' : 'en'
}

// Read once, when the page loads. It can't change later, because switching loads the page again.
export const LANGUAGE = chosenLanguage()

/** The text in the chosen language. {name} is replaced with a value: t('Open {day}', { day }). */
export function t(text: Text, values: Record<string, string | number> = {}): string {
  let result: string = LANGUAGE === 'pl' ? PL[text] : text
  for (const [name, value] of Object.entries(values)) {
    // a function, because in a plain text "$&" would have a special meaning
    result = result.replace(`{${name}}`, () => String(value))
  }
  return result
}

/** A message that came from the server, always in English. An unknown one stays as it is. */
export function translateMessage(message: string): string {
  return message in PL ? t(message as Text) : message
}

/** Loading the page again is the simplest way to change every text at once. */
export function switchLanguage() {
  localStorage.setItem(STORAGE_KEY, LANGUAGE === 'pl' ? 'en' : 'pl')
  window.location.reload()
}
