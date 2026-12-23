import type { ReactNode } from 'react'
import { useHeadingFocus } from './focus'

/** The centred card used by the login and first password pages. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const heading = useHeadingFocus()
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50 px-4 py-10">
      <title>{`${title} | Service Requests`}</title>
      <p className="text-lg font-semibold text-indigo-700">Service Requests</p>
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 ref={heading} tabIndex={-1} className="mb-6 text-2xl font-bold text-slate-900 focus:outline-none">
          {title}
        </h1>
        {children}
      </div>
    </main>
  )
}
