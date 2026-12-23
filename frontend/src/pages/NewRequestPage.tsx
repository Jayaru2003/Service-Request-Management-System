import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Page } from '../components/Page'
import { useAddFiles } from '../requests/attachments'
import { ChosenFiles } from '../requests/ChosenFiles'
import { RequestForm } from '../requests/RequestForm'
import { useCreateRequest, type RequestPageState } from '../requests/requests'

export function NewRequestPage() {
  const create = useCreateRequest()
  const addFiles = useAddFiles()
  const navigate = useNavigate()
  const [files, setFiles] = useState<File[]>([])
  const isSaving = create.isPending || addFiles.isPending

  /** The request exists by now, so a file that fails is reported on its page, where it can be added again. */
  const finish = async (id: string) => {
    const state: RequestPageState = { notice: 'Your request was created.' }
    if (files.length > 0) {
      try {
        await addFiles.mutateAsync({ id, files })
      } catch (error) {
        state.problem = `${(error as Error).message} Check the files below, and add any that are missing.`
      }
    }
    await navigate(`/requests/${id}`, { replace: true, state })
  }

  return (
    <Page title="New request">
      <RequestForm
        submitLabel="Create request"
        cancelTo="/requests"
        isSaving={isSaving}
        onSubmit={(details, { onError }) =>
          create.mutate(details, { onSuccess: ({ id }) => finish(String(id)), onError })
        }
      >
        <ChosenFiles files={files} disabled={isSaving} onChange={setFiles} />
      </RequestForm>
    </Page>
  )
}
