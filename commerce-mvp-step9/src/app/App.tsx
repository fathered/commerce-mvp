import { useEffect, useState } from 'react'
import { ProductDetailPage } from '../features/catalog/ProductDetailPage'
import { ProductListPage } from '../features/catalog/ProductListPage'

type Route = { name: 'list' } | { name: 'detail'; slug: string }

function parseHash(hash: string): Route {
  const match = hash.match(/^#\/products\/(.+)$/)
  return match ? { name: 'detail', slug: decodeURIComponent(match[1] ?? '') } : { name: 'list' }
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  if (route.name === 'detail') {
    return (
      <ProductDetailPage
        slug={route.slug}
        onBack={() => {
          window.location.hash = ''
        }}
      />
    )
  }

  return (
    <ProductListPage
      onSelectProduct={(slug) => {
        window.location.hash = `/products/${encodeURIComponent(slug)}`
      }}
    />
  )
}
