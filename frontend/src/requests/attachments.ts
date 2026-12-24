import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../api/client'
import { REQUESTS_KEY, requestPath } from './requests'

// The same limits as the backend.
export const MAX_FILES = 5
export const FILE_TYPES = '.png,.jpg,.jpeg,.pdf,.docx,.xlsx,.txt,.log'
export const FILE_HINT = `PNG, JPG, PDF, DOCX, XLSX, TXT or LOG, up to 5 MB each. At most ${MAX_FILES} files.`
const MAX_BYTES = 5 * 1024 * 1024

export type Attachment = { id: number; name: string; contentType: string; size: number; createdAt: string }

/** The files of a request, oldest first. */
export function useAttachments(id: string) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'attachments', id],
    queryFn: () => apiFetch<Attachment[]>(`${requestPath(id)}/attachments`),
  })
}

/** Uploads the files one by one, and stops at the first that fails. */
export function useAddFiles() {
  return useFileMutation(async ({ id, files }: { id: string; files: File[] }) => {
    for (const file of files) {
      try {
        await upload(id, file)
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        throw new ApiError(error.status, { code: error.code, message: `${file.name} was not added. ${error.message}` })
      }
    }
  })
}

export function useRemoveFile(id: string) {
  return useFileMutation((file: Attachment) => apiFetch<void>(fileUrl(id, file), { method: 'DELETE' }))
}

/** Relative to /api, as apiFetch expects. */
export function fileUrl(id: string, file: Attachment) {
  return `${requestPath(id)}/attachments/${file.id}`
}

/** Whether browsers can show the file. The backend sends every other type as a download. */
export function isViewable({ contentType }: Attachment) {
  return ['image/png', 'image/jpeg', 'application/pdf', 'text/plain'].includes(contentType)
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Checked before uploading, so nobody waits for a long upload that cannot succeed. */
export function isTooLarge(file: File) {
  return file.size > MAX_BYTES
}

function upload(id: string, file: File) {
  if (isTooLarge(file)) {
    throw new ApiError(413, { code: 'FILE_TOO_LARGE', message: 'A file can be at most 5 MB.' })
  }
  const body = new FormData()
  body.append('file', file)
  return apiFetch<Attachment>(`${requestPath(id)}/attachments`, { method: 'POST', body })
}

/** Reloads after failures too: some files may have been added, or the request may have moved on. */
function useFileMutation<Input>(mutationFn: (input: Input) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => client.invalidateQueries({ queryKey: REQUESTS_KEY }),
  })
}
