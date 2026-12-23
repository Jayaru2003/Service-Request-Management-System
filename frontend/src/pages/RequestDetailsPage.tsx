import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { ButtonLink } from '../components/Button'
import { Page } from '../components/Page'
import { CancelRequest } from '../requests/CancelRequest'
import { DateTime } from '../requests/DateTime'
import { CATEGORIES, PRIORITIES, type RequestPageState } from '../requests/requests'
import { canCancel, canEdit } from '../requests/rules'
import { StatusBadge } from '../requests/StatusBadge'
import { WithRequest } from '../requests/WithRequest'

export function RequestDetailsPage() {
  const { data: user } = useCurrentUser()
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
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <dl className="grid gap-5 text-sm sm:grid-cols-3">
                <Detail label="Status">
                  <StatusBadge status={request.status} />
                </Detail>
                <Detail label="Priority">{PRIORITIES[request.priority]}</Detail>
                <Detail label="Category">{CATEGORIES[request.category]}</Detail>
                <Detail label="Requested by">{request.owner.name}</Detail>
                <Detail label="Created">
                  <DateTime value={request.createdAt} />
                </Detail>
                <Detail label="Last updated">
                  <DateTime value={request.updatedAt} />
                </Detail>
              </dl>
              <h2 className="mt-6 text-sm font-medium text-slate-600">Description</h2>
              <p className="mt-1 break-words whitespace-pre-wrap text-slate-900">{request.description}</p>
            </div>
            {canCancel(request) && <CancelRequest id={id} />}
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
      <dd className="mt-1 break-words text-slate-900">{children}</dd>
    </div>
  )
}
