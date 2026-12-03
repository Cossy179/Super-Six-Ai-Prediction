import type { Metadata } from 'next'

import { api } from '@/lib/api'
import { ODDS_BASIS_LABEL, ukDateTime } from '@/lib/format'

export const metadata: Metadata = { title: 'Data health' }

const CHECK_NAME: Record<string, string> = {
  database: 'Database',
  results: 'Results',
  rules: 'Rules',
  current_round: 'This round',
  scheduler: 'Hourly job',
  alerts: 'Alerts',
}
const OVERALL = {
  ok: { cls: 'banner--ok', text: 'Everything needed for a forecast is in place.' },
  degraded: { cls: 'banner--warn', text: 'Working, but some things need attention.' },
  error: { cls: 'banner--bad', text: 'Something is broken. Forecasts may be wrong or missing.' },
}

export default async function HealthPage() {
  const [health, models] = await Promise.all([api.health(), api.models().catch(() => null)])
  if (!health) throw new Error('health is not available')
  const overall = OVERALL[health.status]
  const inUse = models?.models.find((m) => m.role === 'default')
  const trained = models?.registry[0]
  const prematch = health.odds.filter((o) => o.odds_type === 'prematch')
  const issues = Object.entries(health.quality_issues)

  return (
    <div className="stack" style={{ ['--gap' as string]: '20px' }}>
      <header>
        <h1>Data health</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          What the forecasts are built on, and whether it is up to date. Checked{' '}
          {ukDateTime(health.generated_at)} UK time.
        </p>
      </header>

      <p className={`banner ${overall.cls}`} role="status">
        <b>{overall.text}</b>
      </p>

      <section className="card">
        <h2>Checks</h2>
        <ul className="checks">
          {health.checks.map((c) => (
            <li key={c.name}>
              <span className={`dot dot--${c.status}`} aria-hidden="true" />
              <b>{CHECK_NAME[c.name] ?? c.name}</b>
              <span>
                <span className="sr-only">
                  {{ ok: 'OK: ', warning: 'Needs attention: ', error: 'Problem: ' }[c.status]}
                </span>
                {c.detail}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="cols cols--even">
        <section className="card">
          <h2>Model in use</h2>
          <dl className="kv">
            <dt>Scores</dt>
            <dd>
              <b>{health.default_model}</b>
              {inUse?.description ? `: ${inUse.description}` : ''}
            </dd>
            <dt>Golden Goal</dt>
            <dd>{health.golden_goal_profile} goal-time profile</dd>
            <dt>Last trained</dt>
            <dd>
              {trained
                ? `${ukDateTime(trained.created_at)}${
                    trained.training_matches
                      ? ` on ${trained.training_matches.toLocaleString('en-GB')} matches`
                      : ''
                  }`
                : 'Not yet'}
            </dd>
            <dt>Rules</dt>
            <dd>
              {health.rules_version}{' '}
              {health.rules_verified ? '(checked against the official terms)' : '(not verified)'}
            </dd>
            <dt>Software</dt>
            <dd>{health.code_version}</dd>
          </dl>
          {models && (
            <p className="muted small" style={{ marginTop: 12 }}>
              {models.evidence}
            </p>
          )}
        </section>

        <section className="card">
          <h2>Bookmaker odds</h2>
          {prematch.length === 0 ? (
            <p className="muted">No pre-match odds are stored.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>How their time is known</th>
                    <th className="r">Matches</th>
                  </tr>
                </thead>
                <tbody>
                  {prematch.map((o) => (
                    <tr key={o.availability_basis}>
                      <td>{ODDS_BASIS_LABEL[o.availability_basis] ?? o.availability_basis}</td>
                      <td className="r">{o.fixtures.toLocaleString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small" style={{ marginTop: 12 }}>
            Only odds this system downloaded itself have a known time. Older odds come with a time
            worked out from the provider&apos;s schedule, so tests on them are approximate.
          </p>
        </section>

        <section className="card">
          <h2>Data downloads</h2>
          {health.sources.length === 0 ? (
            <p className="muted">Nothing has been downloaded yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th className="r">Files</th>
                    <th className="r">Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {health.sources.map((src) => (
                    <tr key={src.source}>
                      <td>{src.source}</td>
                      <td className="r">{src.snapshots}</td>
                      <td className="r">
                        {src.latest_retrieved_at ? ukDateTime(src.latest_retrieved_at) : '–'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small" style={{ marginTop: 12 }}>
            {health.latest_result_at
              ? `Newest result: ${ukDateTime(health.latest_result_at)}. `
              : 'No results yet. '}
            Goal times stored: {health.goal_events.toLocaleString('en-GB')}.
            {issues.length > 0 &&
              ` Rows set aside for checking: ${issues.map(([k, n]) => `${k} (${n})`).join(', ')}.`}
          </p>
        </section>

        <section className="card">
          <h2>Recent alerts</h2>
          {health.recent_alerts.length === 0 ? (
            <p className="muted">No warnings or errors in the last seven days.</p>
          ) : (
            <ul className="notes small">
              {health.recent_alerts.map((a) => (
                <li key={`${a.at}-${a.code}`}>
                  <b>{a.severity === 'error' ? 'Error' : 'Warning'}</b> · {ukDateTime(a.at)}
                  {a.round_id ? ` · ${a.round_id}` : ''}
                  <br />
                  {a.message}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {health.attributions.length > 0 && (
        <section className="card">
          <h2>Data credits</h2>
          <ul className="notes small">
            {health.attributions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
