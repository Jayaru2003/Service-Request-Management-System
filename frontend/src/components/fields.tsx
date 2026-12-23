import { useId, useState, type ComponentProps, type ReactNode } from 'react'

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
      <label htmlFor={id} className="block text-sm font-semibold text-heading">
        {label}
      </label>
      {children({
        id,
        className: `mt-1 block w-full min-h-11 rounded-xl border bg-surface px-3.5 py-2 text-heading focus:outline-2 focus:outline-brand-600 ${error ? 'border-red-500' : 'border-slate-500'}`,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={`mt-1 text-sm ${error ? 'text-red-800' : 'text-slate-600'}`}>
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

export function FileField({ label, hint, error, ...props }: FieldProps & Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ className, ...control }) => (
        <input
          {...control}
          {...props}
          type="file"
          className={`${className} cursor-pointer text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:bg-brand-100 file:px-3 file:py-1 file:font-semibold file:text-link disabled:cursor-not-allowed disabled:opacity-60`}
        />
      )}
    </Field>
  )
}

/** A password that can be shown, to check it for typing mistakes. */
export function PasswordField({ label, hint, error, ...props }: FieldProps & Omit<ComponentProps<'input'>, 'type'>) {
  const [isShown, setIsShown] = useState(false)
  return (
    <Field label={label} hint={hint} error={error}>
      {({ className, ...control }) => (
        <div className="relative">
          <input {...control} className={`${className} pr-18`} {...props} type={isShown ? 'text' : 'password'} />
          <button
            type="button"
            aria-label={`${isShown ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            onClick={() => setIsShown(!isShown)}
            className="absolute inset-y-1 right-1 cursor-pointer rounded-lg px-3 text-sm font-semibold text-link hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {isShown ? 'Hide' : 'Show'}
          </button>
        </div>
      )}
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
