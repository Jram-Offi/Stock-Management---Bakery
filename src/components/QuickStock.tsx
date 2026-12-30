import React, { useMemo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Search,
  ScanLine,
  ArrowDownCircle,
  ArrowUpCircle,
  ChefHat,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  ArrowLeft,
  X,
  Printer,
  Share2,
  Check,
  Receipt,
  Delete,
  Calculator,
} from 'lucide-react';
import { Product, ProductKind, QuickMode, StoreSettings, TrayItem } from '../types/stock';
import { getCategoryVisual, getFreshnessInfo, roundQty } from '../utils/visuals';
import { COPY, getProductDisplayName } from '../utils/i18n';
import { playFeedbackTone } from '../utils/sound';
import QRCode from 'qrcode';

interface QuickStockProps {
  products: Product[];
  settings: StoreSettings;
  mode: QuickMode;
  onModeChange: (mode: QuickMode) => void;
  preselectedProductId?: string | null;
  onClearPreselect: () => void;
  onOpenScanner: () => void;
  onCommitStock: (
    mode: QuickMode,
    items: TrayItem[],
    party: string,
    note: string
  ) => void;
  onGoHome: () => void;
  onGoHistory: () => void;
  staffName: string;
  isAdmin: boolean;
  isOnline: boolean;
}

const WASTE_REASONS = ['Expired / Stale', 'Damaged', 'Unsold EOD', 'Staff / Sample'];

interface SavedSummaryItem {
  id: string;
  name: string;
  tamilName?: string;
  sku: string;
  image?: string;
  emoji: string;
  unit: string;
  delta: number;
  unitPrice: number;
  lineTotal: number;
  previousStock: number;
  newStock: number;
  minStock: number;
}

interface SavedSummary {
  mode: QuickMode;
  totalQty: number;
  billTotal: number;
  party: string;
  savedAt: string;
  items: SavedSummaryItem[];
}

