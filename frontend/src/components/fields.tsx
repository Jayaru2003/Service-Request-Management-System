import { useId, type ComponentProps, type ReactNode } from 'react'

type FieldProps = { label: string; hint?: string; error?: string }

type ControlProps = {
  id: string
  className: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}

/** The label, hint and error around a control, connected so screen readers announce them. */
function Field({ label, hint, error, children }: FieldProps & { children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const message = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children({
        id,
        className: `mt-1 block w-full rounded-md border bg-white px-3 py-2 text-slate-900 focus:outline-2 focus:outline-indigo-600 ${error ? 'border-red-500' : 'border-slate-300'}`,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={`mt-1 text-sm ${error ? 'text-red-700' : 'text-slate-600'}`}>
          {message}
        </p>
      )}
    </div>
  )
}

export function TextField({ label, hint, error, ...props }: FieldProps & ComponentProps<'input'>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <input {...control} {...props} />}
    </Field>
  )
}

export function TextAreaField({ label, hint, error, ...props }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <textarea {...control} {...props} />}
    </Field>
  )
}

type SelectFieldProps = FieldProps &
  ComponentProps<'select'> & {
    /** Values and their labels. */
    options: Record<string, string>
    /** The first option, which means "nothing chosen". */
    emptyLabel?: string
  }

export function SelectField({ label, hint, error, options, emptyLabel, ...props }: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <select {...control} {...props}>
          {emptyLabel && <option value="">{emptyLabel}</option>}
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
