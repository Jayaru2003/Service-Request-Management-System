import { BarChart, ColumnChart } from '../components/charts'
import { LoadError, Loading } from '../components/LoadState'
import { CATEGORIES, useRequestStatistics } from './requests'

// The API sends plain dates, so they must not shift with the reader's time zone.
const WEEK = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Where the open work is, and how much new work arrives. Admins only. */
export function RequestCharts() {
  const { data, error, refetch, isFetching } = useRequestStatistics()
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-2xl font-bold tracking-tight text-heading">Trends</h2>
      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <BarChart
            title="Open requests by category"
            bars={data.openByCategory.map(({ category, count }) => ({
              key: category,
              label: CATEGORIES[category],
              value: count,
            }))}
          />
          <ColumnChart
            title="New requests by week, starting Monday"
            bars={data.createdByWeek.map(({ weekStart, count }) => ({
              key: weekStart,
              label: WEEK.format(new Date(weekStart)),
              value: count,
            }))}
          />
        </div>
      ) : error ? (
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <Loading />
      )}
    </section>
  )
}
