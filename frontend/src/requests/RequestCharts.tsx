import { useState } from 'react'
import { useCategoryName } from '../categories/categories'
import { BarChart, ColumnChart } from '../components/charts'
import { SelectField } from '../components/fields'
import { LoadError, Loading } from '../components/LoadState'
import { useRequestStatistics, type RequestStatistics } from './requests'

// The API sends plain dates, so they must not shift with the reader's time zone.
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
// British English shortens September to "Sept", which is too wide for twelve columns on a phone.
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

const PERIODS = { day: 'Daily', week: 'Weekly', month: 'Monthly' }
type Period = keyof typeof PERIODS

const TITLES: Record<Period, string> = {
  day: 'New requests by day',
  week: 'New requests by week, starting Monday',
  month: 'New requests by month',
}

function createdBars(data: RequestStatistics, period: Period) {
  const bar = (start: string, value: number, format = DATE) => ({
    key: start,
    label: format.format(new Date(start)),
    value,
  })
  if (period === 'day') return data.createdByDay.map(({ date, count }) => bar(date, count))
  if (period === 'week') return data.createdByWeek.map(({ weekStart, count }) => bar(weekStart, count))
  return data.createdByMonth.map(({ monthStart, count }) => bar(monthStart, count, MONTH))
}

/** Where the open work is, and how much new work arrives. Admins only. */
export function RequestCharts() {
  const { data, error, refetch, isFetching } = useRequestStatistics()
  const categoryName = useCategoryName()
  const [period, setPeriod] = useState<Period>('week')
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-2xl font-bold tracking-tight text-heading">Trends</h2>
      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <BarChart
            title="Open requests by category"
            bars={data.openByCategory.map(({ category, count }) => ({
              key: category,
              label: categoryName(category),
              value: count,
            }))}
          />
          <ColumnChart
            title={TITLES[period]}
            bars={createdBars(data, period)}
            control={
              <SelectField
                label="Show"
                options={PERIODS}
                value={period}
                onChange={(event) => setPeriod(event.currentTarget.value as Period)}
              />
            }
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
