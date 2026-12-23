import type { ReactNode } from 'react'
import { BellScene } from './BellScene'
import { Brand } from './Brand'
import { useHeadingFocus } from './focus'
import { ThemeToggle } from './ThemeToggle'

type AuthLayoutProps = { title: string; subtitle?: string; children: ReactNode }

/** The split screen used by the login and first password pages. */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const heading = useHeadingFocus()
  return (
    <main className="grid min-h-screen grid-rows-[auto_1fr] lg:grid-cols-[11fr_9fr] lg:grid-rows-1">
      <title>{`${title} | Service Requests`}</title>
      <div className="flex flex-col bg-workspace px-6 pt-6 dark:pb-6 lg:p-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Brand />
          <ThemeToggle className="hover:bg-surface/50" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center lg:gap-10">
          <BellScene className="mt-3 h-40 w-auto max-w-full rounded-3xl dark:bg-mist dark:p-4 lg:mt-0 lg:h-auto lg:w-full lg:max-w-xl" />
          <p className="hidden max-w-lg text-center text-4xl leading-[1.1] font-bold tracking-tight text-balance lg:block">
            Tell us what’s wrong, and follow it until it’s fixed.
          </p>
        </div>
      </div>
      <div className="flex justify-center px-6 py-10 lg:items-center lg:p-12">
        <div className="w-full max-w-md">
          <h1 ref={heading} tabIndex={-1} className="text-4xl font-bold tracking-tight focus:outline-none">
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  )
}
