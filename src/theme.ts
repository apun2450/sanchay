import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
/** Read before first paint by the inline script in index.html, so the page never flashes. */
export const THEME_KEY = 'sanchay.theme'

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function savedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

/** Follows the device's light or dark setting until the person picks one; their pick is remembered. */
export function useTheme() {
  const [choice, setChoice] = useState<Theme | null>(savedTheme)
  const [device, setDevice] = useState<Theme>(() => darkQuery()?.matches ? 'dark' : 'light')

  useEffect(() => {
    const query = darkQuery()
    if (!query) return
    const update = () => setDevice(query.matches ? 'dark' : 'light')
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const theme = choice ?? device

  useEffect(() => {
    const root = document.documentElement
    if (choice) root.dataset.theme = choice
    else delete root.dataset.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#100F0E' : '#F6F4F1')
  }, [choice, theme])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setChoice(next)
    try {
      window.localStorage.setItem(THEME_KEY, next)
    } catch {
      // Private browsing: the choice still applies until the page closes.
    }
  }

  return { theme, toggle }
}
