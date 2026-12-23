import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/**
 * Moves focus to the heading of a page that was just opened, so screen readers announce it and the Tab key starts
 * there. The first page of a visit is left alone, because the browser already starts at its top.
 */
export function useHeadingFocus() {
  const heading = useRef<HTMLHeadingElement>(null)
  const isFirstPage = useLocation().key === 'default'
  useEffect(() => {
    if (!isFirstPage) heading.current?.focus()
    // Only when the page opens. Later changes to the address, such as filters, must not move focus.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return heading
}

/** For actions that remove or disable their own button. Otherwise keyboard users start again at the top. */
export function focusContent() {
  document.getElementById('content')?.focus()
}
