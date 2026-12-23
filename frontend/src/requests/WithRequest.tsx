import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '../api/client'
import { ButtonLink } from '../components/Button'
import { LoadError, Loading } from '../components/LoadState'
import { Page } from '../components/Page'
import { useRequest, type ServiceRequest } from './requests'

/** Loads the request named in the address, and handles loading, errors and unknown ids. */
export function WithRequest({ children }: { children: (request: ServiceRequest, id: string) => ReactNode }) {
  const { id = '' } = useParams()
  const { data: request, error, refetch, isFetching } = useRequest(id)

  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return (
      <Page title="Request not found">
        <p className="mb-4">It does not exist, or it belongs to someone else.</p>
        <ButtonLink to="/requests">See your requests</ButtonLink>
      </Page>
    )
  }
  if (request) return children(request, id)
  if (error) return <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
  return <Loading />
}
