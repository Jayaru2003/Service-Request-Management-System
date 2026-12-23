import { useNavigate } from 'react-router'
import { Page } from '../components/Page'
import { RequestForm } from '../requests/RequestForm'
import { useCreateRequest } from '../requests/requests'

export function NewRequestPage() {
  const create = useCreateRequest()
  const navigate = useNavigate()

  return (
    <Page title="New request">
      <RequestForm
        submitLabel="Create request"
        cancelTo="/requests"
        isSaving={create.isPending}
        onSubmit={(details, { onError }) =>
          create.mutate(details, {
            onSuccess: ({ id }) =>
              navigate(`/requests/${id}`, { replace: true, state: { notice: 'Your request was created.' } }),
            onError,
          })
        }
      />
    </Page>
  )
}
