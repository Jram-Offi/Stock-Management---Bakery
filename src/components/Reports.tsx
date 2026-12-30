import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Share2,
  Check,
  AlertTriangle,
  ChefHat,
  Trash2,
  Clock,
  TrendingUp,
  PieChart,
  BarChart3,
  Flame,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Printer,
  CalendarClock,
  Users,
  Truck,
  PackageX,
  IndianRupee,
  Activity,
} from 'lucide-react';
import { AdvanceOrder, Product, StockMovement, StoreSettings } from '../types/stock';
import {
  buildWhatsAppSummary,
  downloadInventoryCsv,
  downloadLedgerCsv,
  downloadOrdersCsv,
  formatWhatsAppPhone,
} from '../utils/export';
import { getFreshnessInfo, roundQty } from '../utils/visuals';

interface ReportsProps {
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
}

type ReportPeriod = 'day' | 'week' | 'month' | 'year' | 'all';
type ReportSection = 'overview' | 'sales' | 'stock' | 'orders';

interface FlowSlice {
  key: string;
  label: string;
  value: number;
  color: string;
  bgClass: string;
  textClass: string;
}

interface TrendBucket {
  key: string;
  label: string;
  sales: number;
  produced: number;
  inQty: number;
  waste: number;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function getDateRange(period: ReportPeriod, anchor: Date): {
  start: Date | null;
  end: Date | null;
  label: string;
} {
  if (period === 'day') {
    const start = startOfDay(anchor);
    const end = endOfDay(anchor);
    return {
      start,
      end,
      label: anchor.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };
  }
  if (period === 'week') {
    const end = endOfDay(anchor);
    const start = startOfDay(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 6));
    const fmt = (dt: Date) =>
      dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return {
      start,
      end,
      label: `${fmt(start)} – ${fmt(end)} ${end.getFullYear()}`,
    };
  }
  if (period === 'month') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
    return {
      start,
      end,
      label: anchor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    };
  }
  if (period === 'year') {
    const start = new Date(anchor.getFullYear(), 0, 1, 0, 0, 0, 0);
    const end = new Date(anchor.getFullYear(), 11, 31, 23, 59, 59, 999);
    return {
      start,
      end,
      label: `Year ${anchor.getFullYear()}`,
    };
  }
  return { start: null, end: null, label: 'All Recorded History' };
}

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const Reports: React.FC<ReportsProps> = ({
  products,
  movements,
  orders,
  settings,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [section, setSection] = useState<ReportSection>('overview');
  const [copied, setCopied] = useState(false);
  const [activeSliceKey, setActiveSliceKey] = useState<string | null>(null);
  const [activeCatName, setActiveCatName] = useState<string | null>(null);
  const [activeTrendKey, setActiveTrendKey] = useState<string | null>(null);

  const lang = settings.language ?? 'en';
  const currency = settings.currency || '₹';

  // Animated sliding pill refs for Period Switcher
  const periodRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [periodPill, setPeriodPill] = useState<{ left: number; width: number }>({
    left: 4,
    width: 0,
  });

  useLayoutEffect(() => {
    const update = () => {
      const el = periodRefs.current[period];
      if (el) {
        setPeriodPill({ left: el.offsetLeft, width: el.offsetWidth });
      }
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [period, lang]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const range = useMemo(() => getDateRange(period, anchorDate), [period, anchorDate]);

  const shiftAnchor = (dir: -1 | 1) => {
    setActiveTrendKey(null);
    setAnchorDate((prev) => {
      const d = new Date(prev);
      if (period === 'day') d.setDate(d.getDate() + dir);
      else if (period === 'week') d.setDate(d.getDate() + dir * 7);
      else if (period === 'month') d.setMonth(d.getMonth() + dir);
      else if (period === 'year') d.setFullYear(d.getFullYear() + dir);
      return d;
    });
  };

  // Filtered movements & orders inside the chosen period
  const periodMovs = useMemo(() => {
    if (!range.start || !range.end) return movements;
    const sMs = range.start.getTime();
    const eMs = range.end.getTime();
    return movements.filter((m) => {
      const t = new Date(m.createdAt).getTime();
      return t >= sMs && t <= eMs;
    });
  }, [movements, range]);

  const periodOrders = useMemo(() => {
    if (!range.start || !range.end) return orders;
    const sMs = range.start.getTime();
    const eMs = range.end.getTime();
    return orders.filter((o) => {
      const createdMs = new Date(o.createdAt).getTime();
      const pickupMs = new Date(`${o.pickupDate}T12:00:00`).getTime();
      return (createdMs >= sMs && createdMs <= eMs) || (pickupMs >= sMs && pickupMs <= eMs);
    });
  }, [orders, range]);

  // Core Period KPIs
  const periodMetrics = useMemo(() => {
    let producedQty = 0;
    let inQty = 0;
    let outQty = 0;
    let wasteQty = 0;
    let salesRevenue = 0;
    let grossProfit = 0;
    let purchaseCost = 0;
    let wasteCost = 0;
    let salesCount = 0;

    for (const m of periodMovs) {
      const absQty = Math.abs(m.quantity);
      const prod = productMap.get(m.productId);
      const costUnit = prod?.costPrice ?? 0;
      const sellUnit = m.unitPrice ?? prod?.sellingPrice ?? 0;

      if (m.type === 'PRODUCTION') {
        producedQty += absQty;
      } else if (m.type === 'IN') {
        inQty += absQty;
        purchaseCost += absQty * costUnit;
      } else if (m.type === 'OUT') {
        outQty += absQty;
        if (!prod || prod.kind === 'finished') {
          const rev = m.lineTotal && m.lineTotal > 0 ? m.lineTotal : absQty * sellUnit;
          salesRevenue += rev;
          grossProfit += rev - absQty * costUnit;
          salesCount += 1;
        }
      } else if (m.type === 'WASTE') {
        wasteQty += absQty;
        wasteCost += absQty * costUnit;
      }
    }

    const netProfit = Math.round(grossProfit - wasteCost);
    const roundedSales = Math.round(salesRevenue);
    const marginPct = roundedSales > 0 ? Math.round((netProfit / roundedSales) * 100) : 0;

    return {
      producedQty: roundQty(producedQty),
      inQty: roundQty(inQty),
      outQty: roundQty(outQty),
      wasteQty: roundQty(wasteQty),
      salesRevenue: roundedSales,
      grossProfit: Math.round(grossProfit),
      netProfit,
      marginPct,
      purchaseCost: Math.round(purchaseCost),
      wasteCost: Math.round(wasteCost),
      salesCount,
    };
  }, [periodMovs, productMap]);

  // Live Inventory Value (Current Snapshot)
  const totalCostValue = Math.round(
    products.reduce((s, p) => s + p.currentStock * p.costPrice, 0)
  );
  const totalRetailValue = Math.round(
    products.reduce((s, p) => s + p.currentStock * p.sellingPrice, 0)
  );

  // Orders Summary for Period
  const orderStats = useMemo(() => {
    const total = periodOrders.reduce((s, o) => s + o.totalAmount, 0);
    const advance = periodOrders.reduce((s, o) => s + o.advancePaid, 0);
    const pendingBalance = periodOrders
      .filter((o) => o.status !== 'delivered')
      .reduce((s, o) => s + Math.max(0, o.totalAmount - o.advancePaid), 0);
    const delivered = periodOrders.filter((o) => o.status === 'delivered').length;
    const ready = periodOrders.filter((o) => o.status === 'ready').length;
    const pending = periodOrders.filter((o) => o.status === 'pending').length;
    return { total, advance, pendingBalance, delivered, ready, pending };
  }, [periodOrders]);

  // Period Trend Buckets (Sales ₹ vs Activity)
  const trendBuckets = useMemo<TrendBucket[]>(() => {
    const getSaleAmount = (m: StockMovement) => {
      if (m.type !== 'OUT') return 0;
      const p = productMap.get(m.productId);
      if (p && p.kind !== 'finished') return 0;
      return m.lineTotal && m.lineTotal > 0
        ? m.lineTotal
        : Math.abs(m.quantity) * (m.unitPrice ?? p?.sellingPrice ?? 0);
    };

    if (period === 'day') {
      const slots = [
        { key: '6', label: '6-9a', min: 0, max: 8 },
        { key: '9', label: '9-12p', min: 9, max: 11 },
        { key: '12', label: '12-3p', min: 12, max: 14 },
        { key: '15', label: '3-6p', min: 15, max: 17 },
        { key: '18', label: '6-9p', min: 18, max: 20 },
        { key: '21', label: '9p+', min: 21, max: 23 },
      ];
      return slots.map((slot) => {
        const rows = periodMovs.filter((m) => {
          const hr = new Date(m.createdAt).getHours();
          return hr >= slot.min && hr <= slot.max;
        });
        return {
          key: slot.key,
          label: slot.label,
          sales: Math.round(rows.reduce((s, m) => s + getSaleAmount(m), 0)),
          produced: roundQty(rows.filter((m) => m.type === 'PRODUCTION').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          inQty: roundQty(rows.filter((m) => m.type === 'IN').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          waste: roundQty(rows.filter((m) => m.type === 'WASTE').reduce((s, m) => s + Math.abs(m.quantity), 0)),
        };
      });
    }

    if (period === 'week') {
      const days: TrendBucket[] = [];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - i);
        const dtStr = dt.toDateString();
        const rows = periodMovs.filter((m) => new Date(m.createdAt).toDateString() === dtStr);
        days.push({
          key: dtStr,
          label: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
          sales: Math.round(rows.reduce((s, m) => s + getSaleAmount(m), 0)),
          produced: roundQty(rows.filter((m) => m.type === 'PRODUCTION').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          inQty: roundQty(rows.filter((m) => m.type === 'IN').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          waste: roundQty(rows.filter((m) => m.type === 'WASTE').reduce((s, m) => s + Math.abs(m.quantity), 0)),
        });
      }
      return days;
    }

    if (period === 'month') {
      const daysInMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0).getDate();
      const blocks = [
        { key: 'b1', label: '1-5', min: 1, max: 5 },
        { key: 'b2', label: '6-10', min: 6, max: 10 },
        { key: 'b3', label: '11-15', min: 11, max: 15 },
        { key: 'b4', label: '16-20', min: 16, max: 20 },
        { key: 'b5', label: '21-25', min: 21, max: 25 },
        { key: 'b6', label: `26-${daysInMonth}`, min: 26, max: daysInMonth },
      ];
      return blocks.map((b) => {
        const rows = periodMovs.filter((m) => {
          const day = new Date(m.createdAt).getDate();
          return day >= b.min && day <= b.max;
        });
        return {
          key: b.key,
          label: b.label,
          sales: Math.round(rows.reduce((s, m) => s + getSaleAmount(m), 0)),
          produced: roundQty(rows.filter((m) => m.type === 'PRODUCTION').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          inQty: roundQty(rows.filter((m) => m.type === 'IN').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          waste: roundQty(rows.filter((m) => m.type === 'WASTE').reduce((s, m) => s + Math.abs(m.quantity), 0)),
        };
      });
    }

    if (period === 'year') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return months.map((label, idx) => {
        const rows = periodMovs.filter((m) => new Date(m.createdAt).getMonth() === idx);
        return {
          key: `m-${idx}`,
          label,
          sales: Math.round(rows.reduce((s, m) => s + getSaleAmount(m), 0)),
          produced: roundQty(rows.filter((m) => m.type === 'PRODUCTION').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          inQty: roundQty(rows.filter((m) => m.type === 'IN').reduce((s, m) => s + Math.abs(m.quantity), 0)),
          waste: roundQty(rows.filter((m) => m.type === 'WASTE').reduce((s, m) => s + Math.abs(m.quantity), 0)),
        };
      });
    }

    // All Time: group by YYYY-MM
    const map = new Map<string, TrendBucket>();
    for (const m of periodMovs) {
      const dt = new Date(m.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const existing = map.get(key) ?? {
        key,
        label: dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        sales: 0,
        produced: 0,
        inQty: 0,
        waste: 0,
      };
      existing.sales += Math.round(getSaleAmount(m));
      if (m.type === 'PRODUCTION') existing.produced = roundQty(existing.produced + Math.abs(m.quantity));
      if (m.type === 'IN') existing.inQty = roundQty(existing.inQty + Math.abs(m.quantity));
      if (m.type === 'WASTE') existing.waste = roundQty(existing.waste + Math.abs(m.quantity));
      map.set(key, existing);
    }
    const sorted = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    return sorted.length > 0
      ? sorted
      : [{ key: 'empty', label: 'No Data', sales: 0, produced: 0, inQty: 0, waste: 0 }];
  }, [period, anchorDate, periodMovs, productMap]);

  const maxTrendSales = Math.max(1, ...trendBuckets.map((b) => b.sales));
  const maxTrendProd = Math.max(1, ...trendBuckets.map((b) => b.produced + b.inQty));
  const selectedTrend =
    trendBuckets.find((b) => b.key === activeTrendKey) ??
    trendBuckets.reduce<TrendBucket | null>(
      (best, cur) => (!best || cur.sales + cur.produced > best.sales + best.produced ? cur : best),
      null
    );

  // Stock Flow Donut
  const flowSlices: FlowSlice[] = [
    {
      key: 'PRODUCTION',
      label: lang === 'ta' ? 'தயாரிப்பு' : 'Made',
      value: periodMetrics.producedQty,
      color: '#1B8CD6',
      bgClass: 'bg-[#1B8CD6]',
      textClass: 'text-[#1177BD]',
    },
    {
      key: 'IN',
      label: lang === 'ta' ? 'ஸ்டாக் உள்' : 'Stock IN',
      value: periodMetrics.inQty,
      color: '#279970',
      bgClass: 'bg-[#279970]',
      textClass: 'text-[#1F835F]',
    },
    {
      key: 'OUT',
      label: lang === 'ta' ? 'விற்பனை / வெளி' : 'Stock OUT',
      value: periodMetrics.outQty,
      color: '#DE5260',
      bgClass: 'bg-[#DE5260]',
      textClass: 'text-[#C43B49]',
    },
    {
      key: 'WASTE',
      label: lang === 'ta' ? 'வீண்' : 'Waste',
      value: periodMetrics.wasteQty,
      color: '#F97316',
      bgClass: 'bg-orange-500',
      textClass: 'text-orange-600',
    },
  ];
  const totalFlow = flowSlices.reduce((s, f) => s + f.value, 0);
  const activeSlice = flowSlices.find((s) => s.key === activeSliceKey) ?? null;

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;
  const donutSegments = flowSlices.map((slice) => {
    const pct = totalFlow > 0 ? slice.value / totalFlow : 0;
    const dash = pct * circumference;
    const offset = runningOffset;
    runningOffset += dash;
    return { ...slice, pct, dash, offset };
  });

  // Category Stock Valuation
  const categoryStats = useMemo(() => {
    const map = new Map<string, { count: number; costValue: number; retailValue: number }>();
    for (const p of products) {
      const curr = map.get(p.category) ?? { count: 0, costValue: 0, retailValue: 0 };
      curr.count += 1;
      curr.costValue += p.currentStock * p.costPrice;
      curr.retailValue += p.currentStock * p.sellingPrice;
      map.set(p.category, curr);
    }
    return Array.from(map.entries())
      .map(([name, data]) => ({
        name,
        shortName: name.replace(' & Puffs', '').replace(' Materials', ''),
        count: data.count,
        costValue: Math.round(data.costValue),
        retailValue: Math.round(data.retailValue),
      }))
      .sort((a, b) => b.retailValue - a.retailValue);
  }, [products]);
  const maxChartVal = Math.max(1, ...categoryStats.map((c) => Math.max(c.costValue, c.retailValue)));
  const selectedCategory =
    categoryStats.find((c) => c.name === activeCatName) ?? categoryStats[0] ?? null;

  // Item-wise Sales & Profit Report (period filtered)
  const itemSales = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; unit: string; outQty: number; prodQty: number; revenue: number; profit: number }
    >();
    for (const m of periodMovs) {
      const prod = productMap.get(m.productId);
      const curr = map.get(m.productId) ?? {
        id: m.productId,
        name: m.productName,
        unit: m.unit,
        outQty: 0,
        prodQty: 0,
        revenue: 0,
        profit: 0,
      };
      const abs = Math.abs(m.quantity);
      if (m.type === 'PRODUCTION') curr.prodQty += abs;
      if (m.type === 'OUT' && (!prod || prod.kind === 'finished')) {
        const rev = m.lineTotal && m.lineTotal > 0 ? m.lineTotal : abs * (m.unitPrice ?? prod?.sellingPrice ?? 0);
        const cost = abs * (prod?.costPrice ?? 0);
        curr.outQty += abs;
        curr.revenue += rev;
        curr.profit += rev - cost;
      }
      map.set(m.productId, curr);
    }
    return Array.from(map.values())
      .filter((i) => i.outQty > 0 || i.prodQty > 0)
      .sort((a, b) => b.revenue - a.revenue || b.outQty - a.outQty);
  }, [periodMovs, productMap]);
  const maxItemRev = Math.max(1, ...itemSales.map((i) => i.revenue || i.outQty));

  // Slow / Dead Stock (finished items with 0 sales in selected period)
  const slowItems = useMemo(() => {
    const soldIds = new Set(itemSales.filter((i) => i.outQty > 0).map((i) => i.id));
    return products.filter((p) => p.kind === 'finished' && !soldIds.has(p.id));
  }, [products, itemSales]);

  // Wastage Breakdown by Reason
  const wasteReasons = useMemo(() => {
    const map = new Map<string, { reason: string; qty: number; loss: number }>();
    for (const m of periodMovs) {
      if (m.type !== 'WASTE') continue;
      const reason = m.party || 'Unspecified';
      const prod = productMap.get(m.productId);
      const curr = map.get(reason) ?? { reason, qty: 0, loss: 0 };
      const abs = Math.abs(m.quantity);
      curr.qty = roundQty(curr.qty + abs);
      curr.loss += Math.round(abs * (prod?.costPrice ?? 0));
      map.set(reason, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.loss - a.loss);
  }, [periodMovs, productMap]);
  const maxWasteLoss = Math.max(1, ...wasteReasons.map((w) => w.loss));

  // Supplier Purchase Summary (IN entries)
  const supplierPurchases = useMemo(() => {
    const map = new Map<string, { supplier: string; count: number; totalQty: number; estCost: number }>();
    for (const m of periodMovs) {
      if (m.type !== 'IN') continue;
      const supplier = m.party || 'Direct Purchase';
      const prod = productMap.get(m.productId);
      const curr = map.get(supplier) ?? { supplier, count: 0, totalQty: 0, estCost: 0 };
      const abs = Math.abs(m.quantity);
      curr.count += 1;
      curr.totalQty = roundQty(curr.totalQty + abs);
      curr.estCost += Math.round(abs * (prod?.costPrice ?? 0));
      map.set(supplier, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.estCost - a.estCost);
  }, [periodMovs, productMap]);

  // Staff Activity Report
  const staffStats = useMemo(() => {
    const map = new Map<
      string,
      { name: string; entries: number; prodQty: number; salesAmt: number }
    >();
    for (const m of periodMovs) {
      const prod = productMap.get(m.productId);
      const curr = map.get(m.staffName) ?? {
        name: m.staffName,
        entries: 0,
        prodQty: 0,
        salesAmt: 0,
      };
      curr.entries += 1;
      if (m.type === 'PRODUCTION') curr.prodQty = roundQty(curr.prodQty + Math.abs(m.quantity));
      if (m.type === 'OUT' && (!prod || prod.kind === 'finished')) {
        curr.salesAmt += Math.round(
          m.lineTotal && m.lineTotal > 0
            ? m.lineTotal
            : Math.abs(m.quantity) * (m.unitPrice ?? prod?.sellingPrice ?? 0)
        );
      }
      map.set(m.staffName, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.entries - a.entries);
  }, [periodMovs, productMap]);

  const lowStock = products.filter((p) => p.currentStock <= p.minStock);
  const expiringSoon = products.filter((p) => {
    const f = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
    return f && f.status !== 'fresh';
  });
  const healthyCount = products.filter((p) => p.currentStock > p.minStock).length;
  const lowOnlyCount = products.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock).length;
  const outCount = products.filter((p) => p.currentStock <= 0).length;

  const handleShareWhatsApp = async () => {
    const text = buildWhatsAppSummary(products, periodMovs, settings, range.label, periodOrders);
    const ownerWa = formatWhatsAppPhone(settings.ownerWhatsApp);
    if (ownerWa) {
      window.open(
        `https://wa.me/${ownerWa}?text=${encodeURIComponent(text)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: `${settings.storeName} Report (${range.label})`, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Export + Period Control Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
              {lang === 'ta' ? 'பேக்கரி அறிக்கைகள் & ஏற்றுமதி' : 'Bakery Reports & Analytics'}
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              {range.label} • {periodMovs.length} movements • {periodOrders.length} orders
            </p>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              onClick={() => downloadInventoryCsv(products, settings.storeName)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-[11px] sm:text-xs font-bold hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Inventory CSV
            </button>
            <button
              onClick={() => downloadLedgerCsv(periodMovs, settings.storeName, period)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-[11px] sm:text-xs font-bold hover:bg-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {period === 'all' ? 'All CSV' : `${period[0].toUpperCase() + period.slice(1)} CSV`}
            </button>
            <button
              onClick={() => downloadOrdersCsv(periodOrders, settings.storeName, period)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 text-purple-800 border border-purple-200 text-[11px] sm:text-xs font-bold hover:bg-purple-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Orders CSV
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] sm:text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              onClick={handleShareWhatsApp}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#279970] text-white text-[11px] sm:text-xs font-bold hover:bg-[#208862] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'WhatsApp'}
            </button>
          </div>
        </div>

        {/* Animated Day / Week / Month / Year / All Switcher + Date Navigator */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100 print:hidden">
          <div className="overflow-x-auto no-scrollbar">
            <div className="relative inline-flex bg-slate-100 border border-slate-200 rounded-xl p-1 shrink-0">
              {periodPill.width > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-gradient-to-br from-[#6568F2] to-[#4A47D5] shadow-[0_2px_8px_rgba(90,92,230,0.3)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: `translate3d(${periodPill.left}px, 0, 0)`,
                    width: `${periodPill.width}px`,
                  }}
                />
              )}
              {(
                [
                  { id: 'day', label: lang === 'ta' ? 'நாள்' : 'Day' },
                  { id: 'week', label: lang === 'ta' ? 'வாரம்' : 'Week' },
                  { id: 'month', label: lang === 'ta' ? 'மாதம்' : 'Month' },
                  { id: 'year', label: lang === 'ta' ? 'ஆண்டு' : 'Year' },
                  { id: 'all', label: lang === 'ta' ? 'எல்லாம்' : 'All' },
                ] as { id: ReportPeriod; label: string }[]
              ).map((p) => {
                const active = period === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    ref={(el) => {
                      periodRefs.current[p.id] = el;
                    }}
                    onClick={() => {
                      setPeriod(p.id);
                      setActiveTrendKey(null);
                    }}
                    className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {period !== 'all' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => shiftAnchor(-1)}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Previous period"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800">
                <Calendar className="w-3.5 h-3.5 text-[#5A5CE6] shrink-0" />
                {period === 'day' ? (
                  <input
                    type="date"
                    value={toInputDate(anchorDate)}
                    onChange={(e) => {
                      if (e.target.value) setAnchorDate(new Date(`${e.target.value}T12:00:00`));
                    }}
                    className="bg-transparent outline-none text-xs font-bold cursor-pointer"
                  />
                ) : (
                  <span className="whitespace-nowrap">{range.label}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => shiftAnchor(1)}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Next period"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAnchorDate(new Date());
                  setActiveTrendKey(null);
                }}
                className="h-9 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4A47D5] text-xs font-extrabold cursor-pointer"
              >
                Today
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 6 Period KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Sales ({period})</p>
            <IndianRupee className="w-3.5 h-3.5 text-[#DE5260]" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
            {currency}
            {periodMetrics.salesRevenue.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">{periodMetrics.salesCount} sale entries</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Est. Net Profit</p>
            <TrendingUp className="w-3.5 h-3.5 text-[#279970]" />
          </div>
          <p
            className={`text-base sm:text-lg font-extrabold mt-1 ${
              periodMetrics.netProfit >= 0 ? 'text-[#1F835F]' : 'text-rose-600'
            }`}
          >
            {currency}
            {periodMetrics.netProfit.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">
            {periodMetrics.marginPct}% net margin
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Kitchen Made</p>
            <ChefHat className="w-3.5 h-3.5 text-[#1B8CD6]" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#1177BD] mt-1">
            +{periodMetrics.producedQty}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            +{periodMetrics.inQty} IN ({currency}
            {periodMetrics.purchaseCost.toLocaleString('en-IN')})
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Wastage Loss</p>
            <Trash2 className="w-3.5 h-3.5 text-orange-500" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-orange-600 mt-1">
            {currency}
            {periodMetrics.wasteCost.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">-{periodMetrics.wasteQty} units/kg</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Bulk Orders</p>
            <CalendarClock className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-purple-700 mt-1">
            {currency}
            {orderStats.total.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Due: {currency}
            {orderStats.pendingBalance.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold text-slate-500">Live Stock Value</p>
            <Activity className="w-3.5 h-3.5 text-[#5A5CE6]" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#5A5CE6] mt-1">
            {currency}
            {totalCostValue.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Retail: {currency}
            {totalRetailValue.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Report Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 print:hidden">
        {(
          [
            { id: 'overview', label: lang === 'ta' ? 'சுருக்கம் & சார்ட்' : 'Overview & Charts' },
            { id: 'sales', label: lang === 'ta' ? 'விற்பனை & லாபம்' : 'Sales & Profit' },
            { id: 'stock', label: lang === 'ta' ? 'ஸ்டாக், வீண் & சப்ளையர்' : 'Stock, Waste & Suppliers' },
            { id: 'orders', label: lang === 'ta' ? 'ஆர்டர்கள் அறிக்கை' : `Orders (${periodOrders.length})` },
          ] as { id: ReportSection; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-all active:scale-95 cursor-pointer ${
              section === tab.id
                ? 'bg-slate-900 border-slate-900 text-white shadow-sm animate-pill-pop'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: OVERVIEW & CHARTS */}
      {section === 'overview' && (
        <div key={`ov-${period}`} className="space-y-4 sm:space-y-5 animate-card-in">
          {/* NEW: Sales & Activity Trend Bar Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#DE5260] flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {period === 'day'
                      ? 'Hourly Sales & Activity Trend'
                      : period === 'week'
                      ? '7-Day Sales & Activity Trend'
                      : period === 'month'
                      ? 'Monthly Sales Trend'
                      : period === 'year'
                      ? 'Yearly Sales Trend (Jan – Dec)'
                      : 'All-Time Monthly Trend'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Tap any bar to inspect exact figures</p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-[#DE5260]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#DE5260]" />
                  Sales ({currency})
                </span>
                <span className="flex items-center gap-1.5 text-[#1B8CD6]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1B8CD6]" />
                  Made + IN
                </span>
              </div>
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <div className={period === 'year' ? 'min-w-[560px] sm:min-w-0' : 'min-w-[380px] sm:min-w-0'}>
                <div
                  className="grid gap-1.5 sm:gap-3 items-end h-44 px-1 border-b border-slate-200 pb-2 relative"
                  style={{ gridTemplateColumns: `repeat(${trendBuckets.length}, minmax(0, 1fr))` }}
                >
                  <div className="pointer-events-none absolute inset-x-0 top-4 border-t border-dashed border-slate-100" />
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />

                  {trendBuckets.map((b) => {
                    const salesH = b.sales > 0 ? Math.max(8, Math.round((b.sales / maxTrendSales) * 100)) : 3;
                    const inflow = b.produced + b.inQty;
                    const prodH = inflow > 0 ? Math.max(8, Math.round((inflow / maxTrendProd) * 100)) : 3;
                    const isSelected = selectedTrend?.key === b.key;

                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setActiveTrendKey(b.key)}
                        className={`h-full flex flex-col justify-end items-center rounded-xl px-0.5 transition cursor-pointer ${
                          isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-end justify-center gap-0.5 sm:gap-1 w-full h-32">
                          <div
                            className={`w-2.5 sm:w-3.5 rounded-t-md transition-all duration-300 ${
                              b.sales > 0 ? 'bg-[#DE5260]' : 'bg-slate-200'
                            }`}
                            style={{ height: `${salesH}%` }}
                          />
                          <div
                            className={`w-2.5 sm:w-3.5 rounded-t-md transition-all duration-300 ${
                              inflow > 0 ? 'bg-[#1B8CD6]' : 'bg-slate-100'
                            }`}
                            style={{ height: `${prodH}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="grid gap-1.5 sm:gap-3 px-1 pt-2"
                  style={{ gridTemplateColumns: `repeat(${trendBuckets.length}, minmax(0, 1fr))` }}
                >
                  {trendBuckets.map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setActiveTrendKey(b.key)}
                      className={`text-center text-[10px] sm:text-[11px] font-bold truncate cursor-pointer ${
                        selectedTrend?.key === b.key ? 'text-[#5A5CE6]' : 'text-slate-500'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {selectedTrend && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-slate-900">Selected: {selectedTrend.label}</span>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className="text-slate-600">
                    Sales:{' '}
                    <strong className="text-[#C43B49]">
                      {currency}
                      {selectedTrend.sales.toLocaleString('en-IN')}
                    </strong>
                  </span>
                  <span className="text-slate-600">
                    Made: <strong className="text-[#1177BD]">+{selectedTrend.produced}</strong>
                  </span>
                  <span className="text-slate-600">
                    Purchase IN: <strong className="text-[#1F835F]">+{selectedTrend.inQty}</strong>
                  </span>
                  <span className="text-slate-600">
                    Waste: <strong className="text-orange-600">-{selectedTrend.waste}</strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Donut + Category Cost vs Retail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {/* Stock Flow Donut */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
                    <PieChart className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Stock Flow ({period})</h3>
                    <p className="text-[11px] text-slate-500">Tap slice to inspect</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                  {roundQty(totalFlow)} Total
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-around gap-4 py-1">
                <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0">
                  <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                    <circle cx="80" cy="80" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="22" />
                    {totalFlow > 0 &&
                      donutSegments.map((seg) => {
                        if (seg.value <= 0) return null;
                        const isSelected = activeSliceKey === seg.key;
                        return (
                          <circle
                            key={seg.key}
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={isSelected ? '26' : '22'}
                            strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                            strokeDashoffset={-seg.offset}
                            className="transition-all duration-300 cursor-pointer"
                            onMouseEnter={() => setActiveSliceKey(seg.key)}
                            onMouseLeave={() => setActiveSliceKey(null)}
                            onClick={() =>
                              setActiveSliceKey((prev) => (prev === seg.key ? null : seg.key))
                            }
                          />
                        );
                      })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {activeSlice ? activeSlice.label : 'Total Flow'}
                    </span>
                    <span className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {activeSlice ? activeSlice.value : roundQty(totalFlow)}
                    </span>
                    {activeSlice && totalFlow > 0 && (
                      <span className="text-[11px] font-bold text-[#5A5CE6]">
                        {Math.round((activeSlice.value / totalFlow) * 100)}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full sm:w-44 space-y-1.5">
                  {flowSlices.map((slice) => {
                    const pct = totalFlow > 0 ? Math.round((slice.value / totalFlow) * 100) : 0;
                    return (
                      <button
                        key={slice.key}
                        type="button"
                        onClick={() =>
                          setActiveSliceKey((prev) => (prev === slice.key ? null : slice.key))
                        }
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                          activeSliceKey === slice.key
                            ? 'bg-slate-50 border-slate-300 shadow-sm'
                            : 'bg-white border-slate-100 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${slice.bgClass}`} />
                          <span className="text-xs font-semibold text-slate-700 truncate">
                            {slice.label}
                          </span>
                        </span>
                        <span className={`text-xs font-extrabold shrink-0 ${slice.textClass}`}>
                          {slice.value} ({pct}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Live Stock Health</span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    <strong className="text-[#279970]">{healthyCount} OK</strong> •{' '}
                    <strong className="text-amber-600">{lowOnlyCount} Low</strong> •{' '}
                    <strong className="text-rose-600">{outCount} Out</strong>
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                  {products.length > 0 && (
                    <>
                      <div className="h-full bg-[#279970]" style={{ width: `${(healthyCount / products.length) * 100}%` }} />
                      <div className="h-full bg-amber-400" style={{ width: `${(lowOnlyCount / products.length) * 100}%` }} />
                      <div className="h-full bg-[#DE5260]" style={{ width: `${(outCount / products.length) * 100}%` }} />
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Category Cost vs Retail */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Stock Value by Category</h3>
                    <p className="text-[11px] text-slate-500">Cost vs Potential Retail Sale</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
                    Cost
                  </span>
                  <span className="flex items-center gap-1.5 text-[#5A5CE6]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#5A5CE6]" />
                    Retail
                  </span>
                </div>
              </div>

              <div className="w-full pt-1 overflow-x-auto no-scrollbar">
                <div className="min-w-[420px] sm:min-w-0">
                  <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-40 px-2 border-b border-slate-200 pb-2 relative">
                    <div className="pointer-events-none absolute inset-x-0 top-4 border-t border-dashed border-slate-100" />
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />
                    {categoryStats.slice(0, 6).map((cat) => {
                      const costH = Math.max(8, Math.round((cat.costValue / maxChartVal) * 100));
                      const retailH = Math.max(8, Math.round((cat.retailValue / maxChartVal) * 100));
                      const selected = selectedCategory?.name === cat.name;
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => setActiveCatName(cat.name)}
                          className={`h-full flex flex-col justify-end items-center rounded-xl px-1 transition cursor-pointer ${
                            selected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-end justify-center gap-1 w-full h-28">
                            <div className="w-3 sm:w-4 rounded-t-md bg-slate-300" style={{ height: `${costH}%` }} />
                            <div
                              className={`w-3 sm:w-4 rounded-t-md ${selected ? 'bg-[#4A47D5]' : 'bg-[#6568F2]'}`}
                              style={{ height: `${retailH}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-6 gap-2 sm:gap-4 px-2 pt-2">
                    {categoryStats.slice(0, 6).map((cat) => (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setActiveCatName(cat.name)}
                        className={`text-center text-[11px] font-bold truncate cursor-pointer ${
                          selectedCategory?.name === cat.name ? 'text-[#5A5CE6]' : 'text-slate-500'
                        }`}
                      >
                        {cat.shortName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {selectedCategory && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-slate-900">
                    {selectedCategory.name} ({selectedCategory.count} items)
                  </span>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <span className="text-slate-600">
                      Cost: <strong>{currency}{selectedCategory.costValue.toLocaleString('en-IN')}</strong>
                    </span>
                    <span className="text-slate-600">
                      Retail: <strong className="text-[#5A5CE6]">{currency}{selectedCategory.retailValue.toLocaleString('en-IN')}</strong>
                    </span>
                    <span className="font-extrabold text-[#279970]">
                      +{currency}{(selectedCategory.retailValue - selectedCategory.costValue).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SALES, PROFIT, DEAD STOCK & STAFF */}
      {section === 'sales' && (
        <div key={`sl-${period}`} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 animate-card-in">
          {/* Item-Wise Sales & Profit */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-500" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                Top Selling Items &amp; Profit ({period})
              </h3>
            </div>
            {itemSales.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 py-8 text-center">
                No sales recorded in {range.label}. Try selecting Week, Month or All.
              </p>
            ) : (
              <div className="space-y-3">
                {itemSales.map((item) => (
                  <div key={item.id} className="space-y-1.5 pb-2.5 border-b border-slate-100 last:border-b-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900 truncate">{item.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-slate-500 font-semibold">
                          Sold: {roundQty(item.outQty)} {item.unit}
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {currency}
                          {Math.round(item.revenue).toLocaleString('en-IN')}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#1F835F] text-[10px] font-extrabold">
                          +{currency}
                          {Math.round(item.profit).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#E55E6B] to-[#5A5CE6]"
                        style={{
                          width: `${Math.max(8, ((item.revenue || item.outQty) / maxItemRev) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4 sm:space-y-5">
            {/* Staff Activity */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#5A5CE6]" />
                <h3 className="font-bold text-sm sm:text-base text-slate-900">Staff Activity</h3>
              </div>
              {staffStats.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No staff entries in this period.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {staffStats.map((st) => (
                    <div key={st.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{st.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {st.entries} entries • Made: +{st.prodQty}
                        </p>
                      </div>
                      <span className="font-extrabold text-[#1F835F] shrink-0">
                        {currency}
                        {st.salesAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Slow / Dead Stock */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2">
                <PackageX className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-sm sm:text-base text-slate-900">
                  Zero-Sale / Slow Items ({slowItems.length})
                </h3>
              </div>
              {slowItems.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold py-4 text-center">
                  All finished items had sales in this period!
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {slowItems.map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-slate-800 truncate">{p.name}</span>
                      <span className="text-amber-700 font-bold shrink-0">
                        {roundQty(p.currentStock)} {p.unit} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: STOCK, WASTE, SUPPLIERS & FRESHNESS */}
      {section === 'stock' && (
        <div key={`st-${period}`} className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 animate-card-in">
          {/* Wastage by Reason */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-orange-500" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900">Wastage by Reason</h3>
            </div>
            {wasteReasons.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No wastage recorded in this period.</p>
            ) : (
              <div className="space-y-3">
                {wasteReasons.map((w) => (
                  <div key={w.reason} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{w.reason}</span>
                      <span className="font-extrabold text-orange-600">
                        -{w.qty} • {currency}
                        {w.loss.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-orange-50 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-orange-500"
                        style={{ width: `${Math.max(8, (w.loss / maxWasteLoss) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Supplier Purchase Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#279970]" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900">Supplier Purchases (IN)</h3>
            </div>
            {supplierPurchases.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No purchase IN entries in this period.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {supplierPurchases.map((s) => (
                  <div key={s.supplier} className="py-2.5 flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{s.supplier}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.count} deliveries • +{s.totalQty} units/kg
                      </p>
                    </div>
                    <span className="font-extrabold text-[#1F835F] shrink-0">
                      {currency}
                      {s.estCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock Refill */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                Low Stock Refill ({lowStock.length})
              </h3>
            </div>
            {lowStock.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No items low in stock.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStock.map((p) => {
                  const need = roundQty(Math.max(0, p.minStock * 2 - p.currentStock));
                  return (
                    <div key={p.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.kind === 'raw' ? p.supplier || 'Supplier' : 'Own Kitchen Batch'} • Suggested: +{need} {p.unit}
                        </p>
                      </div>
                      <span className="font-extrabold text-[#DE5260] shrink-0">
                        {roundQty(p.currentStock)} / {p.minStock} {p.unit}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sell Fast / Expiring */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                Sell Fast / Old ({expiringSoon.length})
              </h3>
            </div>
            {expiringSoon.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">All counter batches are fresh!</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {expiringSoon.map((p) => {
                  const f = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
                  return (
                    <div key={p.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {roundQty(p.currentStock)} {p.unit} remaining
                        </p>
                      </div>
                      {f && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${f.badgeClass}`}>
                          {f.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: ADVANCE / BULK ORDERS REPORT */}
      {section === 'orders' && (
        <div key={`or-${period}`} className="space-y-4 animate-card-in">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Total Value</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                {currency}
                {orderStats.total.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Advance Collected</p>
              <p className="text-base sm:text-lg font-extrabold text-[#1F835F] mt-1">
                {currency}
                {orderStats.advance.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Balance Pending</p>
              <p className="text-base sm:text-lg font-extrabold text-rose-600 mt-1">
                {currency}
                {orderStats.pendingBalance.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Order Status</p>
              <p className="text-xs font-extrabold text-slate-800 mt-1.5">
                {orderStats.pending} Pend • {orderStats.ready} Ready • {orderStats.delivered} Done
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden">
            {periodOrders.length === 0 ? (
              <p className="text-sm text-slate-500 p-8 text-center">
                No cake / bulk orders in {range.label}.
              </p>
            ) : (
              periodOrders.map((o) => {
                const bal = Math.max(0, o.totalAmount - o.advancePaid);
                return (
                  <div
                    key={o.id}
                    className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-900 truncate">
                        {o.itemTitle} — {o.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Pickup: {o.pickupDate} {o.pickupTime} • {o.phone} • Status:{' '}
                        <strong className="uppercase">{o.status}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-bold">
                      <span className="text-slate-700">
                        Total: {currency}
                        {o.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[#1F835F]">
                        Adv: {currency}
                        {o.advancePaid.toLocaleString('en-IN')}
                      </span>
                      <span className={bal > 0 && o.status !== 'delivered' ? 'text-rose-600' : 'text-slate-400'}>
                        Due: {currency}
                        {bal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
