import type { ReactNode } from 'react'

const STYLES = {
  amber: 'bg-[#ffe7a8] text-[#5c3b00]',
  blue: 'bg-brand-100 text-brand-700',
  green: 'bg-mint text-[#0d4a33]',
  slate: 'bg-slate-200 text-slate-800',
}

export type BadgeColor = keyof typeof STYLES

export function Badge({ color, children }: { color: BadgeColor; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${STYLES[color]}`}>
      {children}
    </span>
  )
}
