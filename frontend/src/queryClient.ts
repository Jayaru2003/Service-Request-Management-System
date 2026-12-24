import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './api/client'
import { forgetUser, refreshUser } from './auth/useAuth'

export function createQueryClient(): QueryClient {
  // The session or role can change at any time, so any request may be the one that finds out.
  const onError = (error: Error) => {
    if (!(error instanceof ApiError)) return
    if (error.code === 'UNAUTHENTICATED') void forgetUser(client)
    if (error.code === 'FORBIDDEN') refreshUser(client)
  }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Repeating a request the server rejected gives the same answer.
        retry: (failures, error) =>
          failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  })
  return client
}
