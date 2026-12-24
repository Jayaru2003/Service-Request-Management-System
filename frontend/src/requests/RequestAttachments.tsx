import { useState } from 'react'
import type { User } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { ConfirmAction } from '../components/ConfirmAction'
import { FileField } from '../components/fields'
import { focusContent } from '../components/focus'
import { Icon } from '../components/Icon'
import { LoadError, Loading } from '../components/LoadState'
import {
  FILE_HINT,
  FILE_TYPES,
  MAX_FILES,
  fileUrl,
  formatSize,
  isViewable,
  useAddFiles,
  useAttachments,
  useRemoveFile,
  type Attachment,
} from './attachments'
import type { ServiceRequest } from './requests'
import { canAddFiles, canEdit } from './rules'

const LINK =
  'inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-brand-600'

/** Everyone who can see the request can view and download its files. Only the owner can change them. */
export function RequestAttachments({ request, id, user }: { request: ServiceRequest; id: string; user: User }) {
  const { data: files, error, refetch, isFetching } = useAttachments(id)
  const add = useAddFiles()
  const remove = useRemoveFile(id)
  const [outcome, setOutcome] = useState<{ kind: 'success' | 'error'; text: string }>()
  const isPending = add.isPending || remove.isPending

  const report = (text: string) => ({
    onSuccess: () => setOutcome({ kind: 'success', text }),
    onError: (error: Error) => setOutcome({ kind: 'error', text: error.message }),
  })
  const addFiles = (chosen: File[]) => {
    if (chosen.length === 0) return
    setOutcome(undefined)
    focusContent()
    add.mutate(
      { id, files: chosen },
      report(chosen.length === 1 ? `${chosen[0].name} was added.` : `${chosen.length} files were added.`),
    )
  }
  const removeFile = (file: Attachment) => {
    setOutcome(undefined)
    remove.mutate(file, report(`${file.name} was removed.`))
  }

  return (
    <section className="space-y-4">
      <h2 id="files" className="text-xl font-bold tracking-tight text-heading">
        Files
      </h2>
      {outcome && <Alert kind={outcome.kind}>{outcome.text}</Alert>}
      {files ? (
        <>
          {files.length === 0 ? (
            <p>No files are attached.</p>
          ) : (
            <ul
              aria-labelledby="files"
              className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface text-sm"
            >
              {files.map((file) => (
                <li key={file.id} aria-label={file.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Icon name="file" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words text-heading">{file.name}</span>
                    {formatSize(file.size)}
                  </span>
                  {isViewable(file) && (
                    <a
                      href={`/api${fileUrl(id, file)}?view=true`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`View ${file.name} (opens in a new tab)`}
                      className={LINK}
                    >
                      View
                    </a>
                  )}
                  <a
                    href={`/api${fileUrl(id, file)}`}
                    download={file.name}
                    aria-label={`Download ${file.name}`}
                    className={LINK}
                  >
                    Download
                  </a>
                  {canEdit(request, user) && (
                    <ConfirmAction
                      label="Remove"
                      question={`Remove ${file.name}? You cannot undo this.`}
                      confirmLabel="Yes, remove it"
                      dismissLabel="Keep it"
                      isDangerous
                      disabled={isPending}
                      onConfirm={() => removeFile(file)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          {canAddFiles(request, user) &&
            (files.length < MAX_FILES ? (
              <FileField
                label="Add files"
                hint={add.isPending ? 'Uploading…' : FILE_HINT}
                accept={FILE_TYPES}
                multiple
                disabled={isPending}
                onChange={(event) => {
                  addFiles(Array.from(event.target.files ?? []))
                  event.target.value = '' // Otherwise choosing the same file again does nothing
                }}
              />
            ) : (
              <p className="text-sm">This request has the maximum of {MAX_FILES} files.</p>
            ))}
        </>
      ) : error ? (
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <Loading />
      )}
    </section>
  )
}
