import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChefHat,
  Trash2,
  Search,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { MovementType, StockMovement, StoreSettings } from '../types/stock';
import { roundQty } from '../utils/visuals';
import { COPY } from '../utils/i18n';

interface LedgerProps {
  movements: StockMovement[];
  settings: StoreSettings;
  isAdmin: boolean;
  onUndoMovement: (movementId: string) => void;
}

export const Ledger: React.FC<LedgerProps> = ({
  movements,
  settings,
  isAdmin,
  onUndoMovement,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | MovementType>('ALL');
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const lang = settings.language ?? 'en';
  const t = COPY[lang];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      const matchesType = typeFilter === 'ALL' || m.type === typeFilter;
      const matchesSearch =
        !q ||
        m.productName.toLowerCase().includes(q) ||
        (m.party ?? '').toLowerCase().includes(q) ||
        m.staffName.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [movements, search, typeFilter]);

  const getBadge = (m: StockMovement) => {
    switch (m.type) {
      case 'PRODUCTION':
        return {
          label: 'Made Today',
          icon: ChefHat,
          iconBg: 'bg-sky-50 text-[#1177BD]',
          pillBg: 'bg-sky-50 text-[#1177BD]',
        };
      case 'IN':
        return {
          label: 'Stock IN',
          icon: ArrowDownCircle,
          iconBg: 'bg-emerald-50 text-[#279970]',
          pillBg: 'bg-emerald-50 text-[#1F835F]',
        };
      case 'WASTE':
        return {
          label: 'Waste',
          icon: Trash2,
          iconBg: 'bg-orange-50 text-orange-600',
          pillBg: 'bg-orange-50 text-orange-700',
        };
      case 'ADJUST':
        return {
          label: 'Adjusted',
          icon: SlidersHorizontal,
          iconBg: 'bg-indigo-50 text-[#5A5CE6]',
          pillBg: 'bg-indigo-50 text-[#4A47D5]',
        };
      default:
        return {
          label: 'Stock OUT',
          icon: ArrowUpCircle,
          iconBg: 'bg-rose-50 text-[#DE5260]',
          pillBg: 'bg-rose-50 text-[#C43B49]',
        };
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-3 justify-between">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-12 pl-11 pr-4 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:border-[#5A5CE6] shadow-sm"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white border border-slate-200 rounded-xl p-1 shrink-0 shadow-sm">
          {[
            { id: 'ALL', label: t.all },
            { id: 'IN', label: '📥 In' },
            { id: 'OUT', label: '📤 Out' },
            { id: 'PRODUCTION', label: '🍳 Made' },
            { id: 'WASTE', label: '🗑️ Waste' },
            { id: 'ADJUST', label: '⚖️ Adjusted' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id as 'ALL' | MovementType)}
              className={`px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all duration-200 active:scale-95 cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-slate-900 text-white animate-pill-pop'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#1F835F] text-xs font-bold">
          {toast}
        </div>
      )}

      <div
        key={typeFilter}
        className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden"
      >
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500 animate-card-in">
            No entries found.
          </div>
        ) : (
          filtered.map((m, idx) => {
            const badge = getBadge(m);
            const Icon = badge.icon;
            const qtyFormatted = m.quantity > 0 ? `+${roundQty(m.quantity)}` : roundQty(m.quantity);

            return (
              <div
                key={m.id}
                style={{ animationDelay: `${Math.min(idx * 22, 180)}ms` }}
                className="animate-card-in px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-slate-50/70 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badge.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-slate-900 truncate">{m.productName}</p>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {badge.label}
                      </span>
                      {m.type === 'OUT' && m.lineTotal && (isAdmin || settings.showPricesToStaff) && (
                        <span className="text-[11px] font-extrabold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                          Bill: {settings.currency}
                          {m.lineTotal.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {m.party ? `${m.party} • ` : ''}
                      {m.staffName} •{' '}
                      {new Date(m.createdAt).toLocaleString([], {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${badge.pillBg}`}>
                      {qtyFormatted} {m.unit}
                    </span>
                    <p className="text-[11px] font-medium text-slate-500 mt-1">
                      {roundQty(m.previousStock)} → <strong>{roundQty(m.newStock)}</strong> {m.unit}
                    </p>
                  </div>

                  {/* Admin Only: Reverse / Undo Wrong Entry */}
                  {isAdmin && (
                    <div>
                      {confirmUndoId === m.id ? (
                        <button
                          onClick={() => {
                            onUndoMovement(m.id);
                            setConfirmUndoId(null);
                            setToast(`Reversed "${m.productName}" (${qtyFormatted} ${m.unit}) & restored stock!`);
                            setTimeout(() => setToast(null), 3500);
                          }}
                          className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {t.confirmUndo}
                        </button>
                      ) : (
                        <button
                          onClick={() => setConfirmUndoId(m.id)}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          title="Reverse wrong entry & restore stock"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.undo}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
