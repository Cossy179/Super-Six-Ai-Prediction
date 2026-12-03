import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { api } from '@/lib/api'
import { first, num, ODDS_BASIS_LABEL, pct, roundTitle, score, ukDateTime } from '@/lib/format'
import type { Distribution, FormMatch, Mode, Pick } from '@/lib/types'

type Params = Promise<{ id: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

const SHOWN_GOALS = 6 // the grid shows 0–6 goals a side; the rest is reported as one number

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = await api.distribution(decodeURIComponent((await params).id))
  return { title: d ? `${d.home_team} v ${d.away_team}` : 'Match' }
}

function ScoreGrid({ d, picks }: { d: Distribution; picks: Partial<Record<Mode, Pick>> }) {
  const side = Math.min(d.max_goals, SHOWN_GOALS) + 1
  const goals = Array.from({ length: side }, (_, i) => i)
  const max = Math.max(...d.grid.flat())
  let shown = 0
  for (const h of goals) for (const a of goals) shown += d.grid[h]?.[a] ?? 0
  const isPick = (mode: Mode, h: number, a: number) =>
    picks[mode]?.predicted_home_goals === h && picks[mode]?.predicted_away_goals === a
  return (
    <>
      <div className="grid-wrap">
        <table className="scoregrid">
          <caption className="sr-only">
            Chance of each score. Rows are {d.home_team}&apos;s goals; columns are {d.away_team}
            &apos;s goals.
          </caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{d.home_team} goals</span>
              </th>
              {goals.map((a) => (
                <th key={a} scope="col">
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {goals.map((h) => (
              <tr key={h}>
                <th scope="row">{h}</th>
                {goals.map((a) => {
                  const p = d.grid[h]?.[a] ?? 0
                  const rel = max > 0 ? p / max : 0
                  const cls = [isPick('points', h, a) && 'is-points', isPick('jackpot', h, a) && 'is-jackpot']
                    .filter(Boolean)
                    .join(' ')
                  return (
                    <td
                      key={a}
                      className={cls || undefined}
                      style={{ ['--p' as string]: rel.toFixed(3) }}
                      data-strong={rel > 0.55 ? '' : undefined}
                      title={`${d.home_team} ${h}–${a} ${d.away_team}: ${pct(p)}`}
                    >
                      {p >= 0.005 ? pct(p, p >= 0.1 ? 0 : 1) : ''}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="legend">
        <span>
          Rows: {d.home_team}&apos;s goals. Columns: {d.away_team}&apos;s goals.
        </span>
        <span>
          <i style={{ outline: '2.5px solid var(--ink)', outlineOffset: -2 }} />
          Points pick
        </span>
        <span>
          <i style={{ boxShadow: 'inset 0 0 0 2.5px var(--jackpot)' }} />
          Jackpot pick
        </span>
        <span>Any other score: {pct(Math.max(1 - shown, 0))}</span>
      </p>
    </>
  )
}

function Form({ team, matches }: { team: string; matches: FormMatch[] }) {
  const letter = (m: FormMatch) =>
    m.goals_for > m.goals_against ? 'W' : m.goals_for < m.goals_against ? 'L' : 'D'
  return (
    <div>
      <h3>{team}</h3>
      {matches.length === 0 ? (
        <p className="muted small" style={{ marginTop: 6 }}>
          No earlier results in the data.
        </p>
      ) : (
        <>
          <div className="form-row" aria-hidden="true">
            {matches.map((m, i) => (
              <span key={i} className={`is-${letter(m).toLowerCase()}`}>
                {letter(m)}
              </span>
            ))}
          </div>
          <ul className="plain">
            {matches.map((m, i) => (
              <li key={i}>
                <span>
                  {m.venue === 'home' ? 'v' : 'at'} {m.opponent}
                </span>
                <span className="num">
                  <span className="sr-only">
                    {{ W: 'won', D: 'drew', L: 'lost' }[letter(m)]}{' '}
                  </span>
                  {score(m.goals_for, m.goals_against)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function PickCard({ mode, pick }: { mode: Mode; pick: Pick }) {
  return (
    <div>
      <div className="pickcard">
        <span className={`scorepill${mode === 'jackpot' ? ' scorepill--jackpot' : ''}`}>
          {score(pick.predicted_home_goals, pick.predicted_away_goals)}
        </span>
        <div>
          <h3>{mode === 'points' ? 'Points mode' : 'Jackpot mode'}</h3>
          <p className="muted small num">
            Exact {pct(pick.exact_score_probability)} · right result{' '}
            {pct(pick.correct_result_probability, 0)} · worth {num(pick.expected_points)} pts
            {pick.points_scored !== null ? ` · scored ${pick.points_scored}` : ''}
          </p>
        </div>
      </div>
      {pick.top_alternatives.length > 0 && (
        <ul className="plain" style={{ marginTop: 8 }}>
          {pick.top_alternatives.slice(0, 3).map((a) => (
            <li key={`${a.home_goals}-${a.away_goals}`}>
              <span className="num">Next best: {score(a.home_goals, a.away_goals)}</span>
              <span className="muted num">
                {pct(a.probability)} · {num(a.expected_points)} pts
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default async function Match({
  params,
  searchParams,
}: {
  params: Params
  searchParams: SearchParams
}) {
  const id = decodeURIComponent((await params).id)
  const runParam = first((await searchParams).run)
  const run = runParam && /^run-[0-9a-f]{16}$/.test(runParam) ? runParam : undefined
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,127}$/.test(id)) notFound()
  const [d, e] = await Promise.all([api.distribution(id, run), api.explanation(id, run)])
  if (!d || !e) notFound()
  const o = d.outcome_probabilities
  const top = Math.max(...d.top_scores.map((s) => s.probability), 1e-9)
  // "No odds" is already the first line of the explanation; don't say it twice.
  const cautions = e.warnings.filter((w) => w.code !== 'ENSEMBLE_TEAM_MODEL_ONLY')

  return (
    <div className="stack" style={{ ['--gap' as string]: '20px' }}>
      <header>
        <p className="small">
          <Link href={`/rounds/${d.round_id}${run ? `?run=${run}` : ''}`}>
            ← {roundTitle(d.round_id)}
          </Link>
        </p>
        <h1 style={{ marginTop: 6 }}>
          {d.home_team} v {d.away_team}
        </h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Kick-off {ukDateTime(d.kickoff_utc)} UK time
        </p>
      </header>

      <div className="cols">
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <section className="card">
            <h2>Who wins</h2>
            <div className="outcome" aria-hidden="true">
              <span className="is-home" style={{ width: pct(o.home, 2) }} />
              <span className="is-draw" style={{ width: pct(o.draw, 2) }} />
              <span className="is-away" style={{ width: pct(o.away, 2) }} />
            </div>
            <div className="outcome-legend">
              <div>
                <b>{pct(o.home, 0)}</b>
                <span className="small">
                  <i className="swatch" style={{ background: 'var(--accent)' }} />
                  {d.home_team}
                </span>
              </div>
              <div>
                <b>{pct(o.draw, 0)}</b>
                <span className="small">
                  <i className="swatch" style={{ background: 'var(--draw)' }} />
                  Draw
                </span>
              </div>
              <div>
                <b>{pct(o.away, 0)}</b>
                <span className="small">
                  <i className="swatch" style={{ background: 'var(--away)' }} />
                  {d.away_team}
                </span>
              </div>
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>
              Expected goals: {d.home_team} {num(d.expected_goals.home)}, {d.away_team}{' '}
              {num(d.expected_goals.away)}.
            </p>
          </section>

          <section className="card">
            <h2>Chance of every score</h2>
            <ScoreGrid d={d} picks={e.picks} />
          </section>

          <section className="card">
            <h2>How this forecast was made</h2>
            <ul className="notes">
              {e.summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {cautions.length > 0 && (
              <div className="banner banner--warn small" style={{ marginTop: 14 }}>
                {cautions.map((w) => (
                  <p key={w.code}>{w.meaning}</p>
                ))}
              </div>
            )}
            <p className="muted small" style={{ marginTop: 12 }}>
              Model {e.model_version}
            </p>
          </section>
        </div>

        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <section className="card">
            <h2>The picks</h2>
            <div className="stack">
              {e.picks.points && <PickCard mode="points" pick={e.picks.points} />}
              {e.picks.jackpot && <PickCard mode="jackpot" pick={e.picks.jackpot} />}
            </div>
          </section>

          <section className="card">
            <h2>Most likely scores</h2>
            <ol className="bars">
              {d.top_scores.map((s) => (
                <li key={`${s.home_goals}-${s.away_goals}`}>
                  <b>{score(s.home_goals, s.away_goals)}</b>
                  <span className="track" aria-hidden="true">
                    <span className="fill" style={{ width: pct(s.probability / top, 1), display: 'block' }} />
                  </span>
                  <span>{pct(s.probability)}</span>
                </li>
              ))}
            </ol>
          </section>

          {e.odds && (
            <section className="card">
              <h2>Bookmaker odds used</h2>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th />
                      <th className="r">{d.home_team}</th>
                      <th className="r">Draw</th>
                      <th className="r">{d.away_team}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Odds</td>
                      <td className="r">{num(e.odds.home)}</td>
                      <td className="r">{num(e.odds.draw)}</td>
                      <td className="r">{num(e.odds.away)}</td>
                    </tr>
                    <tr>
                      <td>Implied chance</td>
                      <td className="r">{pct(e.odds.implied.home)}</td>
                      <td className="r">{pct(e.odds.implied.draw)}</td>
                      <td className="r">{pct(e.odds.implied.away)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="muted small" style={{ marginTop: 10 }}>
                {e.odds.source} · {ukDateTime(e.odds.available_at)} ·{' '}
                {ODDS_BASIS_LABEL[e.odds.availability_basis] ?? e.odds.availability_basis}
              </p>
            </section>
          )}

          <section className="card">
            <h2>Recent results</h2>
            <p className="muted small" style={{ marginBottom: 10 }}>
              Latest first, as known when the forecast was made.
            </p>
            <div className="cols cols--even" style={{ gap: 16 }}>
              <Form team={e.home_team} matches={e.home_form} />
              <Form team={e.away_team} matches={e.away_form} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
