export function formatKrw(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`
}

export function formatPriceRange(min: number | null, max: number | null): string {
  if (min === null || max === null) return '판매 준비 중'
  if (min === max) return formatKrw(min)
  return `${formatKrw(min)} ~ ${formatKrw(max)}`
}
