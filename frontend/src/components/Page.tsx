import type { ReactNode } from 'react'
import { useHeadingFocus } from './focus'

type PageProps = { title: string; actions?: ReactNode; children: ReactNode }

/** Sets the browser tab title and the page heading together. */
export function Page({ title, actions, children }: PageProps) {
  const heading = useHeadingFocus()
  return (
    <>
      <title>{`${title} | Service Requests`}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1
          ref={heading}
          tabIndex={-1}
          className="min-w-0 text-2xl font-bold break-words text-slate-900 focus:outline-none"
        >
          {title}
        </h1>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      <div className="mt-6 text-slate-600">{children}</div>
    </>
  )
}
