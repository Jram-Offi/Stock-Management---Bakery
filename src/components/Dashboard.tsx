import React from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChefHat,
  ScanLine,
  Package,
  CalendarClock,
  AlertTriangle,
  Trash2,
  History,
  BarChart3,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import {
  ActiveTab,
  AdvanceOrder,
  Product,
  QuickMode,
  StockMovement,
  StoreSettings,
} from '../types/stock';
import { roundQty } from '../utils/visuals';
import { COPY } from '../utils/i18n';

interface DashboardProps {
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
  todayEntriesCount: number;
  activeUserName: string;
  isAdmin: boolean;
  onNavigate: (tab: ActiveTab, filterMode?: 'all' | 'low' | 'expiring') => void;
  onQuickMode: (mode: QuickMode) => void;
  onOpenScanner: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  products,
  movements,
  orders,
  settings,
  todayEntriesCount,
  activeUserName,
  isAdmin,
  onNavigate,
  onQuickMode,
  onOpenScanner,
}) => {
  const lang = settings.language ?? 'en';
  const t = COPY[lang];

  const lowStockCount = products.filter((p) => p.currentStock <= p.minStock).length;
  const healthyCount = products.length - lowStockCount;
  const healthyPct = products.length > 0 ? Math.round((healthyCount / products.length) * 100) : 100;
  const counterCount = products.filter((p) => p.kind === 'finished').length;
  const rawCount = products.filter((p) => p.kind === 'raw').length;

  const activeOrders = orders.filter((o) => o.status !== 'delivered');
  const pendingOrdersCount = activeOrders.length;
  const todayISO = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  })();
  const dueTodayCount = activeOrders.filter((o) => o.pickupDate === todayISO).length;

  const today = new Date().toDateString();
  const todayMovs = movements.filter((m) => new Date(m.createdAt).toDateString() === today);
  const todayProduced = roundQty(
    todayMovs
      .filter((m) => m.type === 'PRODUCTION')
      .reduce((sum, m) => sum + Math.abs(m.quantity), 0)
  );
  const todayIn = roundQty(
    todayMovs.filter((m) => m.type === 'IN').reduce((sum, m) => sum + Math.abs(m.quantity), 0)
  );
  const todayOut = roundQty(
    todayMovs.filter((m) => m.type === 'OUT').reduce((sum, m) => sum + Math.abs(m.quantity), 0)
  );
  const todayWaste = roundQty(
    todayMovs.filter((m) => m.type === 'WASTE').reduce((sum, m) => sum + Math.abs(m.quantity), 0)
  );

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t.goodMorning : hour < 17 ? t.goodAfternoon : t.goodEvening;
  const firstName = activeUserName.split(' ')[0] || 'Archana';
  const dateLabel = new Date().toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="flex-1 flex flex-col gap-4">
      {/* Personalized Greeting + Compact Scan Barcode Button beside Date Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 tracking-tight">
              {greeting}, {firstName} 👋
            </h2>
            <p className="text-[11px] sm:text-xs lg:text-sm text-slate-500">{t.bakerySubtitle}</p>
          </div>
          <div className="sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 shadow-sm shrink-0">
            <Calendar className="w-3 h-3 text-[#5A5CE6]" />
            <span>{dateLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Compact Animated Scan Barcode Button */}
          <button
            onClick={onOpenScanner}
            className="w-full sm:w-auto justify-center group relative overflow-hidden flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] hover:brightness-105 active:translate-y-[1px] text-white text-xs sm:text-sm font-extrabold shadow-[0_3px_0_#3730A3] active:shadow-none transition cursor-pointer"
          >
            <span className="relative flex items-center justify-center w-5 h-5 overflow-hidden">
              <ScanLine className="w-4 h-4" />
              <span className="absolute inset-x-0 h-[1.5px] bg-emerald-300 shadow-[0_0_6px_#6ee7b7] animate-scan-beam" />
            </span>
            <span>{t.scanBarcode}</span>
          </button>

          {/* Date Pill */}
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 shadow-sm shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#5A5CE6]" />
            <span>{dateLabel}</span>
          </div>
        </div>
      </div>

      {/* Main Concentric-Styled 2-3-4 Tablet & Mobile Action Grid */}
      <div className="flex-1 flex flex-col gap-3 sm:gap-4">
        {/* ROW 1: 1. STOCK IN (GREEN) & 2. STOCK OUT (ROSE) */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 min-h-[108px] sm:min-h-[126px]">
          {/* STOCK IN TILE (GREEN) */}
          <button
            onClick={() => onQuickMode('IN')}
            className="group relative overflow-hidden h-full p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#2BA57A] via-[#24956D] to-[#1D7F5C] ring-1 ring-inset ring-white/25 hover:brightness-[1.03] active:translate-y-[2px] shadow-[0_5px_0_#155F45,0_10px_20px_-6px_rgba(29,127,92,0.32)] active:shadow-[0_2px_0_#155F45] text-white flex items-center justify-between gap-3 sm:gap-4 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-10 -bottom-12 w-40 h-40 rounded-full bg-white/[0.09] group-hover:scale-105 transition-transform duration-500" />
            <div className="pointer-events-none absolute -right-3 -bottom-5 w-24 h-24 rounded-full bg-white/[0.11] flex items-center justify-center">
              <ArrowDownCircle className="w-11 h-11 text-white/20 -rotate-12 group-hover:rotate-0 transition-transform duration-300" />
            </div>

            <div className="relative flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                <ArrowDownCircle className="w-7 h-7 sm:w-9 sm:h-9 text-white animate-bob-down" />
              </div>
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-black/15 border border-white/15 text-[10px] font-bold uppercase tracking-wider mb-1">
                  Plus (+) Purchase
                </span>
                <p className="text-base sm:text-lg lg:text-2xl font-extrabold tracking-tight leading-tight">
                  {t.stockInTitle}
                </p>
                <p className="text-[11px] sm:text-xs lg:text-sm text-emerald-50/95 font-medium mt-0.5 truncate">
                  {t.stockInSub}
                </p>
              </div>
            </div>

            <div className="relative inline-flex self-start items-center gap-1 px-2.5 py-1 rounded-full bg-black/15 border border-white/20 backdrop-blur-sm shrink-0 group-hover:bg-black/20 transition">
              <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">+{todayIn}</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* STOCK OUT TILE (ROSE) */}
          <button
            onClick={() => onQuickMode('OUT')}
            className="group relative overflow-hidden h-full p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#E55E6B] via-[#DC4E5D] to-[#CB3E4D] ring-1 ring-inset ring-white/25 hover:brightness-[1.03] active:translate-y-[2px] shadow-[0_5px_0_#A62F3B,0_10px_20px_-6px_rgba(204,62,77,0.32)] active:shadow-[0_2px_0_#A62F3B] text-white flex items-center justify-between gap-3 sm:gap-4 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-10 -bottom-12 w-40 h-40 rounded-full bg-white/[0.09] group-hover:scale-105 transition-transform duration-500" />
            <div className="pointer-events-none absolute -right-3 -bottom-5 w-24 h-24 rounded-full bg-white/[0.11] flex items-center justify-center">
              <ArrowUpCircle className="w-11 h-11 text-white/20 rotate-12 group-hover:rotate-6 transition-transform duration-300" />
            </div>

            <div className="relative flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                <ArrowUpCircle className="w-7 h-7 sm:w-9 sm:h-9 text-white animate-bob-up" />
              </div>
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-black/15 border border-white/15 text-[10px] font-bold uppercase tracking-wider mb-1">
                  Minus (-)
                </span>
                <p className="text-base sm:text-lg lg:text-2xl font-extrabold tracking-tight leading-tight">
                  {t.stockOutTitle}
                </p>
                <p className="text-[11px] sm:text-xs lg:text-sm text-rose-50/95 font-medium mt-0.5 truncate">
                  {t.stockOutSub}
                </p>
              </div>
            </div>

            <div className="relative inline-flex self-start items-center gap-1 px-2.5 py-1 rounded-full bg-black/15 border border-white/20 backdrop-blur-sm shrink-0 group-hover:bg-black/20 transition">
              <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">-{todayOut}</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>

        {/* ROW 2: 3. MADE TODAY (SKY BLUE), 4. ALL ITEMS (WHITE), 5. BULK ORDERS (VIOLET) */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 min-h-[108px] sm:min-h-[116px]">
          {/* MADE TODAY TILE */}
          <button
            onClick={() => onQuickMode('PRODUCTION')}
            className="group relative overflow-hidden h-full p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#2C9CE6] via-[#1B8CD6] to-[#1177BD] ring-1 ring-inset ring-white/25 hover:brightness-[1.03] active:translate-y-[2px] shadow-[0_5px_0_#0D5B91,0_10px_20px_-6px_rgba(17,119,189,0.32)] active:shadow-[0_2px_0_#0D5B91] text-white flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-10 -bottom-12 w-36 h-36 rounded-full bg-white/[0.09] group-hover:scale-105 transition-transform duration-500" />
            <div className="pointer-events-none absolute -right-3 -bottom-5 w-22 h-22 p-5 rounded-full bg-white/[0.11] flex items-center justify-center">
              <ChefHat className="w-10 h-10 text-white/20 -rotate-12 group-hover:rotate-0 transition-transform duration-300" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 p-2.5 sm:p-3 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                <ChefHat className="w-6 h-6 sm:w-7 sm:h-7 text-white animate-bob-down" />
              </div>
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-black/15 border border-white/15 text-[10px] font-bold uppercase tracking-wider mb-1">
                  Plus (+) Kitchen
                </span>
                <p className="text-sm sm:text-base lg:text-xl font-extrabold tracking-tight leading-tight truncate">
                  {t.madeTodayTitle}
                </p>
                <p className="text-[11px] sm:text-xs text-sky-50/95 font-medium mt-0.5 truncate">
                  {t.madeTodaySub}
                </p>
              </div>
            </div>

            <div className="relative inline-flex self-start items-center gap-1 px-2.5 py-1 rounded-full bg-black/15 border border-white/20 backdrop-blur-sm shrink-0 group-hover:bg-black/20 transition">
              <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">+{todayProduced}</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* ALL ITEMS TILE */}
          <button
            onClick={() => onNavigate('inventory', 'all')}
            className="group relative overflow-hidden h-full p-4 sm:p-5 rounded-2xl bg-white hover:bg-slate-50/90 active:translate-y-[2px] text-slate-900 border-2 border-slate-200 shadow-[0_5px_0_#CBD5E1,0_8px_18px_-6px_rgba(15,23,42,0.08)] active:shadow-[0_2px_0_#CBD5E1] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-10 -bottom-12 w-36 h-36 rounded-full bg-slate-100 group-hover:scale-105 transition-transform duration-500" />
            <div className="pointer-events-none absolute -right-3 -bottom-5 w-22 h-22 p-5 rounded-full bg-slate-200/60 flex items-center justify-center">
              <Package className="w-10 h-10 text-slate-400/50 -rotate-12 group-hover:rotate-0 transition-transform duration-300" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <Package className="w-6 h-6 sm:w-7 sm:h-7 animate-float-slow" />
              </div>
              <div className="min-w-0">
                <p className="text-sm sm:text-base lg:text-xl font-extrabold tracking-tight leading-tight truncate">
                  {t.allItemsTitle}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 font-semibold mt-0.5 truncate">
                  {t.allItemsSub}
                </p>
              </div>
            </div>

            <div className="relative flex self-start flex-col items-end gap-1 shrink-0">
              <div className="flex items-center gap-1 text-[11px] font-bold bg-slate-100/90 px-2 py-0.5 rounded-full border border-slate-200/80">
                <span className="text-[#279970]">{healthyCount} OK</span>
                <span className="text-slate-300">•</span>
                <span className={lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}>
                  {lowStockCount} Low
                </span>
              </div>
              <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70 mr-1">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#279970] to-emerald-400 transition-all duration-500"
                  style={{ width: `${healthyPct}%` }}
                />
              </div>
            </div>
          </button>

          {/* ADVANCE / BULK ORDERS TILE */}
          <button
            onClick={() => onNavigate('orders')}
            className="sm:col-span-2 lg:col-span-1 group relative overflow-hidden h-full p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#8758F2] via-[#7445DE] to-[#6032C9] ring-1 ring-inset ring-white/25 hover:brightness-[1.03] active:translate-y-[2px] shadow-[0_5px_0_#4A22A4,0_10px_20px_-6px_rgba(96,50,201,0.32)] active:shadow-[0_2px_0_#4A22A4] text-white flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-10 -bottom-12 w-36 h-36 rounded-full bg-white/[0.09] group-hover:scale-105 transition-transform duration-500" />
            <div className="pointer-events-none absolute -right-3 -bottom-5 w-22 h-22 p-5 rounded-full bg-white/[0.11] flex items-center justify-center">
              <CalendarClock className="w-10 h-10 text-white/20 -rotate-12 group-hover:rotate-0 transition-transform duration-300" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 p-2.5 sm:p-3 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                <CalendarClock className="w-6 h-6 sm:w-7 sm:h-7 text-white animate-float-slow" />
              </div>
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-black/15 border border-white/15 text-[10px] font-bold uppercase tracking-wider mb-1">
                  {dueTodayCount > 0 ? `${dueTodayCount} Due Today` : 'Bookings'}
                </span>
                <p className="text-sm sm:text-base lg:text-xl font-extrabold tracking-tight leading-tight truncate">
                  {t.ordersTitle}
                </p>
                <p className="text-[11px] sm:text-xs text-purple-50/95 font-medium mt-0.5 truncate">
                  {t.ordersSub}
                </p>
              </div>
            </div>

            <div className="relative inline-flex self-start items-center gap-1 px-2.5 py-1 rounded-full bg-black/15 border border-white/20 backdrop-blur-sm shrink-0 group-hover:bg-black/20 transition">
              <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">{pendingOrdersCount} Active</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>

        {/* ROW 3: LOW STOCK, WASTE/OLD, HISTORY (+ REPORTS FOR ADMIN ONLY!) */}
        <div
          className={`grid grid-cols-2 ${
            isAdmin ? 'lg:grid-cols-4' : 'sm:grid-cols-3'
          } gap-3 sm:gap-4 min-h-[88px] sm:min-h-[96px]`}
        >
          {/* LOW STOCK */}
          <button
            onClick={() => onNavigate('inventory', 'low')}
            className={`group relative overflow-hidden p-4 rounded-2xl border-2 active:translate-y-[2px] flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
              lowStockCount > 0
                ? 'bg-gradient-to-br from-amber-50 to-orange-50/70 border-amber-300 shadow-[0_4px_0_#FCD34D] active:shadow-[0_1px_0_#FCD34D] hover:brightness-[0.99]'
                : 'bg-white border-slate-200 shadow-[0_4px_0_#CBD5E1] hover:bg-slate-50'
            }`}
          >
            <div className="pointer-events-none absolute -right-7 -bottom-8 w-24 h-24 rounded-full bg-amber-300/20" />
            <div className="pointer-events-none absolute -right-2 -bottom-3 w-14 h-14 rounded-full bg-amber-300/25 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-600/25" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div
                className={`relative w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  lowStockCount > 0
                    ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {lowStockCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500 border-2 border-white" />
                  </span>
                )}
                <AlertTriangle className="w-5 h-5 group-hover:scale-110 transition-transform" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm lg:text-base font-extrabold text-slate-900">{t.lowStockTitle}</p>
                <p className="text-[11px] sm:text-xs font-bold text-amber-700 mt-0.5 truncate">
                  {lowStockCount > 0 ? `${lowStockCount} Low / Refill` : 'All Good'}
                </p>
              </div>
            </div>
            <ChevronRight className="relative self-start w-4 h-4 text-amber-600/80 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
          </button>

          {/* WASTE / SPOILED */}
          <button
            onClick={() => onQuickMode('WASTE')}
            className="group relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-orange-50 to-rose-50/60 border-2 border-orange-200 shadow-[0_4px_0_#FDBA74] active:translate-y-[2px] active:shadow-[0_1px_0_#FDBA74] hover:brightness-[0.99] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
          >
            <div className="pointer-events-none absolute -right-7 -bottom-8 w-24 h-24 rounded-full bg-orange-200/30" />
            <div className="pointer-events-none absolute -right-2 -bottom-3 w-14 h-14 rounded-full bg-orange-200/35 flex items-center justify-center">
              <Trash2 className="w-6 h-6 text-orange-600/25" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-400 to-orange-500 text-white shadow-sm flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm lg:text-base font-extrabold text-slate-900">{t.wasteTitle}</p>
                <p className="text-[11px] sm:text-xs font-bold text-orange-700 mt-0.5 truncate">
                  {todayWaste > 0 ? `-${todayWaste} wasted today` : 'Spoiled / Expired'}
                </p>
              </div>
            </div>
            <ChevronRight className="relative self-start w-4 h-4 text-orange-500 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
          </button>

          {/* HISTORY */}
          <button
            onClick={() => onNavigate('ledger')}
            className={`${
              !isAdmin ? 'col-span-2 sm:col-span-1' : ''
            } group relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-white border-2 border-slate-200 shadow-[0_4px_0_#CBD5E1] active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] hover:bg-slate-50 flex items-center justify-between gap-2 sm:gap-3 text-left transition-all cursor-pointer`}
          >
            <div className="pointer-events-none absolute -right-7 -bottom-8 w-24 h-24 rounded-full bg-indigo-50" />
            <div className="pointer-events-none absolute -right-2 -bottom-3 w-14 h-14 rounded-full bg-indigo-100/70 flex items-center justify-center">
              <History className="w-6 h-6 text-indigo-400/40" />
            </div>

            <div className="relative flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 text-[#5A5CE6] border border-indigo-100 flex items-center justify-center shrink-0">
                <History className="w-5 h-5 group-hover:-rotate-45 transition-transform duration-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm lg:text-base font-extrabold text-slate-900">{t.historyTitle}</p>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-0.5 truncate">
                  {todayEntriesCount} Entries Today
                </p>
              </div>
            </div>
            <ChevronRight className="relative self-start w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
          </button>

          {/* REPORTS (ADMIN ONLY) */}
          {isAdmin && (
            <button
              onClick={() => onNavigate('reports')}
              className="group relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 ring-1 ring-inset ring-white/10 hover:brightness-110 active:translate-y-[2px] shadow-[0_4px_0_#0f172a] active:shadow-[0_1px_0_#0f172a] text-white flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="pointer-events-none absolute -right-7 -bottom-8 w-24 h-24 rounded-full bg-white/[0.06]" />
              <div className="pointer-events-none absolute -right-2 -bottom-3 w-14 h-14 rounded-full bg-white/[0.07] flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-white/20" />
              </div>

              <div className="relative flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/10 flex items-end justify-center gap-1 pb-2.5 px-2 shrink-0">
                  <span className="w-1.5 h-3 rounded-full bg-emerald-400 animate-bar-1" />
                  <span className="w-1.5 h-5 rounded-full bg-indigo-400 animate-bar-2" />
                  <span className="w-1.5 h-4 rounded-full bg-amber-300 animate-bar-3" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm lg:text-base font-extrabold">{t.reportsTitle}</p>
                  <p className="text-[11px] sm:text-xs text-slate-300 font-medium mt-0.5 truncate">
                    {t.reportsSub}
                  </p>
                </div>
              </div>
              <ChevronRight className="relative self-start w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <button
          onClick={() => onNavigate('inventory', 'all')}
          className="bg-white hover:border-slate-300 hover:-translate-y-0.5 transition rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm cursor-pointer"
        >
          <span className="text-xs font-semibold text-slate-500">{t.counterItems}</span>
          <span className="text-sm font-extrabold text-slate-900">{counterCount}</span>
        </button>
        <button
          onClick={() => onNavigate('inventory', 'all')}
          className="bg-white hover:border-slate-300 hover:-translate-y-0.5 transition rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm cursor-pointer"
        >
          <span className="text-xs font-semibold text-slate-500">{t.rawMaterials}</span>
          <span className="text-sm font-extrabold text-slate-900">{rawCount}</span>
        </button>
        <button
          onClick={() => onNavigate('ledger')}
          className="bg-white hover:border-emerald-200 hover:-translate-y-0.5 transition rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm cursor-pointer"
        >
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#279970]" />
            {t.madeIn}
          </span>
          <span className="text-sm font-extrabold text-[#279970]">
            +{todayProduced} / +{todayIn}
          </span>
        </button>
        <button
          onClick={() => onNavigate('ledger')}
          className="bg-white hover:border-rose-200 hover:-translate-y-0.5 transition rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm cursor-pointer"
        >
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#DE5260]" />
            {t.outWaste}
          </span>
          <span className="text-sm font-extrabold text-[#DE5260]">
            -{todayOut} / -{todayWaste}
          </span>
        </button>
      </div>
    </div>
  );
};
