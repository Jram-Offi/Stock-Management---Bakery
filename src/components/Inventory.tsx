import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  QrCode,
  X,
  ChefHat,
  ArrowUpCircle,
  ArrowDownCircle,
  Camera,
  SlidersHorizontal,
} from 'lucide-react';
import { Product, ProductKind, QuickMode, StockUnit, StoreSettings } from '../types/stock';
import { getCategoryVisual, getFreshnessInfo, roundQty } from '../utils/visuals';
import { COPY, getProductDisplayName } from '../utils/i18n';

export type InventoryFilter = 'all' | 'low' | 'expiring' | 'finished' | 'raw';

interface InventoryProps {
  products: Product[];
  settings: StoreSettings;
  isOwner: boolean;
  initialFilter?: InventoryFilter;
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDeleteProduct: (id: string) => void;
  onAdjustStock: (productId: string, exactStock: number, reason: string) => void;
  onQuickRestock: (productId: string, mode: QuickMode) => void;
}

const UNITS: StockUnit[] = ['kg', 'pcs', 'pack', 'box', 'ltr', 'tray'];

export const Inventory: React.FC<InventoryProps> = ({
  products,
  settings,
  isOwner,
  initialFilter = 'all',
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onQuickRestock,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>(initialFilter);
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [barcodePreview, setBarcodePreview] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [exactInput, setExactInput] = useState('');
  const [adjustReason, setAdjustReason] = useState('Closing Stock Audit');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const lang = settings.language ?? 'en';
  const t = COPY[lang];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setEditing((curr) => (curr ? { ...curr, image: dataUrl } : curr));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const freshness = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
      const matchesFilter =
        filter === 'all' ||
        (filter === 'low' && p.currentStock <= p.minStock) ||
        (filter === 'expiring' && freshness && freshness.status !== 'fresh') ||
        (filter === 'finished' && p.kind === 'finished') ||
        (filter === 'raw' && p.kind === 'raw');

      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.tamilName ?? '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [products, search, filter]);

  const openNewProduct = () => {
    const rand = Math.floor(100 + Math.random() * 900);
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      name: '',
      tamilName: '',
      sku: `BK-${rand}`,
      barcode: `890200100${rand}`,
      category: 'Sweets',
      kind: 'finished',
      unit: 'kg',
      currentStock: 0,
      minStock: 5,
      costPrice: 200,
      sellingPrice: 350,
      shelfLifeDays: 7,
      lastBatchDate: new Date().toISOString(),
      supplier: '',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    onSaveProduct({ ...editing, updatedAt: new Date().toISOString() }, isNew);
    setEditing(null);
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    const val = roundQty(Math.max(0, Number(exactInput) || 0));
    onAdjustStock(adjustingProduct.id, val, adjustReason.trim() || 'Stock Audit');
    setAdjustingProduct(null);
  };

  const lowCount = products.filter((p) => p.currentStock <= p.minStock).length;
  const expiringCount = products.filter((p) => {
    const f = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
    return f && f.status !== 'fresh';
  }).length;

  return (
    <div className="space-y-4">
      {/* Search & Add Item */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-12 pl-11 pr-4 rounded-xl bg-white border border-slate-200 focus:border-[#5A5CE6] outline-none text-sm shadow-sm"
          />
        </div>

        {isOwner && (
          <button
            onClick={openNewProduct}
            className="h-12 flex items-center justify-center gap-1.5 px-5 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] hover:brightness-105 text-white font-bold text-sm shadow-[0_3px_0_#3730A3] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t.addItem}
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'all', label: `${t.all} (${products.length})` },
          { id: 'finished', label: `🍬 ${t.counterTab} (${products.filter((p) => p.kind === 'finished').length})` },
          { id: 'raw', label: `🌾 ${t.rawTab} (${products.filter((p) => p.kind === 'raw').length})` },
          { id: 'low', label: `⚠️ ${t.lowStockTitle} (${lowCount})` },
          { id: 'expiring', label: `⏰ Sell Fast / Old (${expiringCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id as InventoryFilter)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all duration-200 active:scale-95 cursor-pointer ${
              filter === tab.id
                ? 'bg-slate-800 border-slate-800 text-white shadow-[0_2px_0_#0f172a] animate-pill-pop'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Item Cards */}
      <div key={filter} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {filtered.map((p, idx) => {
          const vis = getCategoryVisual(p.category);
          const freshness = getFreshnessInfo(p, settings.expiryWarningDays ?? 2);
          const isOut = p.currentStock <= 0;
          const isLow = p.currentStock <= p.minStock && !isOut;
          const addMode: QuickMode = p.kind === 'finished' ? 'PRODUCTION' : 'IN';
          const displayName = getProductDisplayName(p, lang);

          return (
            <div
              key={p.id}
              style={{ animationDelay: `${Math.min(idx * 28, 200)}ms` }}
              className="group animate-card-in overflow-hidden bg-white rounded-2xl border-2 border-slate-200/90 flex flex-col justify-between shadow-sm hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <div className={`px-4 py-3.5 ${vis.headerBg} border-b border-slate-100 flex items-center gap-3`}>
                <div
                  className={`w-14 h-14 rounded-xl ${vis.bg} border border-white/80 shadow-sm flex items-center justify-center text-2xl shrink-0 overflow-hidden group-hover:scale-105 transition-transform`}
                >
                  {p.image && !failedImages[p.id] ? (
                    <img
                      src={p.image}
                      alt={displayName}
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [p.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    vis.emoji
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm lg:text-base leading-snug line-clamp-1">
                    {displayName}
                  </h4>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                    {p.category} • {p.sku}
                  </p>
                </div>
              </div>

              <div className="p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isOut ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                    />
                    <span className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900">
                      {roundQty(p.currentStock)} {p.unit}
                    </span>
                  </div>

                  {freshness ? (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${freshness.badgeClass}`}
                    >
                      {freshness.label}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">
                      {p.kind === 'raw' ? 'Raw Material' : ''}
                    </span>
                  )}
                </div>

                {/* Direct Quick Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onQuickRestock(p.id, addMode)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-[#279970] text-[#1F835F] hover:text-white border border-emerald-200 hover:border-[#279970] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    {p.kind === 'finished' ? (
                      <>
                        <ChefHat className="w-4 h-4" />
                        MADE (+)
                      </>
                    ) : (
                      <>
                        <ArrowDownCircle className="w-4 h-4" />
                        STOCK IN (+)
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => onQuickRestock(p.id, 'OUT')}
                    className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-[#DE5260] text-[#C43B49] hover:text-white border border-rose-200 hover:border-[#DE5260] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    STOCK OUT (-)
                  </button>
                </div>

                {/* Admin Management Row: Clear Adjust, Edit, Delete, Barcode */}
                <div className="pt-2.5 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Min: <strong>{p.minStock}</strong> {p.unit}
                      {isOwner && p.kind === 'finished' && (
                        <>
                          {' '}
                          • Sell:{' '}
                          <strong className="text-slate-800">
                            {settings.currency}
                            {p.sellingPrice}
                          </strong>
                        </>
                      )}
                    </span>

                    <button
                      onClick={() => setBarcodePreview(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                      title="Barcode Label"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Barcode</span>
                    </button>
                  </div>

                  {isOwner && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        onClick={() => {
                          setAdjustingProduct(p);
                          setExactInput(String(roundQty(p.currentStock)));
                          setAdjustReason('Closing Stock Audit');
                        }}
                        className="py-1.5 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#4A47D5] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{t.setExact}</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsNew(false);
                          setEditing({ ...p });
                        }}
                        className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.edit}</span>
                      </button>

                      {confirmDeleteId === p.id ? (
                        <button
                          onClick={() => {
                            onDeleteProduct(p.id);
                            setConfirmDeleteId(null);
                          }}
                          className="py-1.5 px-2 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          Confirm?
                        </button>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="py-1.5 px-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.delete}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Exact Stock Audit / Adjust Modal */}
      {adjustingProduct && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-7 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 sm:space-y-5 max-h-[94dvh] overflow-y-auto animate-pop-success">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 leading-tight">
                    Set Exact Stock Count
                  </h3>
                  <p className="text-xs text-slate-500">
                    Adjust shelf count to match actual physical stock
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAdjustingProduct(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAdjust} className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
              <div className="sm:col-span-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col justify-center items-center text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center text-3xl">
                  {adjustingProduct.image ? (
                    <img
                      src={adjustingProduct.image}
                      alt={adjustingProduct.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getCategoryVisual(adjustingProduct.category).emoji
                  )}
                </div>
                <p className="font-bold text-sm text-slate-900">{adjustingProduct.name}</p>
                <p className="text-xs text-slate-500">
                  System Stock:{' '}
                  <strong className="text-slate-900">
                    {roundQty(adjustingProduct.currentStock)} {adjustingProduct.unit}
                  </strong>
                </p>
              </div>

              <div className="sm:col-span-7 flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-600">
                      Actual Physical Stock ({adjustingProduct.unit}) *
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const step = adjustingProduct.unit === 'kg' ? 0.5 : 1;
                          const next = Math.max(0, roundQty((Number(exactInput) || 0) - step));
                          setExactInput(String(next));
                        }}
                        className="w-16 sm:w-20 h-12 rounded-xl bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] hover:brightness-105 active:translate-y-[1px] shadow-[0_3px_0_#A62F3B] font-black text-2xl text-white cursor-pointer shrink-0 transition"
                      >
                        -
                      </button>
                      <input
                        autoFocus
                        required
                        type="number"
                        step="0.25"
                        min={0}
                        value={exactInput}
                        onChange={(e) => setExactInput(e.target.value)}
                        className="flex-1 h-12 px-4 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 text-center text-lg sm:text-xl font-black text-slate-900 focus:border-[#5A5CE6] focus:bg-white outline-none min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const step = adjustingProduct.unit === 'kg' ? 0.5 : 1;
                          const next = Math.max(0, roundQty((Number(exactInput) || 0) + step));
                          setExactInput(String(next));
                        }}
                        className="w-16 sm:w-20 h-12 rounded-xl bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] hover:brightness-105 active:translate-y-[1px] shadow-[0_3px_0_#155F45] font-black text-2xl text-white cursor-pointer shrink-0 transition"
                      >
                        +
                      </button>
                    </div>

                    {/* Quick Nudge Pills */}
                    <div className="grid grid-cols-5 gap-1.5 mt-2">
                      {(adjustingProduct.unit === 'kg'
                        ? [-5, -1, 1, 5, 10]
                        : [-10, -5, 5, 10, 25]
                      ).map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => {
                            const next = Math.max(0, roundQty((Number(exactInput) || 0) + delta));
                            setExactInput(String(next));
                          }}
                          className={`h-9 rounded-xl text-xs font-extrabold border cursor-pointer ${
                            delta < 0
                              ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                              : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Adjustment Reason</label>
                    <input
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm focus:border-[#5A5CE6] outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdjustingProduct(null)}
                    className="flex-1 py-3 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white text-sm font-extrabold shadow-[0_3px_0_#3730A3] cursor-pointer"
                  >
                    Update Exact Qty ✓
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wide 2-Column Add / Edit Bakery Item Modal */}
      {editing && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl lg:max-w-4xl w-full p-4 sm:p-7 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-4 sm:gap-5 md:min-h-[520px] max-h-[94dvh] overflow-y-auto animate-pop-success">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center text-lg">
                  {getCategoryVisual(editing.category).emoji}
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 leading-tight">
                    {isNew ? 'Add Bakery / Raw Item' : `Edit: ${editing.name || 'Item'}`}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload photo on the left &amp; set English/Tamil name, stock, shelf life &amp; prices on the right
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditing(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch"
            >
              <div className="md:col-span-5 flex flex-col justify-between gap-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-5">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    1. Item Type
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: 'finished', label: '🍬 Counter Item (Own Manufacture)' },
                      { id: 'raw', label: '🌾 Kitchen Raw Material' },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => setEditing({ ...editing, kind: opt.id as ProductKind })}
                        className={`py-2.5 px-3.5 rounded-xl text-xs font-bold text-left border transition cursor-pointer ${
                          editing.kind === opt.id
                            ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="h-44 w-full rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center text-5xl shadow-sm">
                    {editing.image ? (
                      <img
                        src={editing.image}
                        alt={editing.name || 'Item photo'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getCategoryVisual(editing.category).emoji
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white text-xs font-extrabold shadow-[0_3px_0_#3730A3] hover:brightness-105 cursor-pointer">
                      <Camera className="w-4 h-4" />
                      <span>Upload / Take Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {editing.image && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, image: undefined })}
                        className="py-2.5 px-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-600">Item Name (English) *</label>
                      <input
                        required
                        value={editing.name}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        placeholder="e.g., Ghee Mysore Pak"
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">Tamil Name (Optional)</label>
                      <input
                        value={editing.tamilName ?? ''}
                        onChange={(e) => setEditing({ ...editing, tamilName: e.target.value })}
                        placeholder="e.g., நெய் மைசூர் பாக்"
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-600">Category</label>
                      <input
                        value={editing.category}
                        onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                        placeholder="Sweets / Snacks / Cakes"
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">Unit</label>
                      <select
                        value={editing.unit}
                        onChange={(e) =>
                          setEditing({ ...editing, unit: e.target.value as StockUnit })
                        }
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm bg-white font-semibold"
                      >
                        {UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-600">
                        {isNew ? 'Opening Stock' : 'Current Stock'}
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        value={editing.currentStock}
                        onChange={(e) =>
                          setEditing({ ...editing, currentStock: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border-2 border-slate-200 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">Min Alert</label>
                      <input
                        type="number"
                        step="0.5"
                        value={editing.minStock}
                        onChange={(e) =>
                          setEditing({ ...editing, minStock: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full h-11 px-3 rounded-xl border-2 border-slate-200 text-sm font-bold"
                      />
                    </div>
                    {editing.kind === 'finished' && (
                      <div>
                        <label className="text-xs font-bold text-slate-600">
                          Shelf Life (Days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={editing.shelfLifeDays ?? 3}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              shelfLifeDays: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1 w-full h-11 px-3 rounded-xl border-2 border-slate-200 text-sm font-bold"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-600">
                        Cost ({settings.currency})
                      </label>
                      <input
                        type="number"
                        value={editing.costPrice}
                        onChange={(e) =>
                          setEditing({ ...editing, costPrice: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">
                        Selling Price ({settings.currency})
                      </label>
                      <input
                        type="number"
                        value={editing.sellingPrice}
                        onChange={(e) =>
                          setEditing({ ...editing, sellingPrice: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="flex-1 py-3 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] text-white text-sm font-extrabold shadow-[0_3px_0_#155F45] hover:brightness-105 cursor-pointer"
                  >
                    Save Item ✓
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wide 2-Column Barcode Sticker Preview Modal */}
      {barcodePreview && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-7 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-4 sm:gap-5 max-h-[94dvh] overflow-y-auto animate-pop-success">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 leading-tight">
                    Item Barcode Label
                  </h3>
                  <p className="text-xs text-slate-500">Print sticker for sweet box or shelf</p>
                </div>
              </div>
              <button
                onClick={() => setBarcodePreview(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
              <div className="sm:col-span-7 border-2 border-dashed border-slate-300 rounded-2xl p-6 space-y-2.5 bg-slate-50 text-center flex flex-col justify-center">
                {settings.storeLogo && (
                  <img
                    src={settings.storeLogo}
                    alt={settings.storeName}
                    className="w-11 h-11 rounded-xl object-contain bg-white border border-slate-200 p-1 mx-auto shadow-sm"
                  />
                )}
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {settings.storeName}
                </p>
                {settings.storeTagline && (
                  <p className="text-[10px] font-semibold text-slate-400 -mt-1.5">
                    {settings.storeTagline}
                  </p>
                )}
                <p className="font-extrabold text-base text-slate-900">{barcodePreview.name}</p>
                <div className="flex items-end justify-center gap-[2px] h-16 py-2">
                  {barcodePreview.barcode.split('').map((digit, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-900"
                      style={{
                        width: Number(digit) % 2 === 0 ? '3px' : '2px',
                        height: `${40 + (Number(digit) % 4) * 5}px`,
                      }}
                    />
                  ))}
                </div>
                <p className="font-mono text-sm tracking-widest font-bold text-slate-800">
                  {barcodePreview.barcode}
                </p>
                {barcodePreview.kind === 'finished' && (
                  <p className="text-sm font-extrabold text-[#5A5CE6]">
                    MRP: {settings.currency}
                    {barcodePreview.sellingPrice} / {barcodePreview.unit}
                  </p>
                )}
              </div>

              <div className="sm:col-span-5 flex flex-col justify-between gap-4">
                <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs">
                  <p className="font-bold text-slate-800">Label Info</p>
                  <p className="text-slate-600">
                    SKU: <strong className="text-slate-900">{barcodePreview.sku}</strong>
                  </p>
                  <p className="text-slate-600">
                    Category: <strong className="text-slate-900">{barcodePreview.category}</strong>
                  </p>
                  <p className="text-slate-600">
                    Current Stock:{' '}
                    <strong className="text-slate-900">
                      {roundQty(barcodePreview.currentStock)} {barcodePreview.unit}
                    </strong>
                  </p>
                </div>

                <button
                  onClick={() => window.print()}
                  className="w-full py-3.5 rounded-xl bg-slate-900 text-white text-sm font-extrabold hover:bg-slate-800 shadow-[0_3px_0_#0f172a] cursor-pointer"
                >
                  Print Barcode Label
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
