import type { ReactNode } from 'react'

const STYLES = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-green-200 bg-green-50 text-green-800',
}

export function Alert({ kind = 'error', children }: { kind?: keyof typeof STYLES; children: ReactNode }) {
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-sm ${STYLES[kind]}`}>
      {children}
    </div>
  )
}
