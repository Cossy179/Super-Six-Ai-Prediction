import type { Metadata } from 'next'
import Link from 'next/link'

import { api } from '@/lib/api'
import { PHASE_LABEL, roundSeason, roundTitle, ukDateTime } from '@/lib/format'

export const metadata: Metadata = { title: 'Past rounds' }

export default async function Rounds() {
  const rounds = (await api.rounds()) ?? []
  return (
    <div className="stack" style={{ ['--gap' as string]: '20px' }}>
      <header>
        <h1>Past rounds</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Every round that has been forecast, newest first. A locked forecast is kept exactly as
          it was before the deadline.
        </p>
      </header>
      <section className="card">
        {rounds.length === 0 ? (
          <p className="empty">No rounds have been stored yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Deadline (UK)</th>
                  <th>Stage</th>
                  <th>Forecast</th>
                </tr>
              </thead>
              <tbody>
                {rounds.map((r) => (
                  <tr key={r.round_id}>
                    <td>
                      <Link href={`/rounds/${r.round_id}`}>
                        <b>{roundTitle(r.round_id)}</b>
                      </Link>
                      <div className="muted small">{roundSeason(r.round_id) ?? r.round_id}</div>
                    </td>
                    <td>{ukDateTime(r.deadline_at)}</td>
                    <td>{PHASE_LABEL[r.phase]}</td>
                    <td>
                      {r.official_run_id === null ? (
                        <span className="muted">None yet</span>
                      ) : r.locked ? (
                        <span className="chip chip--ok">Locked</span>
                      ) : r.phase === 'upcoming' ? (
                        <span className="chip chip--warn">Can still change</span>
                      ) : (
                        <span className="chip">Not locked in time</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
