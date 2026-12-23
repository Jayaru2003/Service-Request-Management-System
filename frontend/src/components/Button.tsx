import type { ComponentProps } from 'react'
import { Link } from 'react-router'

const BASE =
  'inline-block rounded-md px-4 py-2 text-center text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60'

const STYLES = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
  secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}

type Variant = { variant?: keyof typeof STYLES }

export function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  ...props
}: ComponentProps<'button'> & Variant) {
  return <button type={type} className={`${BASE} ${STYLES[variant]} ${className}`} {...props} />
}

/** A link that looks like a button, for actions that open another page. */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ComponentProps<typeof Link> & Variant) {
  return <Link className={`${BASE} ${STYLES[variant]} ${className}`} {...props} />
}
