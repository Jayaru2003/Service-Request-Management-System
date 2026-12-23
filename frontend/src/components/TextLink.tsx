import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** A link inside or below text. */
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-medium text-brand-700 underline">
      {children}
    </Link>
  )
}
