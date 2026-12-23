import type { ReactNode } from 'react'

/** Sets the browser tab title and the page heading together. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <title>{`${title} | Service Requests`}</title>
      <h1 className="text-2xl font-bold break-words text-slate-900">{title}</h1>
      <div className="mt-4 text-slate-600">{children}</div>
    </>
  )
}
