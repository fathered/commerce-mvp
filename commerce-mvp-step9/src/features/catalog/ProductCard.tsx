import type { ProductSummary } from '../../../shared/contracts/catalog'
import { formatPriceRange } from './format'

type Props = {
  product: ProductSummary
  onSelect: (slug: string) => void
}

export function ProductCard({ product, onSelect }: Props) {
  return (
    <button type="button" className="product-card" onClick={() => onSelect(product.slug)}>
      <div className="product-card__image">
        {product.primaryImageUrl ? (
          <img src={product.primaryImageUrl} alt={product.name} loading="lazy" />
        ) : (
          <div className="product-card__image-placeholder" />
        )}
      </div>
      <p className="product-card__name">{product.name}</p>
      <p className="product-card__price">{formatPriceRange(product.minPrice, product.maxPrice)}</p>
    </button>
  )
}
