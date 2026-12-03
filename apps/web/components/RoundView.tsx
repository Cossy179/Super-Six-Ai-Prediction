import Link from 'next/link'

import {
  confirmRound,
  generateForecast,
  lockForecast,
  settleRound,
} from '@/app/admin/actions'
import { CopyButton } from '@/components/CopyButton'
import { Countdown } from '@/components/Countdown'
import { MinuteChart } from '@/components/MinuteChart'
import {
  num,
  oneIn,
  pct,
  PHASE_LABEL,
  roundSeason,
  roundTitle,
  score,
  STATUS_LABEL,
  ukDateTime,
  ukDayTime,
} from '@/lib/format'
import type { FixtureForecast, Mode, ModePicks, Pick, Predictions, Round } from '@/lib/types'

export type View = Mode | 'compare'

const VIEWS: { view: View; label: string }[] = [
  { view: 'points', label: 'Points' },
  { view: 'jackpot', label: 'Jackpot' },
  { view: 'compare', label: 'Compare' },
]
const ABOUT: Record<View, string> = {
  points:
    'Points mode picks the score with the best expected points for each match: 5 for the exact score, 2 for the right result.',
  jackpot:
    'Jackpot mode picks the single most likely score for each match, which gives the best chance of getting all six exactly right.',
  compare: 'Both modes side by side. Rows are highlighted where they pick different scores.',
}

function basisLabel(basis: string): string {
  if (basis === 'market odds') return 'From bookmaker odds'
  if (basis === 'results model') return 'No odds yet: past results only'
  if (basis === 'blend') return 'Odds blended with past results'
  return basis
}

function PointsChip({ points }: { points: number | null }) {
  if (points === null) return null
  const kind = points >= 5 ? 'chip--ok' : points > 0 ? 'chip--jackpot' : ''
  return <span className={`chip ${kind}`}>+{points} pts</span>
}

