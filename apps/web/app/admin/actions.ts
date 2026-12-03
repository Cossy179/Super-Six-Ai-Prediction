'use server'

import { redirect } from 'next/navigation'

import { admin, ApiError } from '@/lib/api'
import { adminToken, forgetAdminToken, rememberAdminToken } from '@/lib/session'

const ROUND_ID = /^[a-z0-9][a-z0-9._-]{2,63}$/
const RUN_ID = /^run-[0-9a-f]{16}$/

/** Go to one of our own pages with a one-off message. Never to a URL taken from a form. */
function go(path: string, kind: 'notice' | 'error', message: string): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message.slice(0, 600))}`)
}

function describe(err: unknown): string {
  if (err instanceof ApiError) return [err.message, ...err.problems].join(' · ')
  return 'Something went wrong. Nothing was changed.'
}

async function requireToken(): Promise<string> {
  const token = await adminToken()
  if (!token) go('/admin', 'error', 'Sign in first.')
  return token
}

function roundId(form: FormData): string {
  const id = String(form.get('round_id') ?? '')
  if (!ROUND_ID.test(id)) go('/admin', 'error', 'That is not a valid round.')
  return id
}

export async function signIn(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '').trim()
  if (!token) go('/admin', 'error', 'Enter the admin token.')
  try {
    await admin(token, 'GET', '/session')
  } catch (err) {
    const wrong = err instanceof ApiError && err.status === 401
    go('/admin', 'error', wrong ? 'That token is not right.' : describe(err))
  }
  await rememberAdminToken(token)
  redirect('/admin')
}

export async function signOut(): Promise<void> {
  await forgetAdminToken()
  redirect('/admin')
}

interface Imported {
  round_id: string
  warnings: string[]
  block_reasons: string[]
}
interface Generated {
  run_id: string
  status: string
  created: boolean
  reason: string
  block_reasons: string[]
}

/** Import the six matchups, then forecast them straight away. */
export async function importRound(form: FormData): Promise<void> {
  const token = await requireToken()
  const text = String(form.get('text') ?? '').trim()
  if (!text) go('/admin', 'error', 'Paste the six matchups first.')
  const number = Number(form.get('round_number'))
  const date = String(form.get('round_date') ?? '')
  let imported: Imported
  try {
    imported = await admin<Imported>(token, 'POST', '/rounds/import', {
      text,
      round_number: Number.isInteger(number) && number > 0 ? number : null,
      round_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      confirmed: form.get('confirmed') === 'on',
    })
  } catch (err) {
    go('/admin', 'error', describe(err))
  }
  const page = `/rounds/${imported.round_id}`
  if (imported.block_reasons.length) go(page, 'error', imported.block_reasons.join(' · '))
  try {
    await admin<Generated>(token, 'POST', '/predictions/generate', {
      round_id: imported.round_id,
    })
  } catch (err) {
    go(page, 'error', `Round imported, but the forecast failed: ${describe(err)}`)
  }
  const assumed = imported.warnings.filter((w) => w.startsWith('KICKOFF_ASSUMED')).length
  go(
    page,
    'notice',
    'Round imported and forecast.' +
      (assumed ? ` ${assumed} kick-off time(s) were assumed to be 15:00: check them.` : ''),
  )
}

export async function confirmRound(form: FormData): Promise<void> {
  const token = await requireToken()
  const id = roundId(form)
  try {
    await admin(token, 'POST', `/rounds/${id}/confirm`, {
      source: 'Checked against the Super 6 app (dashboard)',
    })
  } catch (err) {
    go(`/rounds/${id}`, 'error', describe(err))
  }
  go(`/rounds/${id}`, 'notice', 'Fixtures confirmed. The forecast can now be locked.')
}

export async function generateForecast(form: FormData): Promise<void> {
  const token = await requireToken()
  const id = roundId(form)
  let result: Generated
  try {
    result = await admin<Generated>(token, 'POST', '/predictions/generate', {
      round_id: id,
      refresh_data: form.get('refresh_data') === 'on',
    })
  } catch (err) {
    go(`/rounds/${id}`, 'error', describe(err))
  }
  if (result.block_reasons.length) go(`/rounds/${id}`, 'error', result.block_reasons.join(' · '))
  const message = {
    'new forecast': 'New forecast saved.',
    'forecast unchanged': 'Nothing material changed, so the forecast is the same.',
    'already locked': 'This round is locked: its forecast can no longer change.',
  }[result.reason]
  go(`/rounds/${id}`, 'notice', message ?? 'Done.')
}

export async function lockForecast(form: FormData): Promise<void> {
  const token = await requireToken()
  const id = roundId(form)
  const run = String(form.get('run_id') ?? '')
  if (!RUN_ID.test(run)) go(`/rounds/${id}`, 'error', 'That is not a valid forecast.')
  try {
    await admin(token, 'POST', `/runs/${run}/lock`)
  } catch (err) {
    go(`/rounds/${id}`, 'error', describe(err))
  }
  go(`/rounds/${id}`, 'notice', 'Forecast locked. It can no longer be changed.')
}

interface Settled {
  settlements: { missing_fixtures: string[]; metrics: Record<string, unknown> }[]
}

export async function settleRound(form: FormData): Promise<void> {
  const token = await requireToken()
  const id = roundId(form)
  const raw = String(form.get('golden_goal_minute') ?? '').trim()
  const minute = raw === '' ? null : Number(raw)
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute <= 90)) {
    go(`/rounds/${id}`, 'error', 'The Golden Goal minute must be a whole number from 0 to 90.')
  }
  let settled: Settled
  try {
    settled = await admin<Settled>(token, 'POST', `/rounds/${id}/settle`, {
      golden_goal_minute: minute,
    })
  } catch (err) {
    go(`/rounds/${id}`, 'error', describe(err))
  }
  const waiting = settled.settlements.find((s) => s.missing_fixtures.length)
  if (waiting && !Object.keys(waiting.metrics).length) {
    go(
      `/rounds/${id}`,
      'error',
      `Not settled yet: ${waiting.missing_fixtures.length} result(s) are not in the data. ` +
        'Refresh the results, then try again.',
    )
  }
  go(`/rounds/${id}`, 'notice', 'Round settled.')
}
