import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AdvanceOrder, OrderStatus, StoreSettings } from '../types/stock';
import { COPY } from '../utils/i18n';

interface OrdersProps {
  orders: AdvanceOrder[];
  settings: StoreSettings;
  isAdmin: boolean;
  onSaveOrder: (order: AdvanceOrder, isNew: boolean) => void;
  onDeleteOrder: (id: string) => void;
  onUpdateStatus: (id: string, status: OrderStatus) => void;
}

type OrderFilter = 'all' | 'today' | OrderStatus;

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '--';
  const [hStr, mStr] = hhmm.split(':');
  const hNum = Number(hStr);
  if (Number.isNaN(hNum)) return hhmm;
  const suffix = hNum >= 12 ? 'PM' : 'AM';
  const h12 = hNum % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
}

export const Orders: React.FC<OrdersProps> = ({
  orders,
  settings,
  isAdmin,
  onSaveOrder,
  onDeleteOrder,
  onUpdateStatus,
}) => {
  const lang = settings.language ?? 'en';
  const t = COPY[lang];
  const currency = settings.currency || '₹';
  const todayISO = getTodayISO();

  const [filter, setFilter] = useState<OrderFilter>('all');
  const [search, setSearch] = useState('');
  const [editingOrder, setEditingOrder] = useState<AdvanceOrder | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal Form State
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [quantityLabel, setQuantityLabel] = useState('');
  const [pickupDate, setPickupDate] = useState(todayISO);
  const [pickupTime, setPickupTime] = useState('17:00');
  const [totalAmount, setTotalAmount] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [status, setStatus] = useState<OrderStatus>('pending');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const openNewModal = () => {
    setIsNewModal(true);
    setEditingOrder(null);
    setCustomerName('');
    setPhone('');
    setItemTitle('');
    setQuantityLabel('1 Kg');
    setPickupDate(todayISO);
    setPickupTime('17:00');
    setTotalAmount('900');
    setAdvancePaid('300');
    setStatus('pending');
    setNote('');
    setFormError('');
  };

  const openEditModal = (order: AdvanceOrder) => {
    setIsNewModal(false);
    setEditingOrder(order);
    setCustomerName(order.customerName);
    setPhone(order.phone);
    setItemTitle(order.itemTitle);
    setQuantityLabel(order.quantityLabel);
    setPickupDate(order.pickupDate);
    setPickupTime(order.pickupTime);
    setTotalAmount(String(order.totalAmount));
    setAdvancePaid(String(order.advancePaid));
    setStatus(order.status);
    setNote(order.note || '');
    setFormError('');
  };

  const closeModal = () => {
    setIsNewModal(false);
    setEditingOrder(null);
    setFormError('');
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCustomer = customerName.trim();
    const cleanItem = itemTitle.trim();
    if (!cleanCustomer || !cleanItem) {
      setFormError(
        lang === 'ta'
          ? 'வாடிக்கையாளர் பெயர் & பொருள் விவரம் கட்டாயம்.'
          : 'Customer name and item description are required.'
      );
      return;
    }

    const parsedTotal = Math.max(0, Number(totalAmount) || 0);
    const parsedAdvance = Math.max(0, Math.min(parsedTotal, Number(advancePaid) || 0));

    const payload: AdvanceOrder = {
      id: editingOrder ? editingOrder.id : `ord-${Date.now()}`,
      customerName: cleanCustomer,
      phone: phone.trim() || '-',
      itemTitle: cleanItem,
      quantityLabel: quantityLabel.trim() || '1 Unit',
      pickupDate: pickupDate || todayISO,
      pickupTime: pickupTime || '17:00',
      totalAmount: parsedTotal,
      advancePaid: parsedAdvance,
      status,
      note: note.trim() || undefined,
      createdAt: editingOrder ? editingOrder.createdAt : new Date().toISOString(),
    };

    onSaveOrder(payload, !editingOrder);
    closeModal();
  };

  const counts = useMemo(() => {
    return {
      all: orders.length,
      today: orders.filter((o) => o.pickupDate === todayISO && o.status !== 'delivered').length,
      pending: orders.filter((o) => o.status === 'pending').length,
      ready: orders.filter((o) => o.status === 'ready').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
    };
  }, [orders, todayISO]);

  const activeOrdersBalance = useMemo(() => {
    return orders
      .filter((o) => o.status !== 'delivered')
      .reduce((sum, o) => sum + Math.max(0, o.totalAmount - o.advancePaid), 0);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (filter === 'today') return o.pickupDate === todayISO;
        if (filter !== 'all') return o.status === filter;
        return true;
      })
      .filter((o) => {
        if (!q) return true;
        return (
          o.customerName.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q) ||
          o.itemTitle.toLowerCase().includes(q) ||
          (o.note && o.note.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.status === 'delivered' && b.status !== 'delivered') return 1;
        if (a.status !== 'delivered' && b.status === 'delivered') return -1;
        return `${a.pickupDate} ${a.pickupTime}`.localeCompare(`${b.pickupDate} ${b.pickupTime}`);
      });
  }, [orders, filter, search, todayISO]);

  const handleWhatsAppOrder = (order: AdvanceOrder) => {
    const balance = Math.max(0, order.totalAmount - order.advancePaid);
    const statusText =
      order.status === 'ready'
        ? 'Your order is READY for pickup!'
        : order.status === 'delivered'
        ? 'Thank you for collecting your order!'
        : 'Order Confirmed';
    const text = [
      `*${settings.storeName}*${settings.storeTagline ? ` — ${settings.storeTagline}` : ''}`,
      statusText,
      settings.shopPhone ? `Phone: ${settings.shopPhone}` : '',
      settings.shopTimings ? `Open: ${settings.shopTimings}` : '',
      settings.shopAddress ? `Address: ${settings.shopAddress}` : '',
      `Customer: ${order.customerName}`,
      `Item: ${order.itemTitle} (${order.quantityLabel})`,
      `Pickup: ${order.pickupDate} at ${formatTime12h(order.pickupTime)}`,
      `Total: ${currency}${order.totalAmount} | Advance: ${currency}${order.advancePaid} | Balance: ${currency}${balance}`,
      settings.upiId && balance > 0 ? `UPI Pay: ${settings.upiId}` : '',
      order.note ? `Note: ${order.note}` : '',
      settings.billFooter || '',
    ]
      .filter(Boolean)
      .join('\n');

    const cleanDigits = order.phone.replace(/\D/g, '');
    const waPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const getStatusBadge = (st: OrderStatus) => {
    switch (st) {
      case 'ready':
        return {
          label: lang === 'ta' ? 'தயார் (Ready)' : 'Ready',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          accent: 'border-emerald-300 shadow-[0_4px_0_#A7F3D0]',
        };
      case 'delivered':
        return {
          label: lang === 'ta' ? 'வழங்கப்பட்டது' : 'Delivered',
          cls: 'bg-slate-100 text-slate-600 border-slate-200',
          accent: 'border-slate-200 opacity-85',
        };
      default:
        return {
          label: lang === 'ta' ? 'தயாராகிறது' : 'Pending',
          cls: 'bg-amber-50 text-amber-700 border-amber-200',
          accent: 'border-amber-200 shadow-[0_4px_0_#FDE68A]',
        };
    }
  };

  const modalTotalNum = Math.max(0, Number(totalAmount) || 0);
  const modalAdvanceNum = Math.max(0, Math.min(modalTotalNum, Number(advancePaid) || 0));
  const modalBalanceNum = Math.max(0, modalTotalNum - modalAdvanceNum);

  return (
    <div className="space-y-4">
      {/* Top Action & Filter Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ta'
                  ? 'வாடிக்கையாளர், போன், கேக் / ஸ்வீட் தேடவும்...'
                  : 'Search customer, phone, cake or sweet box order...'
              }
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-medium text-slate-900"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="px-3.5 py-2 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-800">
              {lang === 'ta' ? 'மீதி தொகை:' : 'Balance Due:'}{' '}
              <span className="text-sm font-extrabold">
                {currency}
                {activeOrdersBalance.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              onClick={openNewModal}
              className="h-12 px-5 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] hover:brightness-105 active:translate-y-[1px] text-white font-extrabold text-sm shadow-[0_3px_0_#3730A3] flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>{t.newOrder}</span>
            </button>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: lang === 'ta' ? 'எல்லாம்' : 'All Orders', count: counts.all },
              { id: 'today', label: lang === 'ta' ? 'இன்று டெலிவரி' : 'Due Today', count: counts.today },
              { id: 'pending', label: lang === 'ta' ? 'தயாராகிறது' : 'Pending', count: counts.pending },
              { id: 'ready', label: lang === 'ta' ? 'தயார்' : 'Ready', count: counts.ready },
              { id: 'delivered', label: lang === 'ta' ? 'வழங்கப்பட்டது' : 'Delivered', count: counts.delivered },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setFilter(pill.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all duration-200 active:scale-95 cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm animate-pill-pop'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <CalendarClock className="w-7 h-7" />
          </div>
          <p className="text-base font-extrabold text-slate-800">
            {lang === 'ta' ? 'ஆர்டர்கள் எதுவும் இல்லை' : 'No advance orders match this view'}
          </p>
          <p className="text-sm text-slate-500">
            {lang === 'ta'
              ? 'புதிய கேக் அல்லது ஸ்வீட் பாக்ஸ் ஆர்டர் சேர்க்க மேலே உள்ள பட்டனை அழுத்தவும்.'
              : 'Tap "+ New Advance Order" to book a birthday cake or bulk sweet box.'}
          </p>
        </div>
      ) : (
        <div key={filter} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredOrders.map((order, idx) => {
            const st = getStatusBadge(order.status);
            const balance = Math.max(0, order.totalAmount - order.advancePaid);
            const isDueToday = order.pickupDate === todayISO && order.status !== 'delivered';

            return (
              <div
                key={order.id}
                style={{ animationDelay: `${Math.min(idx * 30, 180)}ms` }}
                className={`animate-card-in bg-white rounded-2xl border-2 p-4 flex flex-col justify-between gap-3.5 transition ${st.accent}`}
              >
                <div className="space-y-3">
                  {/* Top Header: Status & Date */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${st.cls}`}>
                        {st.label}
                      </span>
                      {isDueToday && (
                        <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold animate-pulse">
                          {lang === 'ta' ? 'இன்று டெலிவரி!' : 'DUE TODAY'}
                        </span>
                      )}
                    </div>

                    <div className="text-right text-xs font-bold text-slate-600 flex items-center gap-1">
                      <Clock3 className="w-3.5 h-3.5 text-[#5A5CE6]" />
                      <span>
                        {order.pickupDate} • {formatTime12h(order.pickupTime)}
                      </span>
                    </div>
                  </div>

                  {/* Customer & Item Info */}
                  <div>
                    <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                      {order.itemTitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="px-2.5 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 text-xs font-extrabold">
                        Qty: {order.quantityLabel}
                      </span>
                      <span className="text-sm font-bold text-slate-700">{order.customerName}</span>
                      {order.phone && order.phone !== '-' && (
                        <a
                          href={`tel:${order.phone}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#5A5CE6] hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          {order.phone}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Note if present */}
                  {order.note && (
                    <div className="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs font-semibold text-amber-900">
                      📝 {order.note}
                    </div>
                  )}

                  {/* Financial Box */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        {lang === 'ta' ? 'மொத்தம்' : 'Total'}
                      </p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {currency}
                        {order.totalAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="border-x border-slate-200">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        {lang === 'ta' ? 'முன்பணம்' : 'Advance'}
                      </p>
                      <p className="text-sm font-extrabold text-emerald-700">
                        {currency}
                        {order.advancePaid.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        {lang === 'ta' ? 'மீதி' : 'Balance'}
                      </p>
                      <p
                        className={`text-sm font-extrabold ${
                          balance > 0 && order.status !== 'delivered'
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {balance === 0 ? 'PAID' : `${currency}${balance.toLocaleString('en-IN')}`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Big Touch Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                  {order.status === 'pending' && (
                    <button
                      onClick={() => onUpdateStatus(order.id, 'ready')}
                      className="flex-1 h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{lang === 'ta' ? 'தயார்' : 'Mark Ready'}</span>
                    </button>
                  )}

                  {order.status === 'ready' && (
                    <button
                      onClick={() => onUpdateStatus(order.id, 'delivered')}
                      className="flex-1 h-10 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{lang === 'ta' ? 'டெலிவரி ஆச்சு' : 'Mark Delivered'}</span>
                    </button>
                  )}

                  {order.status === 'delivered' && (
                    <button
                      onClick={() => onUpdateStatus(order.id, 'pending')}
                      className="flex-1 h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'ta' ? 'மீண்டும் திற' : 'Reopen Order'}
                    </button>
                  )}

                  <button
                    onClick={() => handleWhatsAppOrder(order)}
                    title="Send WhatsApp Update"
                    className="h-10 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="hidden sm:inline">WhatsApp</span>
                  </button>

                  <button
                    onClick={() => openEditModal(order)}
                    className="h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t.edit}</span>
                  </button>

                  {isAdmin && (
                    <button
                      onClick={() => {
                        if (confirmDeleteId === order.id) {
                          onDeleteOrder(order.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(order.id);
                        }
                      }}
                      className={`h-10 px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
                        confirmDeleteId === order.id
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{confirmDeleteId === order.id ? 'Confirm?' : t.delete}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Wide 2-Column Add / Edit Order Modal */}
      {(isNewModal || editingOrder) && (
        <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-3xl lg:max-w-4xl shadow-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[94dvh] overflow-y-auto sm:my-auto pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {/* Left Info & Quick Presets Column */}
            <div className="md:col-span-5 bg-gradient-to-br from-[#F8F7FF] to-[#EEF0FF] border-b md:border-b-0 md:border-r border-slate-200 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#5A5CE6] text-white flex items-center justify-center shadow-md">
                    <CalendarClock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {editingOrder
                        ? lang === 'ta'
                          ? 'ஆர்டர் மாற்று'
                          : 'Edit Advance Order'
                        : lang === 'ta'
                        ? 'புதிய ஆர்டர் பதிவு'
                        : 'New Advance Order'}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {lang === 'ta'
                        ? 'கேக் & ஸ்வீட் பாக்ஸ் முன்பதிவு'
                        : 'Birthday Cakes & Bulk Sweet Boxes'}
                    </p>
                  </div>
                </div>

                {/* Live Advance / Balance Preview Card */}
                <div className="bg-white rounded-2xl border border-indigo-100 p-4 shadow-sm space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {lang === 'ta' ? 'பணம் கணக்கு' : 'Payment Summary'}
                  </p>
                  <div className="flex justify-between text-sm font-bold text-slate-700">
                    <span>{lang === 'ta' ? 'மொத்த தொகை' : 'Order Total'}</span>
                    <span>
                      {currency}
                      {modalTotalNum.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-emerald-700">
                    <span>{lang === 'ta' ? 'முன்பணம்' : 'Advance Paid'}</span>
                    <span>
                      - {currency}
                      {modalAdvanceNum.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-xs font-extrabold uppercase text-slate-500">
                      {lang === 'ta' ? 'மீதி தொகை' : 'Balance Due'}
                    </span>
                    <span className="text-lg sm:text-xl font-extrabold text-[#5A5CE6]">
                      {currency}
                      {modalBalanceNum.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Quick Presets */}
                {!editingOrder && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#5A5CE6]" />
                      {lang === 'ta' ? 'வேக தேர்வு' : 'Quick Order Templates'}
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        {
                          label: '🎂 Black Forest Birthday Cake (2 Kg)',
                          qty: '2 Kg',
                          total: '1600',
                          adv: '500',
                        },
                        {
                          label: '🎁 Assorted Sweet Gift Boxes (500g)',
                          qty: '25 Boxes',
                          total: '6250',
                          adv: '2000',
                        },
                        {
                          label: '🥨 Hot Veg Puffs & Kara Mixture Pack',
                          qty: '60 Packs',
                          total: '2400',
                          adv: '1000',
                        },
                      ].map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setItemTitle(tpl.label.replace(/^[^ ]+ /, ''));
                            setQuantityLabel(tpl.qty);
                            setTotalAmount(tpl.total);
                            setAdvancePaid(tpl.adv);
                          }}
                          className="text-left px-3 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Order Status Picker */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {lang === 'ta' ? 'ஆர்டர் நிலை' : 'Order Status'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['pending', 'ready', 'delivered'] as OrderStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`h-10 rounded-xl text-xs font-extrabold capitalize border transition cursor-pointer ${
                        status === st
                          ? 'bg-[#5A5CE6] text-white border-[#5A5CE6] shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Form Fields Column */}
            <form onSubmit={handleSaveForm} className="md:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  {lang === 'ta' ? 'வாடிக்கையாளர் & டெலிவரி விவரம்' : 'Customer & Pickup Details'}
                </span>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'வாடிக்கையாளர் பெயர் *' : 'Customer Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'போன் எண்' : 'Mobile Number'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98765 43210"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'கேக் / ஸ்வீட் விவரம் *' : 'Cake / Sweet Item *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="e.g. Pineapple Fresh Cream Cake"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'அளவு (Qty/Kg)' : 'Quantity / Weight'}
                  </label>
                  <input
                    type="text"
                    value={quantityLabel}
                    onChange={(e) => setQuantityLabel(e.target.value)}
                    placeholder="2 Kg / 30 Boxes"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'டெலிவரி தேதி' : 'Pickup Date'}
                  </label>
                  <input
                    type="date"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>

                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? 'நேரம்' : 'Pickup Time'}
                  </label>
                  <input
                    type="time"
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? `மொத்த தொகை (${currency})` : `Total Amount (${currency})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-extrabold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'ta' ? `முன்பணம் (${currency})` : `Advance Paid (${currency})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={advancePaid}
                    onChange={(e) => setAdvancePaid(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-extrabold text-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {lang === 'ta' ? 'சிறப்பு குறிப்பு (Cake Name / Box Ribbon)' : 'Cake Message / Packing Note'}
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder='e.g. Write "Happy Birthday Ananya" in chocolate'
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#5A5CE6] outline-none text-sm font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-12 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-12 px-6 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] hover:brightness-105 text-white font-extrabold text-sm shadow-[0_3px_0_#3730A3] cursor-pointer"
                >
                  {editingOrder
                    ? lang === 'ta'
                      ? 'மாற்றத்தை சேமி ✓'
                      : 'Save Changes ✓'
                    : lang === 'ta'
                    ? 'ஆர்டர் சேமி ✓'
                    : 'Save Order ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
