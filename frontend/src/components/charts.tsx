import type { ReactNode } from 'react'

type Bar = { key: string; label: string; value: number }

// Every value is written next to its bar, so nothing depends on seeing or hovering over the bars.

/** Compares named groups. */
export function BarChart({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(1, ...bars.map((bar) => bar.value))
  return (
    <figure className="rounded-2xl border border-slate-200 bg-surface p-6">
      <figcaption className="font-bold text-heading">{title}</figcaption>
      <ul aria-label={title} className="mt-5 space-y-4 text-sm">
        {bars.map(({ key, label, value }) => (
          <li key={key} className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-3">
            <span className="min-w-0 break-words hyphens-auto">{label}</span>{' '}
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-5 rounded-r bg-brand-600"
                style={{ width: `calc((100% - 3rem) * ${value / max})` }}
              />
              <span className="font-semibold text-heading tabular-nums">{value}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** Shows a count over time, oldest first. The control, if any, chooses what is shown. */
export function ColumnChart({ title, bars, control }: { title: string; bars: Bar[]; control?: ReactNode }) {
  const max = Math.max(1, ...bars.map((bar) => bar.value))
  return (
    <figure className="rounded-2xl border border-slate-200 bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <figcaption className="font-bold text-heading">{title}</figcaption>
        <div className="shrink-0">{control}</div>
      </div>
      <ol aria-label={title} className="mt-5 flex text-center text-xs">
        {bars.map(({ key, label, value }) => (
          <li key={key} className="flex min-w-0 flex-1 flex-col-reverse justify-end">
            <span className="px-0.5 pt-2">{label}</span>{' '}
            <span className="flex h-36 flex-col items-center justify-end border-b border-slate-300">
              <span className="font-semibold text-heading">{value}</span>
              <span
                aria-hidden="true"
                className="mt-1 w-5 rounded-t bg-brand-600"
                style={{ height: `calc((100% - 1.5rem) * ${value / max})` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
