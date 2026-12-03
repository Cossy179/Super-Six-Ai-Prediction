import 'server-only'

import type {
  Distribution,
  Explanation,
  Health,
  Models,
  Performance,
  Predictions,
  Round,
  RoundListItem,
} from './types'

// The dashboard's server talks to the API; the browser never does. So the admin token
// never reaches client-side code and the API needs no CORS allowance.
const BASE = (process.env.SUPER6_API_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly problems: string[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** FastAPI errors are `{detail: string}` or `{detail: {message, problems}}`. */
async function failure(res: Response): Promise<ApiError> {
  let message = `the forecasting service answered ${res.status}`
  let problems: string[] = []
  try {
    const body: unknown = await res.json()
    const detail = (body as { detail?: unknown }).detail
    if (typeof detail === 'string') message = detail
    else if (detail && typeof detail === 'object') {
      const d = detail as { message?: unknown; problems?: unknown }
      if (typeof d.message === 'string') message = d.message
      if (Array.isArray(d.problems)) problems = d.problems.map(String)
    }
  } catch {
    // not JSON: keep the generic message
  }
  return new ApiError(res.status, message, problems)
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE}${path}`, { cache: 'no-store', ...init })
  } catch {
    throw new ApiError(503, 'the forecasting service cannot be reached')
  }
}

/** GET that returns null for "not stored" (404) and throws for anything else wrong. */
async function get<T>(path: string): Promise<T | null> {
  const res = await request(path)
  if (res.status === 404) return null
  // Health reports an outage in a 503 body that is still a valid Health document.
  if (!res.ok && !(res.status === 503 && path.endsWith('/health'))) throw await failure(res)
  return (await res.json()) as T
}

const enc = encodeURIComponent
const runQuery = (runId?: string) => (runId ? `?run_id=${enc(runId)}` : '')

export const api = {
  health: () => get<Health>('/api/v1/health'),
  rounds: () => get<RoundListItem[]>('/api/v1/rounds?limit=100'),
  currentRound: () => get<Round>('/api/v1/rounds/current'),
  round: (id: string) => get<Round>(`/api/v1/rounds/${enc(id)}`),
  predictions: (id: string, runId?: string) =>
    get<Predictions>(`/api/v1/rounds/${enc(id)}/predictions${runQuery(runId)}`),
  distribution: (fixtureId: string, runId?: string) =>
    get<Distribution>(`/api/v1/fixtures/${enc(fixtureId)}/distribution${runQuery(runId)}`),
  explanation: (fixtureId: string, runId?: string) =>
    get<Explanation>(`/api/v1/fixtures/${enc(fixtureId)}/explanation${runQuery(runId)}`),
  performance: () => get<Performance>('/api/v1/performance'),
  models: () => get<Models>('/api/v1/models'),
}

/** An admin call. Throws ApiError with the API's own message when it is refused. */
export async function admin<T>(
  token: string,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await request(`/api/v1/admin${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw await failure(res)
  return (await res.json()) as T
}
