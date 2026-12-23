import { useState } from 'react'
import { Button } from '../components/Button'
import { FileField } from '../components/fields'
import { focusContent } from '../components/focus'
import { Icon } from '../components/Icon'
import { FILE_HINT, FILE_TYPES, MAX_FILES, formatSize, isTooLarge } from './attachments'

type ChosenFilesProps = { files: File[]; disabled: boolean; onChange: (files: File[]) => void }

/** Collects files for a request that does not exist yet. Nothing is uploaded here. */
export function ChosenFiles({ files, disabled, onChange }: ChosenFilesProps) {
  const [error, setError] = useState<string>()

  const add = (chosen: File[]) => {
    const tooLarge = chosen.find(isTooLarge)
    if (tooLarge) return setError(`${tooLarge.name} is larger than 5 MB.`)
    if (files.length + chosen.length > MAX_FILES) return setError(`A request can have at most ${MAX_FILES} files.`)
    setError(undefined)
    onChange([...files, ...chosen])
  }

  return (
    <div className="space-y-3">
      <FileField
        label="Files (optional)"
        hint={FILE_HINT}
        error={error}
        accept={FILE_TYPES}
        multiple
        disabled={disabled}
        onChange={(event) => {
          add(Array.from(event.target.files ?? []))
          event.target.value = '' // The list below shows what was chosen
        }}
      />
      {files.length > 0 && (
        <ul aria-label="Chosen files" className="divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm">
          {files.map((file, index) => (
            <li key={index} className="flex items-center gap-3 px-4 py-2">
              <Icon name="file" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words text-heading">{file.name}</span>
                {formatSize(file.size)}
              </span>
              <Button
                variant="secondary"
                aria-label={`Remove ${file.name}`}
                disabled={disabled}
                onClick={() => {
                  focusContent()
                  setError(undefined)
                  onChange(files.filter((other) => other !== file))
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
