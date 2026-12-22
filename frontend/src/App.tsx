import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api/client'

export default function App() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<{ status: string }>('/health'),
  })

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="text-3xl font-bold text-slate-900">Service Request Management</h1>
      <p className="text-slate-600">Create, track and manage service requests in one place.</p>
      <p role="status" className="text-sm font-medium text-slate-700">
        {health.isPending && 'Connecting to the server…'}
        {health.isSuccess && 'Connected to the server'}
        {health.isError && 'The server is unavailable. Please try again later.'}
      </p>
    </main>
  )
}
