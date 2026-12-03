import type { Metadata } from 'next'
import Link from 'next/link'

import { api } from '@/lib/api'
import { num, pct, roundTitle, ukDate } from '@/lib/format'
import type { Backtest, LiveRound } from '@/lib/types'

export const metadata: Metadata = { title: 'Performance' }

/** Points scored against points expected, round by round (oldest on the left). */
function PointsChart({ rounds }: { rounds: LiveRound[] }) {
  const data = [...rounds].reverse().slice(-20)
  const W = 640
  const H = 190
  const BASE = 150
  const top = Math.max(...data.flatMap((r) => [r.points_mode_points, r.points_mode_expected]), 10)
  const slot = (W - 40) / data.length
  const bar = Math.min(slot * 0.32, 26)
  const y = (v: number) => BASE - (v / top) * (BASE - 16)
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Points scored each round in points mode, next to the points the forecast expected. The table below has the same numbers."
    >
      {[0, top / 2, top].map((v) => (
        <g key={v}>
          <line x1={34} x2={W} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--line)' }} />
          <text x={28} y={y(v) + 4} textAnchor="end" fontSize={11} style={{ fill: 'var(--muted)' }}>
            {Math.round(v)}
          </text>
        </g>
      ))}
      {data.map((r, i) => {
        const cx = 40 + slot * i + slot / 2
        return (
          <g key={r.round_id}>
            <rect
              x={cx - bar - 1.5}
              y={y(r.points_mode_expected)}
              width={bar}
              height={BASE - y(r.points_mode_expected)}
              rx={3}
              style={{ fill: 'var(--draw)' }}
            />
            <rect
              x={cx + 1.5}
              y={y(r.points_mode_points)}
              width={bar}
              height={BASE - y(r.points_mode_points)}
              rx={3}
              style={{ fill: 'var(--accent)' }}
            />
            <text x={cx} y={H - 18} textAnchor="middle" fontSize={11} style={{ fill: 'var(--muted)' }}>
              {roundTitle(r.round_id).replace('Round ', 'R')}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function BacktestTable({ backtest, defaultModel }: { backtest: Backtest; defaultModel: string }) {
  const models = [...backtest.models].sort((a, b) => a.exact_log_loss - b.exact_log_loss)
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Model</th>
            <th className="r">Matches</th>
            <th className="r">Log loss</th>
            <th className="r">Points per match</th>
            <th className="r">Exact scores</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.model} className={m.model === defaultModel ? 'is-default' : undefined}>
              <td>
                {m.model}
                {m.model === defaultModel && <span className="chip chip--ok" style={{ marginLeft: 8 }}>In use</span>}
              </td>
              <td className="r">{m.fixtures.toLocaleString('en-GB')}</td>
              <td className="r">{num(m.exact_log_loss, 3)}</td>
              <td className="r">{m.points_per_fixture === null ? '–' : num(m.points_per_fixture, 3)}</td>
              <td className="r">{m.exact_score_rate === null ? '–' : pct(m.exact_score_rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function PerformancePage() {
  const [perf, models] = await Promise.all([api.performance(), api.models()])
  if (!perf) throw new Error('performance is not available')
  const { rounds, totals } = perf.live
  const defaultModel = models?.default_model ?? ''
  const headline = perf.headline_backtest

  return (
    <div className="stack" style={{ ['--gap' as string]: '20px' }}>
      <header>
        <h1>Performance</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          How the picks did on real rounds, and how the model did when replayed over past seasons.
          The two are kept apart.
        </p>
      </header>

      <section aria-labelledby="live-title" className="stack">
        <h2 id="live-title">Real rounds</h2>
        {totals.rounds === 0 ? (
          <p className="card empty">
            No round has been scored yet. Results appear here after the first round is settled.
          </p>
        ) : (
          <>
            <div className="tiles">
              <div className="tile">
                <div className="tile__value">{totals.rounds}</div>
                <div className="tile__label">
                  rounds scored · {totals.locked_rounds} locked before the deadline
                </div>
              </div>
              <div className="tile">
                <div className="tile__value">
                  {totals.points_mode_mean === null ? '–' : num(totals.points_mode_mean, 1)}
                </div>
                <div className="tile__label">
                  points a round in points mode
                  {totals.points_mode_expected_mean !== null &&
                    ` · ${num(totals.points_mode_expected_mean, 1)} expected`}
                </div>
              </div>
              <div className="tile">
                <div className="tile__value">
                  {totals.jackpot_mode_mean === null ? '–' : num(totals.jackpot_mode_mean, 1)}
                </div>
                <div className="tile__label">points a round in jackpot mode</div>
              </div>
              <div className="tile">
                <div className="tile__value">{totals.exact_hits_points_mode}</div>
                <div className="tile__label">
                  exact scores in points mode · {totals.exact_hits_jackpot_mode} in jackpot mode
                </div>
              </div>
              <div className="tile">
                <div className="tile__value">
                  {totals.golden_goal_abs_error_mean === null
                    ? '–'
                    : num(totals.golden_goal_abs_error_mean, 1)}
                </div>
                <div className="tile__label">
                  minutes off on the Golden Goal · {totals.golden_goal_rounds} round
                  {totals.golden_goal_rounds === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            <div className="card">
              {rounds.length >= 2 && (
                <>
                  <PointsChart rounds={rounds} />
                  <p className="legend" style={{ marginBottom: 16 }}>
                    <span>
                      <i style={{ background: 'var(--accent)' }} />
                      Points scored
                    </span>
                    <span>
                      <i style={{ background: 'var(--draw)' }} />
                      Points expected
                    </span>
                  </p>
                </>
              )}
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Round</th>
                      <th>Record</th>
                      <th className="r">Points mode</th>
                      <th className="r">Expected</th>
                      <th className="r">Jackpot mode</th>
                      <th className="r">Golden Goal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rounds.map((r) => (
                      <tr key={r.round_id}>
                        <td>
                          <Link href={`/rounds/${r.round_id}`}>
                            <b>{roundTitle(r.round_id)}</b>
                          </Link>
                          <div className="muted small">{ukDate(r.deadline_at)}</div>
                        </td>
                        <td>
                          {r.record_type === 'locked' ? (
                            <span className="chip chip--ok">Locked</span>
                          ) : (
                            <span className="chip">Not locked</span>
                          )}
                        </td>
                        <td className="r">
                          <b>{r.points_mode_points}</b> pts
                          <div className="muted small">{r.points_mode_exact} exact</div>
                        </td>
                        <td className="r">{num(r.points_mode_expected, 1)}</td>
                        <td className="r">
                          <b>{r.jackpot_mode_points}</b> pts
                          <div className="muted small">{r.jackpot_mode_exact} exact</div>
                        </td>
                        <td className="r">
                          {r.golden_goal_actual === null ? (
                            <span className="muted">Not known</span>
                          ) : (
                            <>
                              {r.golden_goal_predicted} → {r.golden_goal_actual}
                              <div className="muted small">off by {r.golden_goal_abs_error}</div>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted small" style={{ marginTop: 12 }}>
                &ldquo;Not locked&rdquo; means no forecast was frozen before that round&apos;s
                deadline, so its score is a guide only. A few rounds say little: one round&apos;s
                points swing a lot by luck.
              </p>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="backtest-title" className="stack">
        <h2 id="backtest-title">Replayed over past seasons</h2>
        {headline ? (
          <div className="card">
            <p className="small" style={{ marginBottom: 12 }}>
              Test <b>{headline.label}</b>: matches from {headline.window[0]} to{' '}
              {headline.window[1]}
              {headline.competitions.length > 0 && ` in ${headline.competitions.join(', ')}`}. Each
              match was forecast using only what was known before it kicked off.
            </p>
            <BacktestTable backtest={headline} defaultModel={defaultModel} />
            <p className="muted small" style={{ marginTop: 12 }}>
              Log loss measures how much probability a model gave to the score that actually
              happened. Lower is better. Points per match uses the 5 and 2 point scoring.
            </p>
          </div>
        ) : (
          <p className="card empty">No backtest has been logged on this machine yet.</p>
        )}
      </section>

      <section className="card">
        <h2>How to read this</h2>
        <ul className="notes small">
          {perf.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
