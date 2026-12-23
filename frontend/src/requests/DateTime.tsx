const FORMAT = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

/** Shows an API timestamp in the reader's own time zone. */
export function DateTime({ value }: { value: string }) {
  return <time dateTime={value}>{FORMAT.format(new Date(value))}</time>
}
