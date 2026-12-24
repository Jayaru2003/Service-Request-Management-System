import { Link, useLocation } from 'react-router'
import { useCategoryName } from '../categories/categories'
import { Avatar } from '../components/Avatar'
import { DateTime } from '../components/DateTime'
import { PriorityLabel } from './PriorityLabel'
import type { RequestPageState, ServiceRequest } from './requests'
import { StatusBadge } from './StatusBadge'

/** Less important columns are hidden on narrow screens. The details page shows everything. The title link covers its whole row. */
export function RequestTable({ requests, showOwner }: { requests: ServiceRequest[]; showOwner?: boolean }) {
  const categoryName = useCategoryName()
  const { pathname, search } = useLocation()
  // Lets the details page link back to the same filters and page. The dashboards show this table too.
  const state: RequestPageState | undefined = pathname === '/requests' ? { listSearch: search } : undefined
  // With an owner column, the title only has room beside the category and date on wide screens.
  const extraFrom = showOwner ? 'xl:table-cell' : 'md:table-cell'

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-slate-200 bg-brand-50 text-heading">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              Title
            </th>
            {showOwner && (
              <th scope="col" className="hidden w-48 px-4 py-3 font-semibold md:table-cell">
                Requested by
              </th>
            )}
            <th scope="col" className="w-32 px-4 py-3 font-semibold">
              Status
            </th>
            <th scope="col" className="hidden w-28 px-4 py-3 font-semibold sm:table-cell">
              Priority
            </th>
            <th scope="col" className={`hidden w-32 px-4 py-3 font-semibold xl:w-40 ${extraFrom}`}>
              Category
            </th>
            <th scope="col" className={`hidden w-48 px-4 py-3 font-semibold ${extraFrom}`}>
              Created
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {requests.map((request) => (
            <tr key={request.id} className="relative cursor-pointer transition-colors hover:bg-brand-50">
              <td className="px-4 py-4">
                <Link
                  to={`/requests/${request.id}`}
                  state={state}
                  className="font-semibold break-words text-link after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-600"
                >
                  {request.title}
                </Link>
              </td>
              {showOwner && (
                <td className="hidden px-4 py-3 md:table-cell">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={request.owner.name} className="size-8 text-xs" />
                    <span className="min-w-0 break-words">{request.owner.name}</span>
                  </span>
                </td>
              )}
              <td className="px-4 py-4">
                <StatusBadge status={request.status} />
              </td>
              <td className="hidden px-4 py-3 sm:table-cell">
                <PriorityLabel priority={request.priority} />
              </td>
              <td className={`hidden px-4 py-3 break-words hyphens-auto ${extraFrom}`}>{categoryName(request.category)}</td>
              <td className={`hidden px-4 py-3 ${extraFrom}`}>
                <DateTime value={request.createdAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
