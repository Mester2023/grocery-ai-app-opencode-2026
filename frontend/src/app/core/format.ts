/** ₹ formatting for integer-rupee backend amounts (backend stores whole rupees). */
const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function inr(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

/** Whole-percent discount of selling price vs MRP; 0 when MRP is not above selling price. */
export function discountPct(mrpInr: number, sellingPriceInr: number): number {
  if (mrpInr <= 0 || sellingPriceInr >= mrpInr) return 0;
  return Math.round(((mrpInr - sellingPriceInr) / mrpInr) * 100);
}

export function categoryIcon(slug: string): string {
  const icons: Record<string, string> = {
    'fruits-vegetables': '🥬',
    'dairy-bakery': '🥛',
    'staples-atta-rice': '🍚',
    'masalas-oils-dry-fruits': '🌶️',
    'snacks-branded-foods': '🍪',
    beverages: '🥤',
  };
  return icons[slug] ?? '🛒';
}
