import { Link } from 'react-router'
import { DateTime } from './DateTime'
import { CATEGORIES, PRIORITIES, type ServiceRequest } from './requests'
import { StatusBadge } from './StatusBadge'

/** Less important columns are hidden on narrow screens. The details page shows everything. */
export function RequestTable({ requests }: { requests: ServiceRequest[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Title
            </th>
            <th scope="col" className="w-32 px-4 py-3 font-medium">
              Status
            </th>
            <th scope="col" className="hidden w-28 px-4 py-3 font-medium sm:table-cell">
              Priority
            </th>
            <th scope="col" className="hidden w-32 px-4 py-3 font-medium md:table-cell">
              Category
            </th>
            <th scope="col" className="hidden w-48 px-4 py-3 font-medium md:table-cell">
              Created
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {requests.map((request) => (
            <tr key={request.id}>
              <td className="px-4 py-3">
                <Link
                  to={`/requests/${request.id}`}
                  className="font-medium break-words text-indigo-700 hover:underline"
                >
                  {request.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={request.status} />
              </td>
              <td className="hidden px-4 py-3 sm:table-cell">{PRIORITIES[request.priority]}</td>
              <td className="hidden px-4 py-3 md:table-cell">{CATEGORIES[request.category]}</td>
              <td className="hidden px-4 py-3 md:table-cell">
                <DateTime value={request.createdAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