export const QuickStock: React.FC<QuickStockProps> = ({
  products,
  settings,
  mode,
  onModeChange,
  preselectedProductId,
  onClearPreselect,
  onOpenScanner,
  onCommitStock,
  onGoHome,
  onGoHistory,
  staffName,
  isAdmin,
  isOnline,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ProductKind>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [tray, setTray] = useState<TrayItem[]>([]);
  const [party, setParty] = useState('');
  const [stockError, setStockError] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<SavedSummary | null>(null);
  const [billCopied, setBillCopied] = useState(false);
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [keypadProductId, setKeypadProductId] = useState<string | null>(null);
  const [keypadValue, setKeypadValue] = useState<string>('');
  const [keypadFreshOpen, setKeypadFreshOpen] = useState<boolean>(false);

  const lang = settings.language ?? 'en';
  const t = COPY[lang];
  const canSeePrices = isAdmin || settings.showPricesToStaff;

  const kindTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [kindPillStyle, setKindPillStyle] = useState<{ left: number; width: number }>({
    left: 4,
    width: 0,
  });

  useLayoutEffect(() => {
    const updatePill = () => {
      const el = kindTabRefs.current[kindFilter];
      if (el) {
        setKindPillStyle({ left: el.offsetLeft, width: el.offsetWidth });
      }
    };
    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [kindFilter, lang, savedSummary]);

  useEffect(() => {
    if (!savedSummary || savedSummary.mode !== 'OUT' || !settings.upiId?.trim()) {
      setUpiQrDataUrl('');
      return;
    }
    const uri = `upi://pay?pa=${encodeURIComponent(settings.upiId.trim())}&pn=${encodeURIComponent(
      settings.storeName
    )}${savedSummary.billTotal > 0 ? `&am=${savedSummary.billTotal}` : ''}&cu=INR`;
    let active = true;
    QRCode.toDataURL(uri, { width: 150, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (active) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (active) setUpiQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [savedSummary, settings.upiId, settings.storeName]);

  useEffect(() => {
    if (preselectedProductId) {
      const prod = products.find((p) => p.id === preselectedProductId);
      if (prod) {
        const existing = tray.find((tItem) => tItem.productId === prod.id);
        openQtyKeypad(prod, existing?.quantity ?? 0);
      }
      onClearPreselect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedProductId]);

  useEffect(() => {
    if (mode === 'PRODUCTION') {
      setKindFilter('finished');
      setSelectedCategory('All');
    } else if (mode === 'IN') {
      setKindFilter('raw');
      setSelectedCategory('All');
    } else {
      setKindFilter('all');
      setSelectedCategory('All');
    }
  }, [mode]);

  const categories = useMemo(() => {
    const base = products.filter((p) => kindFilter === 'all' || p.kind === kindFilter);
    const cats = Array.from(new Set(base.map((p) => p.category)));
    return ['All', ...cats];
  }, [products, kindFilter]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesKind = kindFilter === 'all' || p.kind === kindFilter;
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.tamilName ?? '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q);
      return matchesKind && matchesCat && matchesSearch;
    });
  }, [products, kindFilter, selectedCategory, search]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const q = search.trim().toLowerCase();
      const exact = products.find(
        (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
      );
      if (exact) {
        const existing = tray.find((tItem) => tItem.productId === exact.id);
        openQtyKeypad(exact, existing?.quantity ?? 0);
        setSearch('');
      }
    }
  };

  const updateTrayQty = (productId: string, qty: number) => {
    const clean = roundQty(qty);
    if (clean <= 0) {
      setTray((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setTray((prev) => {
      const exists = prev.some((item) => item.productId === productId);
      if (!exists) {
        return [...prev, { productId, quantity: clean }];
      }
      return prev.map((item) =>
        item.productId === productId ? { ...item, quantity: clean } : item
      );
    });
  };

  const openQtyKeypad = (product: Product, currentQty: number) => {
    setSavedSummary(null);
    setKeypadProductId(product.id);
    const defaultVal = currentQty > 0 ? currentQty : product.unit === 'kg' ? 0.5 : 1;
    setKeypadValue(String(defaultVal));
    setKeypadFreshOpen(true);
  };

  const keypadProduct = useMemo(
    () => products.find((p) => p.id === keypadProductId) ?? null,
    [products, keypadProductId]
  );

  const handleKeypadDigit = (key: string) => {
    if (keypadFreshOpen) {
      setKeypadFreshOpen(false);
      setKeypadValue(key === '.' ? '0.' : key);
      return;
    }
    setKeypadValue((prev) => {
      if (key === '.') {
        if (prev.includes('.')) return prev;
        return prev ? `${prev}.` : '0.';
      }
      if (prev === '0') return key;
      const next = `${prev}${key}`;
      if (next.length > 7) return prev;
      return next;
    });
  };

  const handleKeypadAddToTray = () => {
    if (!keypadProduct) return;
    const parsed = Number(keypadValue);
    if (!keypadValue || Number.isNaN(parsed) || parsed <= 0) {
      updateTrayQty(keypadProduct.id, 0);
    } else {
      updateTrayQty(keypadProduct.id, parsed);
    }
    setKeypadProductId(null);
  };

  const handleKeypadSaveNow = () => {
    if (!keypadProduct) return;
    const parsed = roundQty(Number(keypadValue) || 0);
    if (parsed <= 0) return;
    const mergedTray: TrayItem[] = [
      ...tray.filter((tItem) => tItem.productId !== keypadProduct.id),
      { productId: keypadProduct.id, quantity: parsed },
    ];
    setKeypadProductId(null);
    commitItems(mergedTray);
  };

  useEffect(() => {
    if (!keypadProduct) return;
    const allowDecimal = keypadProduct.unit === 'kg' || keypadProduct.unit === 'ltr';
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleKeypadDigit(e.key);
      } else if (e.key === '.' && allowDecimal) {
        e.preventDefault();
        handleKeypadDigit('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setKeypadFreshOpen(false);
        setKeypadValue((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleKeypadSaveNow();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setKeypadProductId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keypadProduct, keypadValue, keypadFreshOpen, tray, party, mode]);

  const liveBillTotal = Math.round(
    tray.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) return sum;
      const rate = mode === 'IN' ? prod.costPrice : prod.sellingPrice;
      return sum + item.quantity * rate;
    }, 0)
  );

  const commitItems = (itemsToCommit: TrayItem[]) => {
    if (itemsToCommit.length === 0) return;
    const isPos = mode === 'IN' || mode === 'PRODUCTION';

    if (!settings.allowNegativeStock && !isPos) {
      const insufficient = itemsToCommit.find((item) => {
        const prod = products.find((p) => p.id === item.productId);
        return prod && item.quantity > prod.currentStock;
      });
      if (insufficient) {
        const prod = products.find((p) => p.id === insufficient.productId);
        playFeedbackTone('warn', settings.soundEnabled);
        setStockError(
          `Not enough stock for "${prod?.name ?? 'item'}" (Available: ${roundQty(
            prod?.currentStock ?? 0
          )} ${prod?.unit ?? ''}). Enable "Allow Negative Stock" in Settings to override.`
        );
        setTimeout(() => setStockError(null), 4000);
        return;
      }
    }

    setStockError(null);
    const summaryItems: SavedSummaryItem[] = itemsToCommit.reduce<SavedSummaryItem[]>(
      (acc, item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) return acc;
        const signed = isPos ? roundQty(item.quantity) : -roundQty(item.quantity);
        const rate = mode === 'IN' ? prod.costPrice : prod.sellingPrice;
        acc.push({
          id: prod.id,
          name: prod.name,
          tamilName: prod.tamilName,
          sku: prod.sku,
          image: prod.image,
          emoji: getCategoryVisual(prod.category).emoji,
          unit: prod.unit,
          delta: signed,
          unitPrice: rate,
          lineTotal: Math.round(Math.abs(signed) * rate),
          previousStock: roundQty(prod.currentStock),
          newStock: roundQty(prod.currentStock + signed),
          minStock: prod.minStock,
        });
        return acc;
      },
      []
    );

    const count = roundQty(itemsToCommit.reduce((s, item) => s + item.quantity, 0));
    const billSum = summaryItems.reduce((s, i) => s + i.lineTotal, 0);
    onCommitStock(mode, itemsToCommit, party.trim(), '');
    playFeedbackTone('save', settings.soundEnabled);
    setSavedSummary({
      mode,
      totalQty: count,
      billTotal: billSum,
      party: party.trim(),
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      items: summaryItems,
    });
    setBillCopied(false);
    setTray([]);
    setParty('');
  };

  const handleConfirm = () => {
    commitItems(tray);
  };

  const handleShareBillWhatsApp = async (summary: SavedSummary) => {
    const lines = summary.items.map(
      (it) =>
        `• ${it.name}: ${Math.abs(it.delta)} ${it.unit} × ${settings.currency}${it.unitPrice} = *${settings.currency}${it.lineTotal}*`
    );
    const text = [
      `🧁 *${settings.storeName}*${settings.storeTagline ? ` — ${settings.storeTagline}` : ''}`,
      settings.shopPhone ? `📞 ${settings.shopPhone}` : '',
      settings.shopTimings ? `🕒 Open: ${settings.shopTimings}` : '',
      settings.shopAddress ? `📍 ${settings.shopAddress}` : '',
      settings.gstNumber ? `GST: ${settings.gstNumber}` : '',
      `📅 ${new Date().toLocaleDateString('en-IN')} • ${summary.savedAt}`,
      summary.party ? `👤 Customer: ${summary.party}` : '',
      ``,
      ...lines,
      ``,
      `💰 *Total Amount: ${settings.currency}${summary.billTotal.toLocaleString('en-IN')}*`,
      settings.upiId ? `📲 UPI Pay: ${settings.upiId}` : '',
      settings.billFooter || `Thank you! Visit again 🙏`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: `${settings.storeName} Bill`, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setBillCopied(true);
      setTimeout(() => setBillCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  const totalUnits = roundQty(tray.reduce((sum, t) => sum + t.quantity, 0));
  const isAdding = mode === 'IN' || mode === 'PRODUCTION';

  const modeLabel =
    savedSummary?.mode === 'PRODUCTION'
      ? lang === 'ta'
        ? 'தயாரிப்பு சேமிக்கப்பட்டது!'
        : 'Kitchen Production Saved!'
      : savedSummary?.mode === 'IN'
      ? lang === 'ta'
        ? 'ஸ்டாக் உள் சேமிக்கப்பட்டது!'
        : 'Stock IN Saved!'
      : savedSummary?.mode === 'WASTE'
      ? lang === 'ta'
        ? 'வீண் பதிவு செய்யப்பட்டது!'
        : 'Wastage Recorded!'
      : lang === 'ta'
      ? 'விற்பனை & பில் சேமிக்கப்பட்டது!'
      : 'Sale & Bill Saved!';

  const modeBadgeLabel =
    savedSummary?.mode === 'PRODUCTION'
      ? 'Kitchen Production'
      : savedSummary?.mode === 'IN'
      ? 'Stock IN (Purchase)'
      : savedSummary?.mode === 'WASTE'
      ? 'Wastage / Spoiled'
      : 'Counter Sale & Bill';

  if (savedSummary) {
    const savedAdding = savedSummary.mode === 'IN' || savedSummary.mode === 'PRODUCTION';
    const isSaleBill = savedSummary.mode === 'OUT';
    const singleUnitLabel =
      savedSummary.items.length === 1
        ? `${Math.abs(savedSummary.items[0].delta)} ${savedSummary.items[0].unit}`
        : `${savedSummary.totalQty} total`;

    return (
      <div className="flex-1 flex items-center justify-center py-4 animate-pop-success">
        <div className="bg-white rounded-3xl border border-slate-200 max-w-3xl lg:max-w-4xl w-full p-5 sm:p-6 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: Celebration Panel + Primary Actions */}
          <div className="md:col-span-5 relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-teal-50/50 to-white p-6 flex flex-col justify-between gap-5 text-center print:hidden">
            <div className="pointer-events-none absolute -right-10 -bottom-10 w-36 h-36 rounded-full bg-emerald-200/25" />
            <div className="pointer-events-none absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-emerald-300/20" />

            <div className="relative space-y-3.5 pt-2">
              <div className="relative w-[72px] h-[72px] rounded-full bg-[#279970] text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/25">
                <span className="absolute inset-0 rounded-full bg-emerald-400/40 animate-ping" />
                <CheckCircle2 className="relative w-10 h-10 stroke-[2.5]" />
              </div>

              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white border border-emerald-200 text-[#1F835F] text-[11px] font-extrabold uppercase tracking-wider shadow-sm mb-2">
                  Saved at {savedSummary.savedAt}
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">
                  {modeLabel}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Updated{' '}
                  <strong className="text-slate-900">
                    {savedSummary.items.length}{' '}
                    {savedSummary.items.length === 1 ? 'item' : 'items'}
                  </strong>{' '}
                  • <strong className="text-slate-900">{singleUnitLabel}</strong>
                </p>

                {isSaleBill && (
                  <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-emerald-200 shadow-sm">
                    <Receipt className="w-4 h-4 text-[#279970]" />
                    <span className="text-xs font-bold text-slate-500">{t.billTotal}:</span>
                    <span className="text-lg font-black text-slate-900">
                      {settings.currency}
                      {savedSummary.billTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="relative space-y-2.5 pt-1">
              {isSaleBill && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => window.print()}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t.printBill}
                  </button>
                  <button
                    onClick={() => handleShareBillWhatsApp(savedSummary)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {billCopied ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    {billCopied ? 'Copied!' : t.whatsappBill}
                  </button>
                </div>
              )}

              <button
                onClick={() => setSavedSummary(null)}
                className={`w-full py-3.5 px-5 rounded-xl font-extrabold text-sm text-white active:translate-y-0.5 transition cursor-pointer ${
                  savedAdding
                    ? 'bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] shadow-[0_3px_0_#155F45]'
                    : savedSummary.mode === 'WASTE'
                    ? 'bg-gradient-to-br from-orange-500 to-orange-600 shadow-[0_3px_0_#C2410C]'
                    : 'bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] shadow-[0_3px_0_#A62F3B]'
                }`}
              >
                {t.makeAnother}
              </button>
              <button
                onClick={onGoHome}
                className="w-full py-3.5 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm shadow-[0_3px_0_#0f172a] active:translate-y-0.5 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {t.backToHome}
              </button>
            </div>
          </div>

          {/* RIGHT: Itemized Bill & Stock Receipt */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {settings.storeLogo && (
                    <img
                      src={settings.storeLogo}
                      alt={settings.storeName}
                      className="w-10 h-10 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0 shadow-sm"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base text-slate-900 truncate">
                      {isSaleBill ? `${settings.storeName} — Bill Receipt` : 'Updated Stock Receipt'}
                    </h3>
                    {isSaleBill && (settings.storeTagline || settings.shopTimings || settings.shopPhone || settings.shopAddress || settings.gstNumber) && (
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {[
                          settings.storeTagline,
                          settings.shopTimings && `Open: ${settings.shopTimings}`,
                          settings.shopAddress,
                          settings.shopPhone && `Ph: ${settings.shopPhone}`,
                          settings.gstNumber && `GST: ${settings.gstNumber}`,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                  {savedSummary.items.length}{' '}
                  {savedSummary.items.length === 1 ? 'Item' : 'Items'}
                </span>
              </div>

              <div className="space-y-2.5 max-h-[210px] overflow-y-auto pr-1">
                {savedSummary.items.map((item) => {
                  const isLowNow = item.newStock <= item.minStock;
                  const displayName =
                    lang === 'ta' && item.tamilName ? item.tamilName : item.name;
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center text-xl shrink-0 shadow-sm">
                          {item.image && !failedImages[item.id] ? (
                            <img
                              src={item.image}
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            item.emoji
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">{displayName}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-0.5">
                            {isSaleBill ? (
                              <>
                                {Math.abs(item.delta)} {item.unit} × {settings.currency}
                                {item.unitPrice} •{' '}
                              </>
                            ) : (
                              <>{item.previousStock} {item.unit} → </>
                            )}
                            <strong className={isLowNow ? 'text-amber-700' : 'text-slate-900'}>
                              {item.newStock} {item.unit} left
                            </strong>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isSaleBill && (
                          <p className="text-sm font-extrabold text-slate-900">
                            {settings.currency}
                            {item.lineTotal.toLocaleString('en-IN')}
                          </p>
                        )}
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                            item.delta > 0
                              ? 'bg-emerald-100 text-[#1F835F]'
                              : savedSummary.mode === 'WASTE'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-rose-100 text-[#C43B49]'
                          }`}
                        >
                          {item.delta > 0 ? `+${item.delta}` : item.delta} {item.unit}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isSaleBill && canSeePrices && (
              <div className="space-y-2">
                <div className="px-4 py-3 rounded-xl bg-slate-900 text-white flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {t.billTotal}
                  </span>
                  <span className="text-lg font-black">
                    {settings.currency}
                    {savedSummary.billTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                {settings.upiId?.trim() && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5A5CE6]">
                        Scan &amp; Pay (UPI)
                      </p>
                      <p className="text-xs font-mono font-bold text-slate-800 truncate">
                        {settings.upiId.trim()}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        GPay / PhonePe / Paytm • {settings.currency}
                        {savedSummary.billTotal.toLocaleString('en-IN')}
                      </p>
                    </div>
                    {upiQrDataUrl && (
                      <img
                        src={upiQrDataUrl}
                        alt="UPI Payment QR"
                        className="w-20 h-20 rounded-xl bg-white border border-slate-200 p-1 shrink-0 shadow-sm"
                      />
                    )}
                  </div>
                )}

                {settings.billFooter && (
                  <p className="text-[11px] text-center font-semibold text-slate-500">
                    {settings.billFooter}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Entry Type
                </p>
                <p className="text-xs font-extrabold text-slate-800 mt-0.5">{modeBadgeLabel}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Handled By
                </p>
                <p className="text-xs font-extrabold text-slate-800 mt-0.5 truncate">{staffName}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Party / Note
                </p>
                <p className="text-xs font-extrabold text-slate-800 mt-0.5 truncate">
                  {savedSummary.party || 'Walk-in / Routine'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sync Status
                </p>
                <p
                  className={`text-xs font-extrabold mt-0.5 ${
                    isOnline ? 'text-[#279970]' : 'text-amber-700'
                  }`}
                >
                  {isOnline ? 'Synced Online ✓' : 'Saved Offline (Queued)'}
                </p>
              </div>
            </div>

            <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs print:hidden">
              <span className="text-slate-600 font-medium">
                Saved to device &amp; audit history
              </span>
              <button
                onClick={onGoHistory}
                className="font-extrabold text-[#5A5CE6] hover:underline cursor-pointer shrink-0"
              >
                {t.viewHistory}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-3.5 sm:space-y-4 ${tray.length > 0 ? 'pb-40 sm:pb-32' : 'pb-20'}`}>
      {/* 4 Bakery Mode Tabs + Search + Scan */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <button
            onClick={() => onModeChange('IN')}
            className={`h-12 px-3.5 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              mode === 'IN'
                ? 'bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] border-[#17684B] text-white shadow-[0_3px_0_#155F45]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <ArrowDownCircle className="w-4 h-4 shrink-0" />
            <span>{t.modeStockIn}</span>
          </button>

          <button
            onClick={() => onModeChange('OUT')}
            className={`h-12 px-3.5 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              mode === 'OUT'
                ? 'bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] border-[#B83240] text-white shadow-[0_3px_0_#A62F3B]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <ArrowUpCircle className="w-4 h-4 shrink-0" />
            <span>{t.modeStockOut}</span>
          </button>

          <button
            onClick={() => onModeChange('PRODUCTION')}
            className={`h-12 px-3.5 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              mode === 'PRODUCTION'
                ? 'bg-gradient-to-br from-[#2C9CE6] to-[#1177BD] border-[#0E64A0] text-white shadow-[0_3px_0_#0D5B91]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <ChefHat className="w-4 h-4 shrink-0" />
            <span>{t.modeMadeToday}</span>
          </button>

          <button
            onClick={() => onModeChange('WASTE')}
            className={`h-12 px-3.5 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              mode === 'WASTE'
                ? 'bg-gradient-to-br from-orange-500 to-orange-600 border-orange-600 text-white shadow-[0_3px_0_#C2410C]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{t.modeWaste}</span>
          </button>
        </div>

        <div className="flex gap-2.5 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.searchPlaceholder}
              className="w-full h-12 pl-10 pr-10 rounded-xl bg-white border border-slate-200 focus:border-[#5A5CE6] focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-medium shadow-sm transition"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            onClick={onOpenScanner}
            className="h-12 px-4 sm:px-5 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] hover:brightness-105 text-white font-extrabold text-sm flex items-center gap-2 shrink-0 shadow-[0_3px_0_#3730A3] transition cursor-pointer"
          >
            <ScanLine className="w-4 h-4" />
            <span>{t.scan}</span>
          </button>
        </div>
      </div>

      {/* Counter vs Raw Material Sliding Segmented Toggle + Animated Category Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="relative inline-flex bg-white border border-slate-200 rounded-xl p-1 shrink-0 shadow-sm">
            {kindPillStyle.width > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-gradient-to-br from-[#6568F2] to-[#4A47D5] shadow-[0_2px_8px_rgba(90,92,230,0.32)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: `translate3d(${kindPillStyle.left}px, 0, 0)`,
                  width: `${kindPillStyle.width}px`,
                }}
              />
            )}
            {[
              { id: 'all', label: t.all },
              { id: 'finished', label: `🍬 ${t.counterTab}` },
              { id: 'raw', label: `🌾 ${t.rawTab}` },
            ].map((k) => {
              const isActive = kindFilter === k.id;
              return (
                <button
                  key={k.id}
                  ref={(el) => {
                    kindTabRefs.current[k.id] = el;
                  }}
                  onClick={() => {
                    setKindFilter(k.id as 'all' | ProductKind);
                    setSelectedCategory('All');
                  }}
                  className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors duration-200 active:scale-95 cursor-pointer ${
                    isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {k.label}
                </button>
              );
            })}
          </div>

          <div key={kindFilter} className="flex items-center gap-2">
            {categories.map((cat, idx) => {
              const vis = cat === 'All' ? { emoji: '📋' } : getCategoryVisual(cat);
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  style={{ animationDelay: `${Math.min(idx * 25, 150)}ms` }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all duration-200 active:scale-95 cursor-pointer animate-card-in ${
                    active
                      ? 'bg-slate-800 border-slate-800 text-white shadow-[0_2px_0_#0f172a] animate-pill-pop'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm'
                  }`}
                >
                  {vis.emoji} {cat}
                </button>
              );
            })}
          </div>
        </div>

        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-500 shadow-sm shrink-0">
          Showing{' '}
          <strong key={filteredProducts.length} className="inline-block text-slate-900 animate-count-pop">
            {filteredProducts.length}
          </strong>{' '}
          items
        </span>
      </div>

      {stockError && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border-2 border-rose-200 text-rose-800 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 animate-card-in">
          <span>⚠️ {stockError}</span>
          <button
            type="button"
            onClick={() => setStockError(null)}
            className="p-1 rounded-lg hover:bg-rose-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Photo-First Bakery Product Cards — Clean Tap-to-Focus Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-sm animate-card-in">
          <p className="text-base font-bold text-slate-800">No items found</p>
          <p className="text-xs text-slate-500">Try selecting &quot;All&quot; or clearing search</p>
        </div>
      ) : (
        <div
          key={`${mode}-${kindFilter}-${selectedCategory}`}
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4"
        >
          {filteredProducts.map((product, idx) => {
            const inTray = tray.find((tItem) => tItem.productId === product.id);
            const vis = getCategoryVisual(product.category);
            const freshness = getFreshnessInfo(product, settings.expiryWarningDays ?? 2);
            const qty = inTray?.quantity ?? 0;
            const isOut = product.currentStock <= 0;
            const isLow = product.currentStock <= product.minStock && !isOut;
            const projectedStock = roundQty(
              isAdding ? product.currentStock + qty : product.currentStock - qty
            );
            const showImg = Boolean(product.image) && !failedImages[product.id];
            const displayName = getProductDisplayName(product, lang);
            const rate = mode === 'IN' ? product.costPrice : product.sellingPrice;

            const cardActionLabel =
              mode === 'PRODUCTION'
                ? lang === 'ta'
                  ? '+ தயாரிப்பு சேர்'
                  : '+ Update Batch Qty'
                : mode === 'IN'
                ? lang === 'ta'
                  ? '+ ஸ்டாக் உள் (+)'
                  : '+ Add Stock IN'
                : mode === 'WASTE'
                ? lang === 'ta'
                  ? '- வீண் பதிவு (-)'
                  : '- Mark Waste Qty'
                : lang === 'ta'
                ? '- விற்பனை / பில் (-)'
                : '- Select & Sell';

            return (
              <div
                key={product.id}
                onClick={() => openQtyKeypad(product, qty)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openQtyKeypad(product, qty);
                  }
                }}
                style={{ animationDelay: `${Math.min(idx * 28, 200)}ms` }}
                className={`group animate-card-in overflow-hidden rounded-2xl border-2 flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                  qty > 0
                    ? isAdding
                      ? 'bg-emerald-50/40 border-[#279970] ring-2 ring-emerald-200 shadow-md'
                      : mode === 'WASTE'
                      ? 'bg-orange-50/40 border-orange-500 ring-2 ring-orange-200 shadow-md'
                      : 'bg-rose-50/40 border-[#DE5260] ring-2 ring-rose-200 shadow-md'
                    : 'bg-white border-slate-200/90 shadow-sm hover:border-[#5A5CE6]/60 hover:-translate-y-0.5 hover:shadow-md'
                }`}
              >
                <div>
                  <div className={`relative h-24 sm:h-32 w-full overflow-hidden ${vis.headerBg}`}>
                    {showImg ? (
                      <img
                        src={product.image}
                        alt={displayName}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl sm:text-5xl">
                        {vis.emoji}
                      </div>
                    )}

                    <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/25 to-transparent" />

                    <span className="hidden sm:inline-block absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/92 backdrop-blur-sm text-[10px] font-bold text-slate-800 shadow-sm">
                      {product.category}
                    </span>

                    {qty > 0 ? (
                      <span
                        className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-extrabold shadow-md ${
                          isAdding
                            ? 'bg-[#279970] text-white'
                            : mode === 'WASTE'
                            ? 'bg-orange-500 text-white'
                            : 'bg-[#DE5260] text-white'
                        }`}
                      >
                        {isAdding ? `+${qty}` : `-${qty}`} {product.unit}
                      </span>
                    ) : freshness ? (
                      <span
                        className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-sm bg-white/95 ${
                          freshness.status === 'expired'
                            ? 'text-rose-700 border-rose-200'
                            : freshness.status === 'soon'
                            ? 'text-amber-800 border-amber-300'
                            : 'text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {freshness.label}
                      </span>
                    ) : null}
                  </div>

                  <div className="px-2.5 sm:px-3.5 pt-2.5 pb-2 space-y-1.5">
                    <p className="font-extrabold text-xs sm:text-sm text-slate-900 leading-snug line-clamp-2 sm:line-clamp-1">
                      {displayName}
                    </p>

                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isOut ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        />
                        <span className="text-xs sm:text-[13px] font-extrabold text-slate-900 truncate">
                          {isOut
                            ? 'Out'
                            : `${roundQty(product.currentStock)} ${product.unit}`}
                        </span>
                      </div>

                      {qty > 0 ? (
                        <span className="text-[11px] font-extrabold text-slate-800 shrink-0">
                          {mode === 'OUT' && canSeePrices
                            ? `${settings.currency}${Math.round(qty * rate)}`
                            : `→ ${projectedStock} ${product.unit}`}
                        </span>
                      ) : canSeePrices ? (
                        <span className="text-[11px] font-bold text-slate-500 shrink-0">
                          {settings.currency}
                          {rate}/{product.unit}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="px-2.5 sm:px-3.5 pb-2.5 sm:pb-3.5">
                  {qty > 0 ? (
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openQtyKeypad(product, qty);
                        }}
                        className="flex-1 h-10 sm:h-11 px-1.5 rounded-xl bg-white border-2 border-indigo-200 hover:border-[#5A5CE6] text-[11px] sm:text-xs font-extrabold text-[#5A5CE6] flex items-center justify-center gap-1 shadow-sm cursor-pointer truncate"
                      >
                        <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span className="truncate">
                          {qty} {product.unit}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrayQty(product.id, 0);
                        }}
                        aria-label="Remove"
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`w-full h-10 sm:h-11 px-2 rounded-xl font-extrabold text-[11px] sm:text-sm border flex items-center justify-center text-center transition ${
                        isAdding
                          ? 'bg-emerald-50/90 text-[#1F835F] border-emerald-200 group-hover:bg-[#279970] group-hover:text-white group-hover:border-[#279970]'
                          : mode === 'WASTE'
                          ? 'bg-orange-50/90 text-orange-700 border-orange-200 group-hover:bg-orange-500 group-hover:text-white group-hover:border-orange-500'
                          : 'bg-rose-50/90 text-[#C43B49] border-rose-200 group-hover:bg-[#DE5260] group-hover:text-white group-hover:border-[#DE5260]'
                      }`}
                    >
                      <span className="truncate">{cardActionLabel}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DEDICATED SINGLE-PRODUCT UPDATE MODAL (Bottom Sheet on Mobile, 2-Col Modal on Tablet+) */}
      {keypadProduct && (
        <div
          className="fixed inset-0 !mt-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          onClick={() => setKeypadProductId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-pop-success max-h-[94dvh] overflow-y-auto sm:my-auto"
          >
            {/* Left Side: Unmistakable Product Identity, Mode, Live Preview & Quick Presets */}
            <div className="md:col-span-5 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4">
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                      mode === 'IN'
                        ? 'bg-emerald-100 text-[#1F835F]'
                        : mode === 'PRODUCTION'
                        ? 'bg-sky-100 text-sky-800'
                        : mode === 'WASTE'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-rose-100 text-[#C43B49]'
                    }`}
                  >
                    {mode === 'IN'
                      ? t.modeStockIn
                      : mode === 'PRODUCTION'
                      ? t.modeMadeToday
                      : mode === 'WASTE'
                      ? t.modeWaste
                      : t.modeStockOut}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400">{keypadProduct.sku}</span>
                    <button
                      type="button"
                      onClick={() => setKeypadProductId(null)}
                      className="md:hidden w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Highlighted Active Product Box */}
                <div className="p-2.5 sm:p-3 rounded-2xl bg-white border-2 border-indigo-200 shadow-sm flex items-center gap-3">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-2xl sm:text-3xl shrink-0">
                    {keypadProduct.image && !failedImages[keypadProduct.id] ? (
                      <img
                        src={keypadProduct.image}
                        alt={getProductDisplayName(keypadProduct, lang)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getCategoryVisual(keypadProduct.category).emoji
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5A5CE6]">
                      {lang === 'ta' ? 'தேர்ந்தெடுத்த பொருள்' : 'Selected Product'}
                    </p>
                    <p className="font-extrabold text-xs sm:text-sm lg:text-base text-slate-900 leading-snug line-clamp-2">
                      {getProductDisplayName(keypadProduct, lang)}
                    </p>
                  </div>
                </div>

                {/* Live Calculation Box */}
                {(() => {
                  const enteredNum = Math.max(0, Number(keypadValue) || 0);
                  const previewStock = roundQty(
                    isAdding
                      ? keypadProduct.currentStock + enteredNum
                      : keypadProduct.currentStock - enteredNum
                  );
                  const unitRate =
                    mode === 'IN' ? keypadProduct.costPrice : keypadProduct.sellingPrice;
                  return (
                    <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 sm:space-y-2 shadow-sm">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                        <span>{lang === 'ta' ? 'தற்போதைய ஸ்டாக்' : 'Current → New'}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-600 font-bold">
                            {roundQty(keypadProduct.currentStock)} {keypadProduct.unit}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span
                            className={`text-sm sm:text-base font-black ${
                              isAdding
                                ? 'text-[#1F835F]'
                                : previewStock < 0
                                ? 'text-rose-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {previewStock} {keypadProduct.unit}
                          </span>
                        </div>
                      </div>
                      {mode === 'OUT' && enteredNum > 0 && canSeePrices && (
                        <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-500">{t.billTotal}</span>
                          <span className="text-[#C43B49] text-sm font-black">
                            {settings.currency}
                            {Math.round(enteredNum * unitRate).toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* 1-Tap Direct Presets (Horizontal strip on phone, 3x2 grid on tablet+) */}
              <div className="space-y-1.5 sm:space-y-2">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {lang === 'ta' ? 'நேரடி அளவு தேர்வு (1 Tap)' : '1-Tap Quick Quantities'}
                </p>
                <div className="flex md:grid md:grid-cols-3 gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {(keypadProduct.unit === 'kg'
                    ? [
                        { label: '250g', val: '0.25' },
                        { label: '500g', val: '0.5' },
                        { label: '1 kg', val: '1' },
                        { label: '2 kg', val: '2' },
                        { label: '5 kg', val: '5' },
                        { label: '10 kg', val: '10' },
                      ]
                    : [
                        { label: `1 ${keypadProduct.unit}`, val: '1' },
                        { label: `2 ${keypadProduct.unit}`, val: '2' },
                        { label: `5 ${keypadProduct.unit}`, val: '5' },
                        { label: `10`, val: '10' },
                        { label: `25`, val: '25' },
                        { label: `50`, val: '50' },
                      ]
                  ).map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setKeypadFreshOpen(false);
                        setKeypadValue(chip.val);
                      }}
                      className={`h-9 sm:h-10 px-3 md:px-1 rounded-xl text-xs font-extrabold border whitespace-nowrap shrink-0 transition cursor-pointer ${
                        keypadValue === chip.val
                          ? 'bg-[#5A5CE6] border-[#5A5CE6] text-white shadow-sm'
                          : 'bg-white hover:bg-indigo-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Side: Big Digital Screen, Numpad & Instant Save for This Product */}
            <div className="md:col-span-7 p-3.5 sm:p-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-2.5 sm:gap-3.5">
              <div className="hidden md:flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {lang === 'ta'
                      ? `${getProductDisplayName(keypadProduct, lang)} — அளவு`
                      : `Update Qty: ${getProductDisplayName(keypadProduct, lang)}`}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAdding
                      ? lang === 'ta'
                        ? 'இந்த பொருளுக்கு மட்டும் அளவு சேர்க்கவும்'
                        : 'Set quantity for this item & save immediately'
                      : lang === 'ta'
                      ? 'இந்த பொருளில் இருந்து கழிக்க வேண்டிய அளவு'
                      : 'Set quantity to deduct & save immediately'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setKeypadProductId(null)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Big Display + +/- Nudge */}
              {(() => {
                const isDecimalUnit =
                  keypadProduct.unit === 'kg' || keypadProduct.unit === 'ltr';
                const nudgeStep = isDecimalUnit ? 0.5 : 1;
                const currentNum = Math.max(0, Number(keypadValue) || 0);
                return (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setKeypadFreshOpen(false);
                        setKeypadValue(
                          String(Math.max(0, roundQty(currentNum - nudgeStep)))
                        );
                      }}
                      aria-label="Decrease quantity"
                      className="w-16 sm:w-20 md:w-24 h-12 sm:h-14 rounded-2xl bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] hover:brightness-105 active:translate-y-[1px] shadow-[0_3px_0_#A62F3B] active:shadow-none flex items-center justify-center text-white cursor-pointer shrink-0 transition"
                    >
                      <Minus className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
                    </button>

                    <div className="flex-1 h-12 sm:h-14 px-3.5 sm:px-4 rounded-2xl bg-slate-50 border-2 border-[#5A5CE6] flex items-center justify-between min-w-0">
                      <span className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate">
                        {keypadValue || '0'}
                      </span>
                      <span className="text-xs font-extrabold text-slate-400 uppercase shrink-0 ml-2">
                        {keypadProduct.unit}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setKeypadFreshOpen(false);
                        setKeypadValue(String(roundQty(currentNum + nudgeStep)));
                      }}
                      aria-label="Increase quantity"
                      className="w-16 sm:w-20 md:w-24 h-12 sm:h-14 rounded-2xl bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] hover:brightness-105 active:translate-y-[1px] shadow-[0_3px_0_#155F45] active:shadow-none flex items-center justify-center text-white cursor-pointer shrink-0 transition"
                    >
                      <Plus className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
                    </button>
                  </div>
                );
              })()}

              {/* Optional Customer / Supplier / Reason Input inside Modal */}
              {mode === 'WASTE' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {WASTE_REASONS.map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setParty(r)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                        party === r
                          ? 'bg-orange-500 border-orange-500 text-white'
                          : 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={party}
                onChange={(e) => setParty(e.target.value)}
                placeholder={
                  mode === 'PRODUCTION'
                    ? 'Batch note (Optional, e.g. Morning Batch)'
                    : mode === 'IN'
                    ? 'Supplier / Invoice (Optional)'
                    : mode === 'WASTE'
                    ? 'Reason (Optional, e.g. Expired)'
                    : 'Customer Name / Phone (Optional)'
                }
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none focus:bg-white focus:border-[#5A5CE6]"
              />

              {/* Tactile Number Pad */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleKeypadDigit(digit)}
                    className="h-11 sm:h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-[1px] border border-slate-200 shadow-[0_3px_0_#CBD5E1] active:shadow-none text-base sm:text-lg font-extrabold text-slate-900 transition cursor-pointer"
                  >
                    {digit}
                  </button>
                ))}

                {keypadProduct.unit === 'kg' || keypadProduct.unit === 'ltr' ? (
                  <button
                    type="button"
                    onClick={() => handleKeypadDigit('.')}
                    className="h-11 sm:h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-[1px] border border-slate-200 shadow-[0_3px_0_#CBD5E1] text-2xl font-black text-slate-800 transition cursor-pointer"
                  >
                    .
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setKeypadFreshOpen(false);
                      setKeypadValue('');
                    }}
                    className="h-11 sm:h-12 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 shadow-[0_3px_0_#FECDD3] text-sm font-extrabold text-rose-700 transition cursor-pointer"
                  >
                    {t.clear}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleKeypadDigit('0')}
                  className="h-11 sm:h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-[1px] border border-slate-200 shadow-[0_3px_0_#CBD5E1] text-base sm:text-lg font-extrabold text-slate-900 transition cursor-pointer"
                >
                  0
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setKeypadFreshOpen(false);
                    setKeypadValue((prev) => prev.slice(0, -1));
                  }}
                  className="h-11 sm:h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-[1px] border border-slate-200 shadow-[0_3px_0_#CBD5E1] flex items-center justify-center text-slate-700 transition cursor-pointer"
                  aria-label="Backspace"
                >
                  <Delete className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              {/* Direct Save Now + Multi-Item Option */}
              {(() => {
                const otherTrayCount = tray.filter(
                  (item) => item.productId !== keypadProduct.id
                ).length;
                const enteredNum = Math.max(0, Number(keypadValue) || 0);
                const canSave = enteredNum > 0;

                return (
                  <div className="grid grid-cols-12 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleKeypadAddToTray}
                      className="col-span-5 h-12 px-2 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs sm:text-sm font-extrabold text-slate-800 cursor-pointer"
                    >
                      {enteredNum <= 0
                        ? lang === 'ta'
                          ? 'பட்டியலில் நீக்கு'
                          : 'Remove'
                        : lang === 'ta'
                        ? '+ பட்டியலில் சேர்'
                        : '+ Add More Items'}
                    </button>

                    <button
                      type="button"
                      disabled={!canSave}
                      onClick={handleKeypadSaveNow}
                      className={`col-span-7 h-12 px-3 rounded-2xl font-extrabold text-xs sm:text-sm text-white active:translate-y-[1px] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isAdding
                          ? 'bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] shadow-[0_3px_0_#155F45]'
                          : mode === 'WASTE'
                          ? 'bg-gradient-to-br from-orange-500 to-orange-600 shadow-[0_3px_0_#C2410C]'
                          : 'bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] shadow-[0_3px_0_#A62F3B]'
                      }`}
                    >
                      {otherTrayCount > 0
                        ? lang === 'ta'
                          ? `எல்லாம் சேமி (${otherTrayCount + 1}) ✓`
                          : `Save All (${otherTrayCount + 1} Items) ✓`
                        : !canSave
                        ? lang === 'ta'
                          ? 'அளவு (> 0) உள்ளிடவும்'
                          : 'Enter Qty (> 0)'
                        : lang === 'ta'
                        ? `${isAdding ? '+' : '-'}${enteredNum} ${keypadProduct.unit} சேமி ✓`
                        : `Save ${isAdding ? '+' : '-'}${enteredNum} ${keypadProduct.unit} Now ✓`}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ALWAYS STICKY BOTTOM BAR — Shows Specific Selected Product Chips! */}
      <div className="fixed bottom-0 inset-x-0 !mt-0 z-40 bg-white/95 backdrop-blur-md border-t-2 border-slate-200 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.12)] px-3 sm:px-6 lg:px-8 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        {tray.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-slate-500">
            <span>
              {lang === 'ta'
                ? '👆 மேலே உள்ள பொருளை தொட்டு அதன் ஸ்டாக் அளவை உடனே மாற்றவும் (அல்லது பார்கோடு ஸ்கேன்)'
                : '👆 Tap any product card above to focus & update that item directly (or scan barcode)'}
            </span>
            <span className="text-xs font-extrabold text-[#5A5CE6]">
              {filteredProducts.length} {lang === 'ta' ? 'பொருட்கள்' : 'items shown'}
            </span>
          </div>
        ) : (
          <div className="w-full space-y-2">
            {mode === 'WASTE' && (
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                <span className="text-xs font-bold text-slate-500 shrink-0">Reason:</span>
                {WASTE_REASONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setParty(r)}
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer ${
                      party === r
                        ? 'bg-orange-500 border-orange-500 text-white'
                        : 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {/* Explicit Selected Product Chips with Photos & Qty */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0">
                {lang === 'ta' ? 'தேர்வு:' : 'Updating:'}
              </span>
              {tray.map((item) => {
                const prod = products.find((p) => p.id === item.productId);
                if (!prod) return null;
                return (
                  <div
                    key={prod.id}
                    className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full border text-xs font-extrabold shrink-0 ${
                      isAdding
                        ? 'bg-emerald-50 border-emerald-200 text-[#1F835F]'
                        : mode === 'WASTE'
                        ? 'bg-orange-50 border-orange-200 text-orange-800'
                        : 'bg-rose-50 border-rose-200 text-[#C43B49]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openQtyKeypad(prod, item.quantity)}
                      className="flex items-center gap-1.5 cursor-pointer hover:underline"
                    >
                      <span>{getProductDisplayName(prod, lang)}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white text-[11px] font-black shadow-sm">
                        {isAdding ? '+' : '-'}
                        {item.quantity} {prod.unit}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTrayQty(prod.id, 0)}
                      className="p-0.5 rounded-full hover:bg-white/80 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
              <input
                type="text"
                value={party}
                onChange={(e) => setParty(e.target.value)}
                placeholder={
                  mode === 'PRODUCTION'
                    ? 'Batch note (e.g. Morning Batch)'
                    : mode === 'IN'
                    ? 'Supplier / Invoice (Optional)'
                    : mode === 'WASTE'
                    ? 'Reason (e.g. Expired / Stale)'
                    : 'Customer Name / Phone (Optional)'
                }
                className="sm:w-72 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:bg-white focus:border-[#5A5CE6]"
              />

              <div className="flex items-center justify-between sm:justify-end gap-3 flex-1">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTray([])}
                    className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    {t.clear}
                  </button>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      {mode === 'OUT' && canSeePrices ? t.billTotal : t.selected}
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-slate-900">
                      {mode === 'OUT' && canSeePrices ? (
                        <span className="flex items-center gap-2">
                          <span className="text-[#C43B49]">
                            {settings.currency}
                            {liveBillTotal.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            ({tray.length} items • {totalUnits})
                          </span>
                        </span>
                      ) : (
                        `${tray.length} items (${totalUnits} units/kg)`
                      )}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleConfirm}
                  className={`px-6 py-3 rounded-xl font-extrabold text-sm sm:text-base text-white active:translate-y-[2px] transition cursor-pointer ${
                    isAdding
                      ? 'bg-gradient-to-br from-[#2BA57A] to-[#1D7F5C] shadow-[0_4px_0_#155F45]'
                      : mode === 'WASTE'
                      ? 'bg-gradient-to-br from-orange-500 to-orange-600 shadow-[0_4px_0_#C2410C]'
                      : 'bg-gradient-to-br from-[#E55E6B] to-[#CC3E4D] shadow-[0_4px_0_#A62F3B]'
                  }`}
                >
                  {mode === 'PRODUCTION'
                    ? t.saveMadeToday
                    : mode === 'IN'
                    ? t.saveStockIn
                    : mode === 'WASTE'
                    ? t.saveWaste
                    : t.saveStockOut}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
