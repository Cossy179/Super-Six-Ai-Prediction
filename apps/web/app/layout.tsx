import type { Metadata, Viewport } from 'next'
import Link from 'next/link'

import { Nav } from '@/components/Nav'

import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Super 6 AI', template: '%s · Super 6 AI' },
  description: 'Independent score forecasts for the six fixtures in a Super 6 round.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

// Every page shows live forecasts and results, so nothing is rendered ahead of time.
export const dynamic = 'force-dynamic'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="brand">
              Super 6 <span>AI</span>
            </Link>
            <Nav />
          </div>
        </header>
        <main id="main" className="wrap">
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <p>
              Forecasts are estimates, never guarantees. You enter the picks yourself in the
              official Super 6 app: this tool never submits anything.
            </p>
            <p>
              An independent analysis tool, not affiliated with or endorsed by Sky. Results and
              odds: Football-Data.co.uk. Goal times: openfootball (CC0).
            </p>
          </div>
        </footer>
      </body>
    </html>
  )
}
