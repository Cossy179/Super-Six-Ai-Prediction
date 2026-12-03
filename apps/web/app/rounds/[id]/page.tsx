import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RoundPage, type SearchParams } from '@/components/RoundPage'
import { api } from '@/lib/api'
import { roundTitle } from '@/lib/format'

type Params = Promise<{ id: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: roundTitle((await params).id) }
}

export default async function RoundRoute({
  params,
  searchParams,
}: {
  params: Params
  searchParams: SearchParams
}) {
  const { id } = await params
  const round = /^[a-z0-9][a-z0-9._-]{2,63}$/.test(id) ? await api.round(id) : null
  if (!round) notFound()
  return <RoundPage round={round} searchParams={searchParams} basePath={`/rounds/${id}`} />
}
