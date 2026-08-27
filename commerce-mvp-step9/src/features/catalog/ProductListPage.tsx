import { useEffect, useState } from 'react'
import type { CategorySummary, ProductListResultWithAvailability } from '../../../shared/contracts/catalog'
import { fetchCategories, fetchProducts } from './api'
import { ProductCard } from './ProductCard'

const PAGE_SIZE = 12

type Props = {
  onSelectProduct: (slug: string) => void
}

export function ProductListPage({ onSelectProduct }: Props) {
  const [categories, setCategories] = useState<CategorySummary[]>([])
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined)
  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState<string | undefined>(undefined)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<ProductListResultWithAvailability | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '카테고리를 불러오지 못했습니다.'))
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)

    fetchProducts({ categoryId, q, page, pageSize: PAGE_SIZE })
      .then((data) => {
        if (controller.signal.aborted) return
        setResult(data)
        setError(null)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(cause instanceof Error ? cause.message : '상품을 불러오지 못했습니다.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [categoryId, q, page])

  const totalPages = result ? Math.max(1, Math.ceil(result.totalCount / result.pageSize)) : 1

  return (
    <div className="catalog">
      <header className="catalog__header">
        <h1>Commerce-MVP Storefront</h1>
        <form
          className="search-bar"
          onSubmit={(event) => {
            event.preventDefault()
            setPage(1)
            setQ(searchInput.trim() || undefined)
          }}
        >
          <input
            type="search"
            placeholder="상품 검색"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <button type="submit">검색</button>
        </form>
      </header>

      <div className="category-chips">
        <button
          type="button"
          className={categoryId === undefined ? 'chip chip--active' : 'chip'}
          onClick={() => {
            setCategoryId(undefined)
            setPage(1)
          }}
        >
          전체
        </button>
        {categories.map((category) => (
          <button
            key={category.categoryId}
            type="button"
            className={categoryId === category.categoryId ? 'chip chip--active' : 'chip'}
            onClick={() => {
              setCategoryId(category.categoryId)
              setPage(1)
            }}
          >
            {category.name}
          </button>
        ))}
      </div>

      {error && <p className="catalog__error">{error}</p>}

      {loading ? (
        <p className="catalog__status">불러오는 중…</p>
      ) : result && result.items.length === 0 ? (
        <p className="catalog__status">조건에 맞는 상품이 없습니다.</p>
      ) : (
        <div className="product-grid">
          {result?.items.map((product) => (
            <ProductCard key={product.productId} product={product} onSelect={onSelectProduct} />
          ))}
        </div>
      )}

      {result && result.totalCount > 0 && (
        <div className="pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            이전
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            다음
          </button>
        </div>
      )}
    </div>
  )
}
