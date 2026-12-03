import Link from 'next/link'

import { RoundPage, type SearchParams } from '@/components/RoundPage'
import { api } from '@/lib/api'

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const round = await api.currentRound()
  if (!round) {
    return (
      <section className="card empty">
        <h1>No rounds yet</h1>
        <p style={{ marginTop: 10 }}>
          Once a round&apos;s six fixtures are known, they appear here with the recommended scores.
        </p>
        <p style={{ marginTop: 14 }}>
          <Link className="btn btn--primary" href="/admin">
            Add this week&apos;s round
          </Link>
        </p>
      </section>
    )
  }
  const lead =
    round.phase === 'upcoming' ? null : (
      <p className="banner" style={{ marginBottom: 20 }}>
        The next round&apos;s fixtures are not known yet. This is the most recent round.{' '}
        <Link href="/admin">Add the next round</Link> when the six matches appear in the app.
      </p>
    )
  return <RoundPage round={round} searchParams={searchParams} basePath="/" lead={lead} />
}