function Pill({ pick, mode, label }: { pick: Pick; mode: Mode; label?: string }) {
  return (
    <span className={`scorepill${mode === 'jackpot' ? ' scorepill--jackpot' : ''}`}>
      {label && <small>{label}</small>}
      {score(pick.predicted_home_goals, pick.predicted_away_goals)}
    </span>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function PickRow({
  fixture,
  runId,
  view,
  points,
  jackpot,
  different,
}: {
  fixture: FixtureForecast
  runId: string
  view: View
  points?: Pick
  jackpot?: Pick
  different: boolean
}) {
  const shown = view === 'jackpot' ? jackpot : points
  const scored = view === 'jackpot' ? jackpot?.points_scored : points?.points_scored
  return (
    <li className={`pick${view === 'compare' && different ? ' is-different' : ''}`}>
      <div>
        <Link
          className="pick__teams"
          href={`/fixtures/${encodeURIComponent(fixture.fixture_id)}?run=${runId}`}
        >
          {fixture.home_team} v {fixture.away_team}
        </Link>
        <div className="pick__meta">
          {ukDayTime(fixture.kickoff_utc)} · {basisLabel(fixture.forecast_basis)}
        </div>
        {fixture.result && (
          <div className="pick__meta row">
            <span>
              Finished <b>{score(fixture.result.home_goals, fixture.result.away_goals)}</b>
            </span>
            {view !== 'compare' && <PointsChip points={scored ?? null} />}
          </div>
        )}
      </div>
      {view !== 'compare' && shown ? (
        <dl className="pick__stats">
          <Stat label="Exact" value={pct(shown.exact_score_probability)} />
          <Stat label="Result" value={pct(shown.correct_result_probability, 0)} />
          <Stat label="Exp. pts" value={num(shown.expected_points)} />
        </dl>
      ) : (
        <span />
      )}
      <div className="pick__scores">
        {view === 'compare' ? (
          <>
            {points && <Pill pick={points} mode="points" label="Points" />}
            {jackpot && <Pill pick={jackpot} mode="jackpot" label="Jackpot" />}
          </>
        ) : (
          shown && <Pill pick={shown} mode={view} />
        )}
      </div>
    </li>
  )
}

function Totals({ view, points, jackpot }: { view: View; points?: ModePicks; jackpot?: ModePicks }) {
  const one = view === 'jackpot' ? jackpot : points
  if (view === 'compare') {
    return (
      <dl className="totals">
        {points && <Stat label="Points mode expects" value={`${num(points.expected_points)} pts`} />}
        {jackpot && (
          <Stat label="Jackpot mode expects" value={`${num(jackpot.expected_points)} pts`} />
        )}
        {points?.points_scored != null && (
          <Stat label="Points mode scored" value={`${points.points_scored} pts`} />
        )}
        {jackpot?.points_scored != null && (
          <Stat label="Jackpot mode scored" value={`${jackpot.points_scored} pts`} />
        )}
      </dl>
    )
  }
  if (!one) return null
  return (
    <dl className="totals">
      <Stat label="Expected points" value={num(one.expected_points)} />
      <Stat label="All six exact" value={oneIn(one.joint_exact_probability)} />
      {one.points_scored != null && <Stat label="Points scored" value={String(one.points_scored)} />}
      {one.exact_hits != null && <Stat label="Exact scores" value={`${one.exact_hits} of 6`} />}
    </dl>
  )
}

function Step({
  done,
  title,
  children,
}: {
  done: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <li className={`step${done ? ' is-done' : ''}`}>
      <span className="step__mark" aria-hidden="true" />
      <div>
        <div className="step__title">
          {title}
          {done && <span className="sr-only"> (done)</span>}
        </div>
        <div className="muted small">{children}</div>
      </div>
    </li>
  )
}

function Workflow({
  round,
  predictions,
  isAdmin,
}: {
  round: Round
  predictions: Predictions | null
  isAdmin: boolean
}) {
  const upcoming = round.phase === 'upcoming'
  const canChange = isAdmin && upcoming && !round.locked
  const finished = round.phase === 'awaiting_results' || round.phase === 'settled'
  return (
    <section className="card">
      <h2>{upcoming ? 'How to enter' : 'Round checklist'}</h2>
      <ol className="steps">
        <Step done={round.confirmed} title="Check the six fixtures against the Super 6 app">
          {round.confirmed ? (
            <>
              Confirmed{round.confirmed_at ? ` ${ukDateTime(round.confirmed_at)}` : ''}
              {round.confirmed_source ? `: ${round.confirmed_source}` : ''}
            </>
          ) : (
            <>Nobody has recorded checking them yet, so the forecast cannot be locked.</>
          )}
          {canChange && !round.confirmed && (
            <form action={confirmRound}>
              <input type="hidden" name="round_id" value={round.round_id} />
              <button className="btn btn--small">They match the app: confirm</button>
            </form>
          )}
        </Step>
        <Step done={predictions !== null} title="Forecast the round">
          {predictions ? (
            <>
              Made {ukDateTime(predictions.generated_at)}.
              {upcoming && !round.locked && ' It updates when odds or results change.'}
            </>
          ) : (
            <>No forecast has been made yet.</>
          )}
          {canChange && (
            <form action={generateForecast} className="stack" style={{ ['--gap' as string]: '8px' }}>
              <input type="hidden" name="round_id" value={round.round_id} />
              <label className="check small">
                <input type="checkbox" name="refresh_data" /> Download the latest odds first
              </label>
              <button className="btn btn--small">
                {predictions ? 'Update the forecast' : 'Forecast now'}
              </button>
            </form>
          )}
        </Step>
        <Step done={round.locked} title="Lock the forecast before the deadline">
          {round.locked ? (
            <>
              Locked{predictions?.locked_at ? ` ${ukDateTime(predictions.locked_at)}` : ''}. This is
              the fixed record of what was forecast.
            </>
          ) : upcoming ? (
            <>
              Locking freezes the picks so there is a record that cannot change. The hourly job
              does it in the last hour before the deadline, if the fixtures are confirmed.
            </>
          ) : (
            <>No forecast was locked before the deadline.</>
          )}
          {canChange && round.confirmed && predictions && (
            <form action={lockForecast}>
              <input type="hidden" name="round_id" value={round.round_id} />
              <input type="hidden" name="run_id" value={predictions.prediction_run_id} />
              <button className="btn btn--small">Lock this forecast</button>
            </form>
          )}
        </Step>
        <Step done={false} title="Enter the picks yourself in the Super 6 app">
          Type in the six scores and the Golden Goal minute. This tool never submits an entry.
        </Step>
        <Step done={round.phase === 'settled'} title="Score the round afterwards">
          {round.phase === 'settled' ? (
            <>Scored against the real results.</>
          ) : (
            <>Once every match has finished, the picks are scored against the real results.</>
          )}
          {isAdmin && finished && (
            <form action={settleRound} className="stack" style={{ ['--gap' as string]: '8px' }}>
              <input type="hidden" name="round_id" value={round.round_id} />
              <div>
                <label htmlFor="gg-minute" className="small">
                  Official Golden Goal minute (0 if no goals; leave empty if unknown)
                </label>
                <input id="gg-minute" type="number" name="golden_goal_minute" min={0} max={90} />
              </div>
              <button className="btn btn--small">
                {round.phase === 'settled' ? 'Save the Golden Goal minute' : 'Score the round'}
              </button>
            </form>
          )}
        </Step>
      </ol>
      {!isAdmin && (
        <p className="muted small" style={{ marginTop: 12 }}>
          <Link href="/admin">Sign in as admin</Link> to do these steps from this page.
        </p>
      )}
    </section>
  )
}

function Notes({ predictions }: { predictions: Predictions }) {
  // The same warning often applies to several matches: say it once, with a count.
  const byCode = new Map<string, { meaning: string; count: number }>()
  for (const w of predictions.warnings) {
    const seen = byCode.get(w.code)
    if (seen) seen.count += 1
    else byCode.set(w.code, { meaning: w.meaning, count: 1 })
  }
  if (byCode.size === 0) return null
  return (
    <section className="card">
      <h2>Things to know</h2>
      <ul className="notes small">
        {[...byCode].map(([code, { meaning, count }]) => (
          <li key={code}>
            {meaning}
            {count > 1 ? ` (${count} matches)` : ''}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function RoundView({
  round,
  predictions,
  view,
  basePath,
  isAdmin,
  serverNow,
}: {
  round: Round
  predictions: Predictions | null
  view: View
  basePath: string
  isAdmin: boolean
  serverNow: string
}) {
  const upcoming = round.phase === 'upcoming'
  const points = predictions?.modes.points
  const jackpot = predictions?.modes.jackpot
  const picksOf = (mode?: ModePicks) => new Map(mode?.fixtures.map((p) => [p.fixture_id, p]))
  const pointsPicks = picksOf(points)
  const jackpotPicks = picksOf(jackpot)
  const gg = predictions?.golden_goal ?? null
  const entry = (view === 'jackpot' ? jackpot : points)?.entry_summary
  const season = roundSeason(round.round_id)
  const runQuery =
    predictions && predictions.prediction_run_id !== round.official_run_id
      ? `&run=${predictions.prediction_run_id}`
      : ''

  return (
    <div className="stack" style={{ ['--gap' as string]: '20px' }}>
      <header className="round-head">
        <h1>{roundTitle(round.round_id)}</h1>
        <p className="deadline">
          {season ? `${season} · ` : ''}Deadline <strong>{ukDateTime(round.deadline_at)}</strong> UK
          time
          {upcoming && (
            <>
              {' · '}
              <Countdown deadline={round.deadline_at} serverNow={serverNow} />
            </>
          )}
        </p>
        <div className="row" style={{ marginTop: 12 }}>
          <span className={`chip${round.phase === 'settled' ? ' chip--ok' : ''}`}>
            {PHASE_LABEL[round.phase]}
          </span>
          <span className={`chip ${round.confirmed ? 'chip--ok' : 'chip--warn'}`}>
            {round.confirmed ? 'Fixtures confirmed' : 'Fixtures not confirmed'}
          </span>
          {predictions &&
            (predictions.is_locked ? (
              <span className="chip chip--ok">Forecast locked</span>
            ) : upcoming ? (
              <span className="chip chip--warn">Not locked: picks can still change</span>
            ) : (
              <span className="chip">Not locked before the deadline</span>
            ))}
        </div>
        {round.source_note && <p className="muted small" style={{ marginTop: 10 }}>{round.source_note}</p>}
      </header>

      {predictions && predictions.block_reasons.length > 0 && (
        <div className="banner banner--bad" role="alert">
          <b>This forecast is blocked and must not be used.</b>{' '}
          {predictions.block_reasons.join(' · ')}
        </div>
      )}
      {predictions && !predictions.is_locked && !upcoming && (
        <p className="banner">
          No forecast was locked before this round&apos;s deadline. What you see is the last
          forecast made before it, shown for reference only.
        </p>
      )}

      <div className="cols">
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          {predictions ? (
            <section className="card" aria-labelledby="entry-title">
              <div className="row spread" style={{ marginBottom: 6 }}>
                <h2 id="entry-title">Recommended entry</h2>
                <nav className="tabs" aria-label="How the scores are picked">
                  {VIEWS.map((v) => (
                    <Link
                      key={v.view}
                      href={`${basePath}?mode=${v.view}${runQuery}`}
                      aria-current={v.view === view ? 'page' : undefined}
                      scroll={false}
                    >
                      {v.label}
                    </Link>
                  ))}
                </nav>
              </div>
              <p className="muted small" style={{ marginBottom: 6 }}>
                {ABOUT[view]}
              </p>
              <ol className="picks">
                {predictions.fixtures.map((f) => (
                  <PickRow
                    key={f.fixture_id}
                    fixture={f}
                    runId={predictions.prediction_run_id}
                    view={view}
                    points={pointsPicks.get(f.fixture_id)}
                    jackpot={jackpotPicks.get(f.fixture_id)}
                    different={predictions.differing_fixture_ids.includes(f.fixture_id)}
                  />
                ))}
              </ol>
              <Totals view={view} points={points} jackpot={jackpot} />
            </section>
          ) : (
            <section className="card">
              <h2>Fixtures</h2>
              <ul className="plain">
                {round.fixtures.map((f) => (
                  <li key={f.fixture_id}>
                    <span>
                      {f.home_team} v {f.away_team}
                    </span>
                    <span className="muted">{ukDayTime(f.kickoff_utc)}</span>
                  </li>
                ))}
              </ul>
              <p className="muted small" style={{ marginTop: 12 }}>
                No forecast has been made for this round yet.
              </p>
            </section>
          )}

          {gg && (
            <section className="card">
              <h2>Golden Goal</h2>
              <div className="golden">
                <div className="golden__minute" aria-hidden="true">
                  {gg.minute}
                </div>
                <div>
                  <p>
                    <b>Minute {gg.minute}</b> is the tie-break pick: the time of the first goal
                    across the six matches.
                  </p>
                  <p className="muted small" style={{ marginTop: 4 }}>
                    Four times in five the answer should fall between minute {gg.interval_80[0]}{' '}
                    and {gg.interval_80[1]}. The typical miss is about{' '}
                    {num(gg.expected_absolute_error_minutes, 1)} minutes.
                  </p>
                  {gg.actual_minute !== null && (
                    <p style={{ marginTop: 6 }}>
                      Actual answer: <b>minute {gg.actual_minute}</b>{' '}
                      <span className="muted small">
                        ({gg.actual_source === 'official' ? 'official' : 'from goal times'}; off by{' '}
                        {gg.absolute_error})
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 14 }}>
                <MinuteChart
                  distribution={gg.distribution}
                  pick={gg.minute}
                  interval={gg.interval_80}
                  actual={gg.actual_minute}
                />
                <p className="legend">
                  <span>
                    <i style={{ background: 'var(--ink)' }} />
                    The pick
                  </span>
                  <span>
                    <i style={{ background: 'var(--accent-soft)' }} />
                    Likely range
                  </span>
                  {gg.actual_minute !== null && (
                    <span>
                      <i style={{ background: 'var(--jackpot)' }} />
                      Actual answer
                    </span>
                  )}
                </p>
              </div>
            </section>
          )}
        </div>

        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          {entry && upcoming && (
            <section className="card">
              <div className="row spread" style={{ marginBottom: 10 }}>
                <h2>Your entry{view === 'jackpot' ? ' (jackpot mode)' : ' (points mode)'}</h2>
                <CopyButton text={entry} />
              </div>
              <pre className="entry-text">{entry}</pre>
            </section>
          )}
          <Workflow round={round} predictions={predictions} isAdmin={isAdmin} />
          {predictions && <Notes predictions={predictions} />}
          {predictions && (
            <section className="card">
              <h2>About this forecast</h2>
              <dl className="kv">
                <dt>Model</dt>
                <dd>{predictions.model_version}</dd>
                <dt>Made</dt>
                <dd>{ukDateTime(predictions.generated_at)}</dd>
                <dt>Uses data up to</dt>
                <dd>{ukDateTime(predictions.cutoff_at)}</dd>
                <dt>Status</dt>
                <dd>{STATUS_LABEL[predictions.status] ?? predictions.status}</dd>
                <dt>Rules</dt>
                <dd>{predictions.rules_version}</dd>
                <dt>Run</dt>
                <dd>{predictions.prediction_run_id}</dd>
              </dl>
              {round.runs.length > 1 && (
                <details style={{ marginTop: 12 }}>
                  <summary className="small">
                    All {round.runs.length} forecasts made for this round
                  </summary>
                  <ul className="plain" style={{ marginTop: 8 }}>
                    {round.runs.map((r) => (
                      <li key={r.run_id}>
                        <Link href={`/rounds/${round.round_id}?run=${r.run_id}`}>
                          {ukDateTime(r.created_at)}
                        </Link>
                        <span className="muted">{STATUS_LABEL[r.status] ?? r.status}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
