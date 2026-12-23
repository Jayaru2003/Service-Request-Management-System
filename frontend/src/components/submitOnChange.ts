export function submitOnChange(event: { currentTarget: HTMLSelectElement }) {
  event.currentTarget.form?.requestSubmit()
}
