import { AdvanceOrder, Product, StockMovement, StoreSettings } from '../types/stock';
import { getFreshnessInfo, roundQty } from './visuals';

function escapeCsv(val: string | number | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadInventoryCsv(products: Product[], storeName: string): void {
  const headers = [
    'SKU',
    'Barcode',
    'Item Name',
    'Type',
    'Category',
    'Unit',
    'Current Stock',
    'Min Alert Level',
    'Freshness',
    'Status',
    'Cost Price',
    'Selling Price',
    'Stock Value (Cost)',
    'Supplier / Source',
  ];

  const rows = products.map((p) => {
    const status =
      p.currentStock <= 0
        ? 'Out of Stock'
        : p.currentStock <= p.minStock
        ? 'Low Stock'
        : 'In Stock';
    const freshness = getFreshnessInfo(p)?.label ?? (p.kind === 'raw' ? 'Raw Material' : 'N/A');
    return [
      p.sku,
      p.barcode,
      p.name,
      p.kind === 'finished' ? 'Counter Item (Own Mfg)' : 'Raw Material',
      p.category,
      p.unit,
      roundQty(p.currentStock),
      p.minStock,
      freshness,
      status,
      p.costPrice,
      p.sellingPrice,
      Math.round(p.currentStock * p.costPrice),
      p.supplier ?? 'Own Kitchen',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  triggerDownload(csv, `${slugify(storeName)}-inventory-${todayStamp()}.csv`, 'text/csv;charset=utf-8;');
}

export function downloadLedgerCsv(
  movements: StockMovement[],
  storeName: string,
  periodLabel?: string
): void {
  const headers = [
    'Date & Time',
    'Entry Type',
    'SKU',
    'Item',
    'Quantity Change',
    'Unit',
    'Unit Price',
    'Line Total',
    'Previous Stock',
    'New Stock',
    'Party / Batch / Reason',
    'Note',
    'Handled By',
    'Sync Status',
  ];

  const rows = movements.map((m) =>
    [
      new Date(m.createdAt).toLocaleString(),
      m.type,
      m.sku,
      m.productName,
      m.quantity > 0 ? `+${roundQty(m.quantity)}` : roundQty(m.quantity),
      m.unit,
      m.unitPrice ?? '',
      m.lineTotal ?? '',
      roundQty(m.previousStock),
      roundQty(m.newStock),
      m.party ?? '',
      m.note ?? '',
      m.staffName,
      m.syncStatus,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const suffix = periodLabel ? `${slugify(periodLabel)}-` : '';
  triggerDownload(
    csv,
    `${slugify(storeName)}-${suffix}history-${todayStamp()}.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function downloadOrdersCsv(
  orders: AdvanceOrder[],
  storeName: string,
  periodLabel?: string
): void {
  const headers = [
    'Order Date',
    'Pickup Date',
    'Pickup Time',
    'Customer Name',
    'Phone',
    'Item / Order',
    'Quantity',
    'Status',
    'Total Amount',
    'Advance Paid',
    'Balance Due',
    'Note',
  ];

  const rows = orders.map((o) =>
    [
      new Date(o.createdAt).toLocaleDateString('en-IN'),
      o.pickupDate,
      o.pickupTime,
      o.customerName,
      o.phone,
      o.itemTitle,
      o.quantityLabel,
      o.status,
      o.totalAmount,
      o.advancePaid,
      Math.max(0, o.totalAmount - o.advancePaid),
      o.note ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const suffix = periodLabel ? `${slugify(periodLabel)}-` : '';
  triggerDownload(
    csv,
    `${slugify(storeName)}-${suffix}orders-${todayStamp()}.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function formatWhatsAppPhone(raw?: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildWhatsAppSummary(
  products: Product[],
  movements: StockMovement[],
  settings: StoreSettings,
  periodLabel = 'Today',
  orders: AdvanceOrder[] = []
): string {
  const prodQty = roundQty(
    movements.filter((m) => m.type === 'PRODUCTION').reduce((s, m) => s + Math.abs(m.quantity), 0)
  );
  const inQty = roundQty(
    movements.filter((m) => m.type === 'IN').reduce((s, m) => s + Math.abs(m.quantity), 0)
  );
  const outQty = roundQty(
    movements.filter((m) => m.type === 'OUT').reduce((s, m) => s + Math.abs(m.quantity), 0)
  );
  const wasteQty = roundQty(
    movements.filter((m) => m.type === 'WASTE').reduce((s, m) => s + Math.abs(m.quantity), 0)
  );

  const salesRevenue = Math.round(
    movements
      .filter((m) => m.type === 'OUT')
      .reduce((s, m) => {
        if (m.lineTotal && m.lineTotal > 0) return s + m.lineTotal;
        const p = products.find((item) => item.id === m.productId);
        return s + (p && p.kind === 'finished' ? Math.abs(m.quantity) * p.sellingPrice : 0);
      }, 0)
  );
  const wasteCost = Math.round(
    movements
      .filter((m) => m.type === 'WASTE')
      .reduce((s, m) => {
        const p = products.find((item) => item.id === m.productId);
        return s + Math.abs(m.quantity) * (p?.costPrice ?? 0);
      }, 0)
  );

  const orderTotal = orders.reduce((s, o) => s + o.totalAmount, 0);
  const orderBalance = orders
    .filter((o) => o.status !== 'delivered')
    .reduce((s, o) => s + Math.max(0, o.totalAmount - o.advancePaid), 0);

  const lowStock = products.filter((p) => p.currentStock <= p.minStock);
  const expiring = products.filter((p) => {
    const f = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
    return f && (f.status === 'expired' || f.status === 'soon');
  });
  const totalValue = Math.round(
    products.reduce((sum, p) => sum + p.currentStock * p.costPrice, 0)
  );

  const lowLines =
    lowStock.length === 0
      ? '• All items well stocked!'
      : lowStock
          .slice(0, 6)
          .map((p) => `• ${p.name}: *${roundQty(p.currentStock)} ${p.unit}* (Min: ${p.minStock})`)
          .join('\n');

  const freshLines =
    expiring.length === 0
      ? '• All counter batches fresh!'
      : expiring
          .slice(0, 5)
          .map((p) => `• ${p.name}: *${getFreshnessInfo(p, settings.expiryWarningDays ?? 2)?.label}* (${roundQty(p.currentStock)} ${p.unit})`)
          .join('\n');

  return [
    `🧁 *${settings.storeName} — Bakery Report (${periodLabel})*`,
    settings.storeTagline ? `_${settings.storeTagline}_` : '',
    settings.shopPhone ? `📞 ${settings.shopPhone}` : '',
    settings.shopTimings ? `🕒 Open: ${settings.shopTimings}` : '',
    settings.shopAddress ? `📍 ${settings.shopAddress}` : '',
    settings.gstNumber ? `GST: ${settings.gstNumber}` : '',
    ``,
    `💰 *Period Sales:* ${settings.currency}${salesRevenue.toLocaleString('en-IN')}`,
    `• Kitchen Made: *+${prodQty}*`,
    `• Supplier Purchase IN: *+${inQty}*`,
    `• Counter Sales / Used: *-${outQty}*`,
    `• Wastage Loss: *-${wasteQty}* (${settings.currency}${wasteCost.toLocaleString('en-IN')})`,
    orders.length > 0
      ? `• Bulk Orders: *${orders.length}* (${settings.currency}${orderTotal.toLocaleString('en-IN')} | Due: ${settings.currency}${orderBalance.toLocaleString('en-IN')})`
      : '',
    `• Live Stock Cost Value: *${settings.currency}${totalValue.toLocaleString('en-IN')}*`,
    ``,
    `⏰ *Freshness / Sell Fast Alerts (${expiring.length}):*`,
    freshLines,
    ``,
    `⚠️ *Low Stock Alerts (${lowStock.length}):*`,
    lowLines,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'store';
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}
