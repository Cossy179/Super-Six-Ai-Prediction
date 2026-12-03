'use client'

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <section className="card empty" role="alert">
      <h1>The forecasts can&apos;t be loaded</h1>
      <p style={{ marginTop: 10 }}>
        The dashboard could not get an answer from the forecasting service. Check that it is
        running, then try again.
      </p>
      <p className="small" style={{ marginTop: 6 }}>
        {error.message}
      </p>
      <p style={{ marginTop: 14 }}>
        <button className="btn btn--primary" onClick={reset}>
          Try again
        </button>
      </p>
    </section>
  )
}
