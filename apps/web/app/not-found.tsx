import Link from 'next/link'

export default function NotFound() {
  return (
    <section className="card empty">
      <h1>Not found</h1>
      <p style={{ marginTop: 10 }}>There is no round or match at this address.</p>
      <p style={{ marginTop: 14 }}>
        <Link className="btn" href="/">
          Back to this round
        </Link>
      </p>
    </section>
  )
}
