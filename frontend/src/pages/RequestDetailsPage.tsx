import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { useCategoryName } from '../categories/categories'
import { Alert } from '../components/Alert'
import { ButtonLink } from '../components/Button'
import { DateTime } from '../components/DateTime'
import { Page } from '../components/Page'
import type { RequestPageState } from '../requests/requests'
import { PriorityLabel } from '../requests/PriorityLabel'
import { canEdit } from '../requests/rules'
import { RequestAttachments } from '../requests/RequestAttachments'
import { RequestComments } from '../requests/RequestComments'
import { RequestHistory } from '../requests/RequestHistory'
import { StatusActions } from '../requests/StatusActions'
import { StatusBadge } from '../requests/StatusBadge'
import { WithRequest } from '../requests/WithRequest'

export function RequestDetailsPage() {
  const { data: user } = useCurrentUser()
  const categoryName = useCategoryName()
  const { notice, problem } = (useLocation().state as RequestPageState | null) ?? {}

  return (
    <WithRequest>
      {(request, id) => (
        <Page
          title={request.title}
          actions={user && canEdit(request, user) && <ButtonLink to={`/requests/${id}/edit`}>Edit</ButtonLink>}
        >
          <div className="space-y-6">
            {problem && <Alert>{problem}</Alert>}
            {notice && <Alert kind="success">{notice}</Alert>}
            <div className="rounded-2xl border border-slate-200 bg-surface p-6">
              <dl className="grid gap-5 text-sm sm:grid-cols-3">
                <Detail label="Status">
                  <StatusBadge status={request.status} />
                </Detail>
                <Detail label="Priority">
                  <PriorityLabel priority={request.priority} />
                </Detail>
                <Detail label="Category">{categoryName(request.category)}</Detail>
                <Detail label="Requested by">
                  {request.owner.name}
                  {user?.role === 'ADMIN' && <span className="block text-slate-600">{request.owner.email}</span>}
                </Detail>
                <Detail label="Created">
                  <DateTime value={request.createdAt} />
                </Detail>
                <Detail label="Last updated">
                  <DateTime value={request.updatedAt} />
                </Detail>
              </dl>
              <h2 className="mt-6 border-t border-dashed border-slate-300 pt-6 text-sm font-medium text-slate-600">Description</h2>
              <p className="mt-1 break-words whitespace-pre-wrap text-heading">{request.description}</p>
            </div>
            {user && <StatusActions request={request} id={id} user={user} />}
            {user && <RequestAttachments request={request} id={id} user={user} />}
            <RequestComments id={id} />
            <RequestHistory request={request} id={id} />
          </div>
        </Page>
      )}
    </WithRequest>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="font-medium text-slate-600">{label}</dt>
      <dd className="mt-1 break-words text-heading">{children}</dd>
    </div>
  )
}
