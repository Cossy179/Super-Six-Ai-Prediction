/** A one-off message carried in the URL after an admin action. Shown as plain text. */
export function Flash({ notice, error }: { notice?: string; error?: string }) {
  if (!notice && !error) return null
  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      {error && (
        <p className="banner banner--bad" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="banner banner--ok" role="status">
          {notice}
        </p>
      )}
    </div>
  )
}
