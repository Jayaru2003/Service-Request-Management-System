import { useState } from 'react'
import { Icon } from './Icon'
import { ITEM } from './navItem'

/** Switches between light and dark. index.html applies the saved choice, or the device's, before the page appears. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const [isDark, setIsDark] = useState(document.documentElement.dataset.theme === 'dark')

  const toggle = () => {
    const theme = isDark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setIsDark(!isDark)
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Storage can be blocked. The choice then lasts until the page is reloaded.
    }
  }

  return (
    <button type="button" className={`${ITEM} cursor-pointer ${className}`} onClick={toggle}>
      <Icon name={isDark ? 'sun' : 'moon'} />
      <span className="sr-only sm:not-sr-only">{isDark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
