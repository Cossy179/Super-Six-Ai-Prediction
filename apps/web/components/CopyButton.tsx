'use client'

import { useState } from 'react'

export function CopyButton({ text, label = 'Copy picks' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed') // e.g. clipboard blocked: the text is on the page to select by hand
    }
    setTimeout(() => setState('idle'), 2500)
  }
  return (
    <button type="button" className="btn btn--small" onClick={copy} aria-live="polite">
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Select the text instead' : label}
    </button>
  )
}
