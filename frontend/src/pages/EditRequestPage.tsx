import { useNavigate } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { ButtonLink } from '../components/Button'
import { Page } from '../components/Page'
import { RequestForm } from '../requests/RequestForm'
import { useEditRequest, type ServiceRequest } from '../requests/requests'
import { canEdit } from '../requests/rules'
import { WithRequest } from '../requests/WithRequest'

export function EditRequestPage() {
  const { data: user } = useCurrentUser()

  return (
    <WithRequest>
      {(request, id) =>
        user && canEdit(request, user) ? (
          <EditForm request={request} id={id} />
        ) : (
          <Page title="This request cannot be edited">
            <p className="mb-4">Only its owner can edit it, and only while it is pending.</p>
            <ButtonLink to={`/requests/${id}`}>View the request</ButtonLink>
          </Page>
        )
      }
    </WithRequest>
  )
}

function EditForm({ request, id }: { request: ServiceRequest; id: string }) {
  const edit = useEditRequest(id)
  const navigate = useNavigate()

  return (
    <Page title="Edit request">
      <RequestForm
        initial={request}
        submitLabel="Save changes"
        cancelTo={`/requests/${id}`}
        isSaving={edit.isPending}
        onSubmit={(details, { onError }) =>
          edit.mutate(details, {
            onSuccess: () =>
              navigate(`/requests/${id}`, { replace: true, state: { notice: 'Your changes were saved.' } }),
            onError,
          })
        }
      />
    </Page>
  )
}
