/** The Golden Goal forecast: how likely each recorded minute is, with the pick marked. */
export function MinuteChart({
  distribution,
  pick,
  interval,
  actual,
}: {
  distribution: Record<string, number>
  pick: number
  interval: [number, number]
  actual: number | null
}) {
  const W = 470
  const H = 118
  const BASE = 92
  const STEP = 5
  const LEFT = 8
  const x = (minute: number) => LEFT + minute * STEP
  const points = Object.entries(distribution).map(([m, p]) => ({ minute: Number(m), p }))
  const max = Math.max(...points.map((d) => d.p), 1e-9)
  const [lo, hi] = interval
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Chance of each Golden Goal minute. The pick is minute ${pick}; four times in five the answer should fall between minute ${lo} and ${hi}.`}
    >
      <rect
        x={x(lo) - 1}
        y={6}
        width={x(hi) - x(lo) + STEP}
        height={BASE - 6}
        rx={4}
        style={{ fill: 'var(--accent-soft)' }}
      />
      {points.map(({ minute, p }) => {
        const h = Math.max((p / max) * (BASE - 14), 1)
        return (
          <rect
            key={minute}
            x={x(minute)}
            y={BASE - h}
            width={STEP - 1.4}
            height={h}
            rx={1.2}
            style={{ fill: minute === pick ? 'var(--ink)' : 'var(--accent)' }}
          />
        )
      })}
      {actual !== null && (
        <g>
          <line
            x1={x(actual) + 1.8}
            x2={x(actual) + 1.8}
            y1={2}
            y2={BASE}
            strokeWidth={1.6}
            strokeDasharray="3 3"
            style={{ stroke: 'var(--jackpot)' }}
          />
        </g>
      )}
      <line x1={LEFT} x2={W - 4} y1={BASE + 0.5} y2={BASE + 0.5} style={{ stroke: 'var(--line)' }} />
      {[1, 15, 30, 45, 60, 75, 90].map((m) => (
        <text
          key={m}
          x={x(m) + 1.8}
          y={H - 8}
          textAnchor="middle"
          fontSize={11}
          style={{ fill: 'var(--muted)' }}
        >
          {m}
        </text>
      ))}
    </svg>
  )
}
