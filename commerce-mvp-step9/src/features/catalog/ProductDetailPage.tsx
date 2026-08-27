import { useEffect, useState } from 'react'
import type { ProductDetail, ProductVariantSummary } from '../../../shared/contracts/catalog'
import { fetchProductDetail } from './api'
import { formatKrw } from './format'

type Props = {
  slug: string
  onBack: () => void
}

function selectableVariants(variants: ProductVariantSummary[]): ProductVariantSummary[] {
  return variants.filter((variant) => variant.isActive)
}

export function ProductDetailPage({ slug, onBack }: Props) {
  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setProduct(null)

    fetchProductDetail(slug)
      .then((data) => {
        if (controller.signal.aborted) return
        setProduct(data)
        setSelectedVariantId(selectableVariants(data.variants)[0]?.variantId ?? null)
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
  }, [slug])

  const selectedVariant = product?.variants.find((variant) => variant.variantId === selectedVariantId) ?? null

  return (
    <div className="catalog">
      <button type="button" className="back-link" onClick={onBack}>
        ← 목록으로
      </button>

      {loading && <p className="catalog__status">불러오는 중…</p>}
      {error && <p className="catalog__error">{error}</p>}

      {product && (
        <div className="product-detail">
          <div className="product-detail__gallery">
            {product.images.length > 0 ? (
              product.images.map((image) => <img key={image.url} src={image.url} alt={product.name} />)
            ) : (
              <div className="product-card__image-placeholder" />
            )}
          </div>

          <div className="product-detail__info">
            <h1>{product.name}</h1>
            <p className="product-detail__price">
              {selectedVariant ? formatKrw(selectedVariant.price) : '판매 준비 중'}
            </p>
            {product.description && <p className="product-detail__description">{product.description}</p>}

            {selectableVariants(product.variants).length > 0 && (
              <div className="variant-select">
                <p className="variant-select__label">옵션</p>
                <div className="variant-select__options">
                  {selectableVariants(product.variants).map((variant) => (
                    <button
                      key={variant.variantId}
                      type="button"
                      className={
                        variant.variantId === selectedVariantId
                          ? 'chip chip--active'
                          : 'chip'
                      }
                      onClick={() => setSelectedVariantId(variant.variantId)}
                    >
                      {variant.optionName ?? variant.skuCode}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
