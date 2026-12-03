'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/', label: 'This round' },
  { href: '/rounds', label: 'Past rounds' },
  { href: '/performance', label: 'Performance' },
  { href: '/health', label: 'Data health' },
  { href: '/admin', label: 'Admin' },
]

export function Nav() {
  const path = usePathname()
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map(({ href, label }) => {
        const here = href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`)
        return (
          <Link key={href} href={href} aria-current={here ? 'page' : undefined}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
