import type { ReactNode } from 'react'

/** A service desk bell with request tickets flying out of it. Purely decorative. */
export function BellScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 350" className={className} aria-hidden="true">
      <Ticket x={20} y={96} turn={-14} color="#fff">
        <path d="M20 26h52M20 42h34" stroke="#9db8ff" strokeWidth="7" strokeLinecap="round" />
      </Ticket>
      <Ticket x={176} y={8} turn={5} color="#b9ecd3">
        <path d="m28 36 13 13 25-29" fill="none" stroke="#14694a" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </Ticket>
      <Ticket x={338} y={82} turn={16} color="#f2553d">
        <path d="M46 16v21m0 14v1" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      </Ticket>

      <g fill="none" stroke="#16204a" strokeWidth="7" strokeLinecap="round">
        <path d="M112 206q6-22 20-38M368 206q-6-22-20-38" />
      </g>

      <ellipse cx="246" cy="322" rx="172" ry="13" fill="#16204a" opacity=".16" />
      <g className="origin-[50%_88%] motion-safe:animate-ring">
        <path d="M230 128h20v30h-20z" fill="#16204a" />
        <rect x="208" y="112" width="64" height="22" rx="11" fill="#2b4bdb" />
        <path d="M128 276a112 122 0 0 1 224 0z" fill="#ffc53d" />
        <path d="M250 154a112 122 0 0 1 102 122h-52c2-54-14-98-50-122z" fill="#f0a31c" />
        <path d="M154 248q10-46 48-66" fill="none" stroke="#fff3cf" strokeWidth="11" strokeLinecap="round" />
      </g>
      <rect x="104" y="274" width="272" height="42" rx="21" fill="#16204a" />
      <path d="M128 288h92" stroke="#5a6bb0" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

type TicketProps = { x: number; y: number; turn: number; color: string; children: ReactNode }

function Ticket({ x, y, turn, color, children }: TicketProps) {
  const shape = 'M10 0h104a10 10 0 0 1 10 10v14a10 10 0 0 0 0 20v14a10 10 0 0 1-10 10H10A10 10 0 0 1 0 58V44a10 10 0 0 0 0-20V10A10 10 0 0 1 10 0z'
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn} 62 34)`}>
      <path d={shape} transform="translate(5 7)" fill="#16204a" opacity=".14" />
      <path d={shape} fill={color} />
      <path d="M94 8v52" stroke="#16204a" strokeOpacity=".3" strokeWidth="3" strokeDasharray="5 6" />
      {children}
    </g>
  )
}
