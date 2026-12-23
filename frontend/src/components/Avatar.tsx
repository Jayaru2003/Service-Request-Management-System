const COLORS = ['bg-sun', 'bg-mist', 'bg-mint', 'bg-[#ffd0c7]']

/** Initials on a colour that stays the same for each person. Decorative, so show the name next to it. */
export function Avatar({ name, className = 'size-9 text-sm' }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/)
  const initials = [words[0], ...words.slice(1).slice(-1)].map((word) => Array.from(word)[0]).join('')
  const color = COLORS[Array.from(name).reduce((sum, letter) => sum + letter.codePointAt(0)!, 0) % COLORS.length]
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-ink uppercase ${color} ${className}`}
    >
      {initials}
    </span>
  )
}
