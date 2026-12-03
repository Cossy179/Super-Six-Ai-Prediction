import { Flash } from '@/components/Flash'
import { RoundView, type View } from '@/components/RoundView'
import { api } from '@/lib/api'
import { first } from '@/lib/format'
import { adminToken } from '@/lib/session'
import type { Round } from '@/lib/types'

export type SearchParams = Promise<Record<string, string | string[] | undefined>>

const RUN_ID = /^run-[0-9a-f]{16}$/

/** A round with its forecast. `?mode=` picks the view and `?run=` an earlier forecast. */
export async function RoundPage({
  round,
  searchParams,
  basePath,
  lead,
}: {
  round: Round
  searchParams: SearchParams
  basePath: string
  lead?: React.ReactNode
}) {
  const sp = await searchParams
  const mode = first(sp.mode)
  const view: View = mode === 'jackpot' || mode === 'compare' ? mode : 'points'
  const run = first(sp.run)
  const [predictions, token] = await Promise.all([
    api.predictions(round.round_id, run && RUN_ID.test(run) ? run : undefined),
    adminToken(),
  ])
  return (
    <>
      <Flash notice={first(sp.notice)} error={first(sp.error)} />
      {lead}
      <RoundView
        round={round}
        predictions={predictions}
        view={view}
        basePath={basePath}
        isAdmin={token !== null}
        serverNow={new Date().toISOString()}
      />
    </>
  )
}
