import type { ReactNode } from 'react'

const STYLES = {
  amber: 'bg-amber-100 text-amber-900',
  blue: 'bg-blue-100 text-blue-900',
  green: 'bg-green-100 text-green-900',
  slate: 'bg-slate-200 text-slate-800',
}

export type BadgeColor = keyof typeof STYLES

export function Badge({ color, children }: { color: BadgeColor; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STYLES[color]}`}>
      {children}
    </span>
  )
}
