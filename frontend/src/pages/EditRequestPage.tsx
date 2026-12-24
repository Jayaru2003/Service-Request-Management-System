import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { Button, ButtonLink } from '../components/Button'
import { focusContent } from '../components/focus'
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
  // The request is loaded again in the background, but the form keeps the text it was opened with.
  const [opened, setOpened] = useState(request)
  const [revision, setRevision] = useState(request.revision)
  // Our own save also raises the revision, so this waits until it has failed.
  const isOutdated = request.revision !== revision && !edit.isPending && !edit.isSuccess
  const wasRefused = edit.error instanceof ApiError && edit.error.code === 'OUTDATED_EDIT'

  return (
    <Page title="Edit request">
      <div className="space-y-6">
        {(isOutdated || wasRefused) && (
          <div className="max-w-2xl space-y-3">
            <Alert>
              This request was changed after you opened it, perhaps in another tab. Your changes are not saved yet.
            </Alert>
            {isOutdated && (
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    focusContent()
                    edit.reset()
                    setOpened(request)
                    setRevision(request.revision)
                  }}
                >
                  Load the newer version
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    focusContent()
                    edit.reset()
                    setRevision(request.revision)
                  }}
                >
                  Keep my changes
                </Button>
              </div>
            )}
          </div>
        )}
        <RequestForm
          key={opened.revision} // Starts again with the newer text
          initial={opened}
          submitLabel="Save changes"
          cancelTo={`/requests/${id}`}
          isSaving={edit.isPending}
          onSubmit={(details, { onError }) =>
            edit.mutate(
              { ...details, revision },
              {
                onSuccess: () =>
                  navigate(`/requests/${id}`, { replace: true, state: { notice: 'Your changes were saved.' } }),
                onError: (error) => {
                  // Explained above the form instead.
                  if (!(error instanceof ApiError && error.code === 'OUTDATED_EDIT')) onError(error)
                },
              },
            )
          }
        />
      </div>
    </Page>
  )
}
