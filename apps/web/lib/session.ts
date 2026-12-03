import 'server-only'

import { cookies, headers } from 'next/headers'

// The admin token lives in an httpOnly cookie: page scripts can never read it, and it is
// sent only on same-site requests. The API checks it on every admin call.
const COOKIE = 's6_admin'
const EIGHT_HOURS = 60 * 60 * 8

export async function adminToken(): Promise<string | null> {
  return (await cookies()).get(COOKIE)?.value || null
}

export async function rememberAdminToken(token: string): Promise<void> {
  const https = ((await headers()).get('x-forwarded-proto') ?? 'http') === 'https'
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: https,
    path: '/',
    maxAge: EIGHT_HOURS,
  })
}

export async function forgetAdminToken(): Promise<void> {
  ;(await cookies()).delete(COOKIE)
}
