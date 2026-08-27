import type { ProductSummaryWithAvailability } from '../../../shared/contracts/catalog'
import { formatPriceRange } from './format'

type Props = {
  product: ProductSummaryWithAvailability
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
        {!product.inStock && <span className="stock-badge">품절</span>}
      </div>
      <p className="product-card__name">{product.name}</p>
      <p className="product-card__price">{formatPriceRange(product.minPrice, product.maxPrice)}</p>
    </button>
  )
}
