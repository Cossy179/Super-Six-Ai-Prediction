import type { Metadata } from 'next'

import { Flash } from '@/components/Flash'
import { api } from '@/lib/api'
import { first } from '@/lib/format'
import { adminToken } from '@/lib/session'

import { importRound, signIn, signOut } from './actions'

export const metadata: Metadata = { title: 'Admin' }

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const [token, health] = await Promise.all([adminToken(), api.health()])
  const enabled = health?.admin_enabled ?? false

  return (
    <div className="stack" style={{ ['--gap' as string]: '20px', maxWidth: 680 }}>
      <header>
        <h1>Admin</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Add a round, then confirm, lock and score it from the round&apos;s page.
        </p>
      </header>
      <Flash notice={first(sp.notice)} error={first(sp.error)} />

      {!enabled ? (
        <p className="banner banner--warn">
          <b>Admin is switched off on the server.</b> Set <code>SUPER6_ADMIN_TOKEN</code> where the
          API runs (<code>super6 admin-token</code> makes one), then restart it.
        </p>
      ) : token === null ? (
        <section className="card">
          <h2>Sign in</h2>
          <form action={signIn}>
            <div className="field">
              <label htmlFor="token">Admin token</label>
              <input id="token" name="token" type="password" autoComplete="current-password" required />
            </div>
            <p className="muted small" style={{ margin: '8px 0 14px' }}>
              The value of <code>SUPER6_ADMIN_TOKEN</code> on the server. It is kept in a cookie
              this page&apos;s scripts cannot read, for eight hours.
            </p>
            <button className="btn btn--primary">Sign in</button>
          </form>
        </section>
      ) : (
        <>
          <section className="card">
            <h2>Add a round</h2>
            <form action={importRound}>
              <div className="field">
                <label htmlFor="text">The six matches, as the Super 6 app lists them</label>
                <textarea
                  id="text"
                  name="text"
                  required
                  placeholder={'Fulham v Newcastle\nMan Utd v Aston Villa\n…'}
                />
                <p className="muted small" style={{ marginTop: 4 }}>
                  One per line, or separated by commas. Kick-off times and the deadline are filled
                  in from the fixture list.
                </p>
              </div>
              <div className="cols cols--even field" style={{ gap: 12 }}>
                <div>
                  <label htmlFor="round_number">Round number</label>
                  <input id="round_number" name="round_number" type="number" min={1} max={99} />
                </div>
                <div>
                  <label htmlFor="round_date">Main match day</label>
                  <input id="round_date" name="round_date" type="date" />
                </div>
              </div>
              <div className="field">
                <label className="check">
                  <input type="checkbox" name="confirmed" />
                  <span>
                    I copied these six from the Super 6 app myself.
                    <span className="muted small" style={{ display: 'block' }}>
                      Leave this unticked if they came from anywhere else. A round can be locked
                      only once its fixtures are confirmed.
                    </span>
                  </span>
                </label>
              </div>
              <button className="btn btn--primary" style={{ marginTop: 14 }}>
                Add the round and forecast it
              </button>
            </form>
          </section>
          <form action={signOut}>
            <button className="btn">Sign out</button>
          </form>
        </>
      )}
    </div>
  )
}
