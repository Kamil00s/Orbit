import { useState } from 'react'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'orbit.theme' // also read in index.html, before React starts

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

/** Dark or light. The colors themselves are in tokens.css, chosen by data-theme on <html>. */
export function useTheme() {
  const [theme, setTheme] = useState(currentTheme)

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    localStorage.setItem(STORAGE_KEY, next)
    setTheme(next)
  }

  return { theme, toggleTheme }
}
