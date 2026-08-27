import { useEffect, useState } from 'react'

type Health = {
  status: 'ok'
  service: string
  version: string
}

export function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/v1/health', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Health check failed: ${response.status}`)
        }
        return (await response.json()) as { data: Health }
      })
      .then(({ data }) => setHealth(data))
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === 'AbortError') return
        setError(cause instanceof Error ? cause.message : 'Unknown error')
      })

    return () => controller.abort()
  }, [])

  return (
    <main className="shell">
      <section className="card">
        <p className="eyebrow">Commerce-MVP · Step 9</p>
        <h1>Executable Foundation</h1>
        <p>
          React/Vite SPA와 Cloudflare Worker API가 같은 프로젝트에서 동작하는
          최소 실행 기반입니다.
        </p>
        <dl>
          <div>
            <dt>API</dt>
            <dd>{health ? `${health.status} · ${health.service}` : error ?? 'checking…'}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{health?.version ?? '—'}</dd>
          </div>
        </dl>
      </section>
    </main>
  )
}
