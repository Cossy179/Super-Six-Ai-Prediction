'use client'

import { useEffect, useState } from 'react'

function describe(ms: number): string {
  if (ms <= 0) return 'deadline passed'
  const minutes = Math.floor(ms / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days > 0) return `in ${days}d ${hours}h`
  if (hours > 0) return `in ${hours}h ${minutes % 60}m`
  return `in ${Math.max(minutes, 1)}m`
}

/** Time left until the deadline. Starts from the server's clock, then keeps itself current. */
export function Countdown({ deadline, serverNow }: { deadline: string; serverNow: string }) {
  const target = new Date(deadline).getTime()
  const [now, setNow] = useState(() => new Date(serverNow).getTime())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 30_000)
    return () => clearInterval(timer)
  }, [])
  return <span className="num">{describe(target - now)}</span>
}
