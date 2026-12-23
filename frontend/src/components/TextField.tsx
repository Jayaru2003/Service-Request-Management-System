import { useId, type ComponentProps } from 'react'

type TextFieldProps = ComponentProps<'input'> & { label: string; hint?: string; error?: string }

/** A labelled input whose hint and error are read out by screen readers. */
export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId()
  const message = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        className={`mt-1 block w-full rounded-md border bg-white px-3 py-2 text-slate-900 focus:outline-2 focus:outline-indigo-600 ${error ? 'border-red-500' : 'border-slate-300'}`}
        {...props}
      />
      {message && (
        <p id={`${id}-message`} className={`mt-1 text-sm ${error ? 'text-red-700' : 'text-slate-600'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
