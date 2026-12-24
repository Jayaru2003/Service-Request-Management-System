import type { ReactNode } from 'react'
import { useCategoryName } from '../categories/categories'
import { DateTime } from '../components/DateTime'
import { LoadError, Loading } from '../components/LoadState'
import {
  PRIORITIES,
  useEdits,
  useHistory,
  type Priority,
  type RequestEdit,
  type ServiceRequest,
  type StatusChange,
} from './requests'
import { StatusBadge } from './StatusBadge'

/** Who changed the status or the content and when, oldest first. */
export function RequestHistory({ request, id }: { request: ServiceRequest; id: string }) {
  const history = useHistory(id)
  const edits = useEdits(id)
  const error = history.error ?? edits.error

  return (
    <section>
      <h2 id="history" className="mb-3 text-xl font-bold tracking-tight text-heading">
        History
      </h2>
      {history.data && edits.data ? (
        <Steps request={request} changes={history.data} edits={edits.data} />
      ) : error ? (
        <LoadError
          error={error}
          onRetry={() => {
            if (history.error) void history.refetch()
            if (edits.error) void edits.refetch()
          }}
          isRetrying={history.isFetching || edits.isFetching}
        />
      ) : (
        <Loading />
      )}
    </section>
  )
}

type StepsProps = { request: ServiceRequest; changes: StatusChange[]; edits: RequestEdit[] }

function Steps({ request, changes, edits }: StepsProps) {
  // Requests from before history was recorded can start in the middle of the workflow.
  const firstKnownStatus = changes[0]?.from ?? request.status
  const steps = [
    ...edits.map((edit) => ({ key: `edit-${edit.id}`, at: edit.changedAt, content: <Edit edit={edit} /> })),
    ...changes.map((change) => ({
      key: `status-${change.id}`,
      at: change.changedAt,
      content: <Change change={change} />,
    })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

  return (
    <ol aria-labelledby="history" className="space-y-4 border-l-2 border-brand-100 pl-5 text-sm">
      <Step at={request.createdAt}>
        <Strong>Request created</Strong> by {request.owner.name}
      </Step>
      {firstKnownStatus !== 'PENDING' && <li>Earlier status changes were not recorded.</li>}
      {steps.map(({ key, at, content }) => (
        <Step key={key} at={at}>
          {content}
        </Step>
      ))}
    </ol>
  )
}

function Change({ change }: { change: StatusChange }) {
  return (
    <>
      <StatusBadge status={change.to} /> by {change.changedBy}
      {change.message && <Quote>{change.message}</Quote>}
    </>
  )
}

function Edit({ edit: { field, from, to, changedBy } }: { edit: RequestEdit }) {
  const categoryName = useCategoryName()
  if (field === 'FILE') {
    return (
      <>
        <Strong>{to ? 'File added' : 'File removed'}</Strong> by {changedBy}: {to ?? from}
      </>
    )
  }
  if (field === 'DESCRIPTION') {
    return (
      <>
        <Strong>Description changed</Strong> by {changedBy}
        <details className="mt-1">
          <summary className="cursor-pointer font-medium text-link">Show the previous description</summary>
          <Quote>{from}</Quote>
        </details>
      </>
    )
  }
  // Categories and priorities are stored as API values.
  const readable = (value: string | null) => {
    if (field === 'CATEGORY') return categoryName(value as string)
    if (field === 'PRIORITY') return PRIORITIES[value as Priority]
    return value
  }
  const name = { TITLE: 'Title', CATEGORY: 'Category', PRIORITY: 'Priority' }[field]
  return (
    <>
      <Strong>{name} changed</Strong> by {changedBy}: {readable(from)} → {readable(to)}
    </>
  )
}

function Strong({ children }: { children: ReactNode }) {
  return <span className="font-medium text-heading">{children}</span>
}

function Quote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 whitespace-pre-wrap text-heading">
      {children}
    </p>
  )
}

function Step({ at, children }: { at: string; children: ReactNode }) {
  return (
    <li className="break-words">
      {children}
      <span className="mt-1 block text-slate-600">
        <DateTime value={at} />
      </span>
    </li>
  )
}
