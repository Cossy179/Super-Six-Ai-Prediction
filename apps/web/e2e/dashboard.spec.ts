import { expect, test } from '@playwright/test'

import { ADMIN_TOKEN } from '../playwright.config'

// One browser session through the whole product, against invented demo data:
// read the forecast, open a match, check a settled round, then do the admin steps.
test.describe.configure({ mode: 'serial' })

test('the upcoming round shows six picks, both modes and the Golden Goal', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Round 2')
  await expect(page.getByText('Fixtures not confirmed')).toBeVisible()
  await expect(page.getByText('Not locked: picks can still change')).toBeVisible()
  await expect(page.locator('.pick')).toHaveCount(6)
  await expect(page.locator('.entry-text')).toContainText('Golden Goal: minute')
  await expect(page.getByText('Synthetic demo data')).toBeVisible()
  // Nothing administrative is offered to a visitor.
  await expect(page.getByRole('button', { name: /confirm/i })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /lock/i })).toHaveCount(0)

  await page.getByRole('link', { name: 'Jackpot', exact: true }).click()
  await expect(page).toHaveURL(/mode=jackpot/)
  await expect(page.locator('.scorepill--jackpot')).toHaveCount(6)

  await page.getByRole('link', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.pick .scorepill')).toHaveCount(12)
  await expect(page.getByText('Points mode expects')).toBeVisible()
})

test('a match page shows the score grid, the odds used and the reasoning', async ({ page }) => {
  await page.goto('/')
  await page.locator('.pick__teams').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(' v ')
  await expect(page.getByRole('heading', { name: 'Who wins' })).toBeVisible()
  await expect(page.locator('.scoregrid td')).toHaveCount(49)
  await expect(page.locator('.scoregrid td.is-points')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Bookmaker odds used' })).toBeVisible()
  await expect(page.getByText('Downloaded by this system')).toBeVisible()
  await expect(page.getByText(/This forecast is built from bookmaker odds/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent results' })).toBeVisible()
  await page.getByRole('link', { name: /Round 2/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Round 2')
})

test('a settled round shows the results, the points and the Golden Goal answer', async ({ page }) => {
  await page.goto('/rounds')
  await page.getByRole('link', { name: 'Round 1' }).click()
  await expect(page.getByText('Forecast locked')).toBeVisible()
  await expect(page.getByText('Settled', { exact: true })).toBeVisible()
  await expect(page.getByText('Points scored')).toBeVisible()
  await expect(page.getByText(/Finished/)).toHaveCount(6)
  await expect(page.getByText('minute 9')).toBeVisible()
})

test('performance and data health are visible', async ({ page }) => {
  await page.goto('/performance')
  await expect(page.getByRole('heading', { name: 'Real rounds' })).toBeVisible()
  const row = page.getByRole('row', { name: /Round 1/ })
  await expect(row.getByText('Locked')).toBeVisible()
  await expect(page.getByText('Forecasts are estimates, never guarantees.').first()).toBeVisible()

  await page.goto('/health')
  await expect(page.getByRole('heading', { name: 'Checks' })).toBeVisible()
  await expect(page.getByText('Reachable')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Data credits' })).toBeVisible()
})

test('an admin can confirm, lock and add a round; a wrong token is refused', async ({ page }) => {
  await page.goto('/admin')
  await page.getByLabel('Admin token').fill('not-the-token')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('That token is not right.')

  await page.getByLabel('Admin token').fill(ADMIN_TOKEN)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Add a round' })).toBeVisible()

  // Confirm the fixtures, then lock the forecast.
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Lock this forecast' })).toHaveCount(0)
  await page.getByRole('button', { name: 'They match the app: confirm' }).click()
  await expect(page.getByRole('status')).toContainText('Fixtures confirmed')
  await expect(page.getByText('Fixtures confirmed', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lock this forecast' }).click()
  await expect(page.getByRole('status')).toContainText('Forecast locked')
  await expect(page.getByText('Forecast locked', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Update the forecast/ })).toHaveCount(0)

  // Add a new round from six pasted matchups: it is imported and forecast in one step.
  const later = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10)
  await page.goto('/admin')
  await page
    .getByLabel('The six matches, as the Super 6 app lists them')
    .fill(
      [0, 2, 4, 6, 8, 10].map((i) => `Team ${String(i).padStart(2, '0')} v Team ${String(i + 1).padStart(2, '0')}`).join('\n'),
    )
  await page.getByLabel('Round number').fill('3')
  await page.getByLabel('Main match day').fill(later)
  await page.getByRole('button', { name: 'Add the round and forecast it' }).click()
  await expect(page.getByRole('status')).toContainText('Round imported and forecast.')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Round 3')
  await expect(page.locator('.pick')).toHaveCount(6)
  await expect(page.getByText('Fixtures not confirmed')).toBeVisible()

  await page.goto('/admin')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByLabel('Admin token')).toBeVisible()
})

test('an unknown address gets a clear not-found page', async ({ page }) => {
  const res = await page.goto('/rounds/no-such-round')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
})
