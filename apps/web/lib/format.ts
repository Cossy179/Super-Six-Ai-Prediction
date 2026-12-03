// Display helpers. Times are shown in UK time, because Super 6 deadlines are UK kick-offs.

const UK = 'Europe/London'

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: UK,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dateOnly = new Intl.DateTimeFormat('en-GB', {
  timeZone: UK,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const dayTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: UK,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "Sat 7 Nov, 15:00" */
export const ukDateTime = (iso: string) => dateTime.format(new Date(iso))
/** "7 Nov 2026" */
export const ukDate = (iso: string) => dateOnly.format(new Date(iso))
/** "Sat 15:00" */
export const ukDayTime = (iso: string) => dayTime.format(new Date(iso))

export const pct = (p: number, digits = 1) => `${(100 * p).toFixed(digits)}%`
export const num = (x: number, digits = 2) => x.toFixed(digits)
export const score = (home: number, away: number) => `${home}–${away}`

/** "super6-2026-27-round-16" → "Round 16"; anything else is shown as it is. */
export function roundTitle(id: string): string {
  const m = /round-0*(\d+)$/.exec(id)
  return m ? `Round ${m[1]}` : id
}

/** "super6-2026-27-round-16" → "2026/27 season" */
export function roundSeason(id: string): string | null {
  const m = /^super6-(\d{4})-(\d{2})-/.exec(id)
  return m ? `${m[1]}/${m[2]} season` : null
}

/** "1 in 495,000" for a small probability. */
export function oneIn(p: number): string {
  if (!(p > 0)) return 'effectively zero'
  const n = 1 / p
  const rounded = n >= 1000 ? Math.round(n / 1000) * 1000 : Math.round(n)
  return `1 in ${rounded.toLocaleString('en-GB')}`
}

export const PHASE_LABEL = {
  upcoming: 'Upcoming',
  in_play: 'In play',
  awaiting_results: 'Awaiting results',
  settled: 'Settled',
} as const

/** A forecast run's stored status, in words. */
export const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  VALIDATED: 'Checked, not published',
  PUBLISHED: 'Published, not locked',
  LOCKED: 'Locked',
  SETTLED: 'Locked and scored',
  BLOCKED: 'Blocked: do not use',
}

/** How the time of a set of odds is known, in words. */
export const ODDS_BASIS_LABEL: Record<string, string> = {
  observed: 'Downloaded by this system',
  inferred: "Inferred from the provider's schedule",
  kickoff: 'Closing odds (at kick-off)',
  declared: 'Entered in the round file',
  unknown: 'Unknown',
}

export function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
