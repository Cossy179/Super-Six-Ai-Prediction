// Shapes returned by the REST API (src/super6/api/schemas.py). Only what the pages use.

export type Phase = 'upcoming' | 'in_play' | 'awaiting_results' | 'settled'
export type Mode = 'points' | 'jackpot'

export interface Score {
  home_goals: number
  away_goals: number
}
export interface ScoreProbability extends Score {
  probability: number
}
export interface Outcome {
  home: number
  draw: number
  away: number
}
export interface ExpectedGoals {
  home: number
  away: number
}
export interface WarningNote {
  text: string
  code: string
  meaning: string
}

export interface Check {
  name: string
  status: 'ok' | 'warning' | 'error'
  detail: string
}
export interface Health {
  status: 'ok' | 'degraded' | 'error'
  generated_at: string
  code_version: string
  rules_version: string
  rules_verified: boolean
  default_model: string
  golden_goal_profile: string
  admin_enabled: boolean
  checks: Check[]
  latest_result_at: string | null
  sources: { source: string; snapshots: number; latest_retrieved_at: string | null }[]
  odds: { odds_type: string; availability_basis: string; snapshots: number; fixtures: number }[]
  goal_events: number
  quality_issues: Record<string, number>
  last_cycle_at: string | null
  recent_alerts: {
    severity: string
    code: string
    message: string
    round_id: string | null
    at: string
  }[]
  attributions: string[]
}

export interface RoundFixture {
  fixture_id: string
  competition: string
  home_team: string
  away_team: string
  kickoff_utc: string
  status: string
  result: Score | null
}
export interface RunSummary {
  run_id: string
  status: string
  created_at: string
  cutoff_at: string
  locked_at: string | null
  model_version: string
}
export interface RoundListItem {
  round_id: string
  deadline_at: string
  status: string
  phase: Phase
  confirmed: boolean
  locked: boolean
  official_run_id: string | null
}
export interface Round extends RoundListItem {
  rules_version: string
  confirmed_at: string | null
  confirmed_source: string | null
  source_note: string | null
  fixtures: RoundFixture[]
  runs: RunSummary[]
}

export interface FixtureForecast {
  fixture_id: string
  competition: string
  home_team: string
  away_team: string
  kickoff_utc: string
  expected_goals: ExpectedGoals
  outcome_probabilities: Outcome
  tail_probability: number
  top_scores: ScoreProbability[]
  forecast_basis: string
  warnings: string[]
  result: Score | null
}
export interface Alternative extends Score {
  probability: number
  expected_points: number
}
export interface Pick {
  fixture_id: string
  predicted_home_goals: number
  predicted_away_goals: number
  exact_score_probability: number
  correct_result_probability: number
  expected_points: number
  top_alternatives: Alternative[]
  points_scored: number | null
}
export interface ModePicks {
  expected_points: number
  joint_exact_probability: number
  joint_probability_assumptions: string[]
  fixtures: Pick[]
  points_scored: number | null
  exact_hits: number | null
  entry_summary: string
}
export interface GoldenGoal {
  minute: number
  method: string
  expected_absolute_error_minutes: number
  interval_80: [number, number]
  p_no_goal: number
  assumptions: string[]
  distribution: Record<string, number>
  actual_minute: number | null
  absolute_error: number | null
  actual_source: 'official' | 'goal_minutes' | null
}
export interface Predictions {
  round_id: string
  prediction_run_id: string
  status: string
  is_locked: boolean
  generated_at: string
  cutoff_at: string
  deadline_at: string
  locked_at: string | null
  model_version: string
  rules_version: string
  default_mode: string
  fixtures: FixtureForecast[]
  modes: Partial<Record<Mode, ModePicks>>
  differing_fixture_ids: string[]
  golden_goal: GoldenGoal | null
  warnings: WarningNote[]
  block_reasons: string[]
}

export interface Distribution {
  fixture_id: string
  run_id: string
  round_id: string
  home_team: string
  away_team: string
  kickoff_utc: string
  forecast_basis: string
  expected_goals: ExpectedGoals
  outcome_probabilities: Outcome
  tail_probability: number
  max_goals: number
  grid: number[][]
  home_goals_distribution: number[]
  away_goals_distribution: number[]
  top_scores: ScoreProbability[]
}
export interface FormMatch {
  kickoff_utc: string
  competition: string
  opponent: string
  venue: 'home' | 'away'
  goals_for: number
  goals_against: number
}
export interface OddsUsed {
  source: string
  odds_type: string
  available_at: string
  availability_basis: string
  home: number
  draw: number
  away: number
  over25: number | null
  under25: number | null
  implied: Outcome
}
export interface Explanation {
  fixture_id: string
  run_id: string
  round_id: string
  home_team: string
  away_team: string
  model_version: string
  forecast_basis: string
  summary: string[]
  expected_goals: ExpectedGoals
  results_model_expected_goals: ExpectedGoals | null
  market_expected_goals: ExpectedGoals | null
  odds: OddsUsed | null
  home_form: FormMatch[]
  away_form: FormMatch[]
  picks: Partial<Record<Mode, Pick>>
  warnings: WarningNote[]
}

export interface LiveRound {
  round_id: string
  deadline_at: string
  run_id: string
  record_type: 'locked' | 'unlocked'
  fixtures_settled: number
  points_mode_points: number
  points_mode_exact: number
  points_mode_expected: number
  jackpot_mode_points: number
  jackpot_mode_exact: number
  exact_log_loss_mean: number | null
  rps_mean: number | null
  golden_goal_predicted: number | null
  golden_goal_actual: number | null
  golden_goal_abs_error: number | null
  golden_goal_source: 'official' | 'goal_minutes' | null
}
export interface Backtest {
  label: string
  logged_at: string | null
  window: [string, string]
  competitions: string[]
  code_version: string | null
  reference: string | null
  models: {
    model: string
    fixtures: number
    exact_log_loss: number
    rps: number | null
    points_per_fixture: number | null
    jackpot_points_per_fixture: number | null
    exact_score_rate: number | null
  }[]
}
export interface Performance {
  live: {
    rounds: LiveRound[]
    totals: {
      rounds: number
      locked_rounds: number
      points_mode_mean: number | null
      points_mode_expected_mean: number | null
      jackpot_mode_mean: number | null
      exact_hits_points_mode: number
      exact_hits_jackpot_mode: number
      golden_goal_rounds: number
      golden_goal_abs_error_mean: number | null
    }
  }
  headline_backtest: Backtest | null
  backtests: Backtest[]
  notes: string[]
}
export interface Models {
  default_model: string
  golden_goal: Record<string, unknown>
  models: { name: string; description: string; role: string; config: Record<string, unknown> }[]
  registry: {
    id: number
    model_name: string
    code_version: string
    training_cutoff: string
    created_at: string
    training_matches: number | null
  }[]
  evidence: string
}
