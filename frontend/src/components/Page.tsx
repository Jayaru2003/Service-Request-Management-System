import type { ReactNode } from 'react'
import { BellScene } from './BellScene'
import { useHeadingFocus } from './focus'

const HEROES = {
  user: 'bg-workspace text-heading',
  admin: 'bg-ink text-white',
}

type PageProps = {
  title: string
  actions?: ReactNode
  /** A link shown above the title. */
  back?: ReactNode
  /** Shows the title in a large illustrated banner. Used by the dashboards. */
  hero?: keyof typeof HEROES
  /** Shown under the title in the banner. */
  intro?: ReactNode
  children: ReactNode
}

/** Sets the browser tab title and the page heading together. */
export function Page({ title, actions, back, hero, intro, children }: PageProps) {
  const ref = useHeadingFocus()
  const heading = (
    <h1
      ref={ref}
      tabIndex={-1}
      className={`min-w-0 font-bold tracking-tight break-words focus:outline-none ${hero ? 'text-4xl leading-[1.1] sm:text-5xl' : 'text-3xl'}`}
    >
      {title}
    </h1>
  )
  return (
    <>
      <title>{`${title} | Service Requests`}</title>
      {back && <div className="mb-3 text-sm">{back}</div>}
      {hero ? (
        <div
          className={`grid items-center gap-6 overflow-hidden rounded-3xl p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:p-10 ${HEROES[hero]}`}
        >
          <div className="min-w-0 space-y-5">
            {heading}
            {intro}
            {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          </div>
          {/* A light backdrop keeps the dark parts of the bell visible on dark banners. */}
          <div className={`hidden rounded-2xl sm:block ${hero === 'admin' ? 'bg-mist p-4' : 'dark:bg-mist dark:p-4'}`}>
            <BellScene className="w-full" />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4">
          {heading}
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>
      )}
      <div className="mt-6 text-slate-600">{children}</div>
    </>
  )
}
