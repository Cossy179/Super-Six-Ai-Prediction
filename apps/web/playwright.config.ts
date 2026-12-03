import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

// End-to-end tests: a freshly seeded demo database (invented teams), the real API and the
// built dashboard. `PYTHON` is the interpreter that has super6 installed.
const PYTHON = process.env.PYTHON ?? 'python'
const API_PORT = 8111
const WEB_PORT = 3111
const DEMO = path.join(__dirname, '.e2e-demo')
export const ADMIN_TOKEN = 'e2e-admin-token-0123456789abcdef'

export default defineConfig({
  testDir: './e2e',
  workers: 1, // the tests share one database and change it in order
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command:
        `rm -rf "${DEMO}" && ${PYTHON} ../../scripts/seed_demo.py "${DEMO}" && ` +
        `SUPER6_HOME="${DEMO}" SUPER6_ADMIN_TOKEN=${ADMIN_TOKEN} ` +
        `${PYTHON} -m super6.cli serve --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        'npm run build && cp -r .next/static .next/standalone/.next/ && ' +
        'node .next/standalone/server.js',
      env: {
        SUPER6_API_URL: `http://127.0.0.1:${API_PORT}`,
        PORT: String(WEB_PORT),
        HOSTNAME: '127.0.0.1',
        NEXT_TELEMETRY_DISABLED: '1',
      },
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
})
