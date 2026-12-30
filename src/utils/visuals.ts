import { Product, StockUnit } from '../types/stock';

export function getCategoryVisual(category: string): {
  emoji: string;
  bg: string;
  headerBg: string;
  text: string;
} {
  const key = category.toLowerCase();
  if (key.includes('sweet') || key.includes('laddu') || key.includes('pak')) {
    return { emoji: '🍬', bg: 'bg-amber-100', headerBg: 'bg-amber-50/70', text: 'text-amber-800' };
  }
  if (key.includes('snack') || key.includes('mix') || key.includes('murukku')) {
    return { emoji: '🥨', bg: 'bg-orange-100', headerBg: 'bg-orange-50/70', text: 'text-orange-800' };
  }
  if (key.includes('cake')) {
    return { emoji: '🎂', bg: 'bg-pink-100', headerBg: 'bg-pink-50/70', text: 'text-pink-800' };
  }
  if (key.includes('bakery') || key.includes('puff') || key.includes('bread')) {
    return { emoji: '🥐', bg: 'bg-yellow-100', headerBg: 'bg-yellow-50/70', text: 'text-yellow-800' };
  }
  if (key.includes('raw') || key.includes('flour') || key.includes('ghee')) {
    return { emoji: '🌾', bg: 'bg-emerald-100', headerBg: 'bg-emerald-50/70', text: 'text-emerald-800' };
  }
  if (key.includes('pack') || key.includes('box')) {
    return { emoji: '📦', bg: 'bg-indigo-100', headerBg: 'bg-indigo-50/70', text: 'text-indigo-800' };
  }
  return { emoji: '🧁', bg: 'bg-slate-100', headerBg: 'bg-slate-50', text: 'text-slate-800' };
}

export interface FreshnessInfo {
  status: 'fresh' | 'soon' | 'expired';
  label: string;
  badgeClass: string;
}

export function getFreshnessInfo(
  product: Product,
  warningDays = 2
): FreshnessInfo | null {
  if (product.kind === 'raw' || !product.shelfLifeDays || !product.lastBatchDate) {
    return null;
  }
  if (product.currentStock <= 0) {
    return null;
  }

  const ageMs = Date.now() - new Date(product.lastBatchDate).getTime();
  const ageDays = ageMs / (24 * 3600 * 1000);
  const shelf = product.shelfLifeDays;
  const warnBefore = Math.max(0.5, warningDays);

  if (ageDays >= shelf) {
    return {
      status: 'expired',
      label: 'Old / Check',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    };
  }

  if (ageDays >= Math.max(0.5, shelf - warnBefore)) {
    return {
      status: 'soon',
      label: 'Sell Fast',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    };
  }

  return {
    status: 'fresh',
    label: 'Fresh',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
}

export function roundQty(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatStockBadge(qty: number, unit: StockUnit): string {
  return `${roundQty(qty)} ${unit}`;
}
