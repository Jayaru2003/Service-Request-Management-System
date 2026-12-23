/** The desk bell and the product name. */
export function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="10" fill="#2b4bdb" />
        <path d="M14.500 9h3v3h-3z" fill="#fff" />
        <rect x="12.500" y="7" width="7" height="3" rx="1.500" fill="#fff" />
        <path d="M6.500 21a9.500 9.500 0 0 1 19 0z" fill="#ffc53d" />
        <rect x="5" y="21.500" width="22" height="3.500" rx="1.750" fill="#fff" />
      </svg>
      Service Requests
    </span>
  )
}
