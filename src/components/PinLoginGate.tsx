import React, { useEffect, useState } from 'react';
import { ChefHat, Delete, Languages, LockKeyhole, ShieldCheck, User } from 'lucide-react';
import { AppLanguage, StaffMember, StoreSettings } from '../types/stock';

interface PinLoginGateProps {
  staff: StaffMember[];
  settings: StoreSettings;
  onUnlock: (staffMember: StaffMember) => void;
  onToggleLanguage: () => void;
}

const BAKERY_THUMBS = [
  { src: '/products/mysore-pak.jpg', label: 'Sweets' },
  { src: '/products/laddu.jpg', label: 'Laddu' },
  { src: '/products/veg-puff.jpg', label: 'Puffs' },
  { src: '/products/pineapple-cake.jpg', label: 'Cakes' },
];

export const PinLoginGate: React.FC<PinLoginGateProps> = ({
  staff,
  settings,
  onUnlock,
  onToggleLanguage,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const lang: AppLanguage = settings.language ?? 'en';

  const attemptUnlock = (candidatePin: string) => {
    const matched = staff.find((s) => s.pin === candidatePin);
    if (matched) {
      setError(null);
      onUnlock(matched);
    } else {
      setError('Wrong PIN. Try again.');
      setTimeout(() => setPin(''), 420);
    }
  };

  const handleDigit = (d: string) => {
    setError(null);
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      attemptUnlock(next);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        setError(null);
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        setError(null);
        setPin('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, staff]);

  const adminMember = staff.find((s) => s.role === 'owner');
  const staffMember = staff.find((s) => s.role === 'staff');

  return (
    <div className="min-h-[100dvh] bg-app-dots flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-3xl border border-slate-200/90 max-w-4xl w-full p-3.5 sm:p-6 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-stretch animate-pop-success">
        {/* MOBILE-ONLY TOP STORE STRIP + LANGUAGE TOGGLE */}
        <div className="md:hidden flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-sm shrink-0 overflow-hidden">
              {settings.storeLogo ? (
                <img
                  src={settings.storeLogo}
                  alt={settings.storeName}
                  className="w-full h-full object-cover bg-white p-0.5"
                />
              ) : (
                <ChefHat className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm text-slate-900 truncate leading-tight">
                {settings.storeName}
              </h1>
              <p className="text-[11px] font-semibold text-amber-800/80 truncate">
                {settings.storeTagline || (lang === 'ta' ? 'பேக்கரி & ஸ்டாக்' : 'Bakery & Sweets Stock')}
              </p>
            </div>
          </div>
          <button
            onClick={onToggleLanguage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold shrink-0 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === 'en' ? 'தமிழ்' : 'EN'}</span>
          </button>
        </div>

        {/* LEFT SIDE ON TABLET / BELOW ON MOBILE: Warm Cream Bakery Showcase & Role Access Card */}
        <div className="order-2 md:order-1 md:col-span-6 relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FFFDF7] via-[#FEF7E6] to-[#F8FAFC] p-4 sm:p-6 flex flex-col justify-between gap-3.5">
          {/* Subtle Warm Corner Glow */}
          <div className="pointer-events-none absolute -right-12 -top-12 w-36 h-36 rounded-full bg-amber-200/30 blur-2xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-orange-200/25 blur-2xl" />

          {/* Store Header (shown on md+, compact mobile header already shown above) */}
          <div className="relative hidden md:flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-md shadow-amber-500/20 shrink-0 overflow-hidden">
              {settings.storeLogo ? (
                <img
                  src={settings.storeLogo}
                  alt={settings.storeName}
                  className="w-full h-full object-cover bg-white p-0.5"
                />
              ) : (
                <ChefHat className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg lg:text-xl leading-tight text-slate-900">
                {settings.storeName}
              </h1>
              <p className="text-xs font-semibold text-amber-800/80 mt-0.5 truncate">
                {settings.storeTagline || 'Own-Made Sweets, Snacks & Bakery Stock'}
                {settings.shopTimings ? ` • ${settings.shopTimings}` : ''}
              </p>
            </div>
          </div>

          {/* Framed Bakery Showcase Card (Clean White Frame, Zero Dead Space) */}
          <div className="relative bg-white rounded-2xl border border-amber-200/70 p-2.5 shadow-sm space-y-2">
            <div className="grid grid-cols-4 gap-2">
              {BAKERY_THUMBS.map((img) => (
                <div key={img.src} className="space-y-1 text-center">
                  <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 border border-slate-100">
                    <img
                      src={img.src}
                      alt={img.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[10px] font-bold text-slate-600">{img.label}</p>
                </div>
              ))}
            </div>

            <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] px-0.5">
              <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#279970]" />
                Counter &amp; Kitchen Ready
              </span>
              <span className="font-bold text-amber-700">Offline + Online</span>
            </div>
          </div>

          {/* Clean Role Access Cards */}
          <div className="relative space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Role-Based Access
            </p>

            <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-sm flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5A5CE6] border border-indigo-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    Admin • {adminMember?.name.split(' ')[0] ?? 'Archana'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    All Stock + Add/Edit + Reports + Settings
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 font-mono text-[11px] font-extrabold text-[#4A47D5] shrink-0">
                {adminMember?.pin ?? '1234'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-sm flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#279970] border border-emerald-100 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    Staff • {staffMember?.name.split(' ')[0] ?? 'Karthik'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Stock IN / OUT, Made Today, Waste &amp; History
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-100 font-mono text-[11px] font-extrabold text-[#1F835F] shrink-0">
                {staffMember?.pin ?? '0000'}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE ON TABLET / FIRST ON MOBILE: PIN Slots Directly Above Centered Keypad */}
        <div className="order-1 md:order-2 md:col-span-6 flex flex-col justify-center items-center py-1 sm:py-2 px-1 sm:px-4 relative">
          <button
            onClick={onToggleLanguage}
            className="hidden md:flex md:absolute md:top-0 md:right-2 items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === 'en' ? 'தமிழ்' : 'English'}</span>
          </button>

          <div className="w-full max-w-[330px] space-y-4 sm:space-y-5">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-[#4A47D5] text-xs font-bold">
                <LockKeyhole className="w-3.5 h-3.5" />
                <span>{lang === 'ta' ? 'பணியாளர் & நிர்வாகி உள்நுழைவு' : 'Staff & Admin Login'}</span>
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {lang === 'ta' ? '4 இலக்க PIN உள்ளிடவும்' : 'Enter 4-Digit PIN'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'ta' ? 'கீழே உள்ள எண்களை தட்டவும்' : 'Tap numbers below or use keyboard'}
                </p>
              </div>

              <div className="flex justify-center gap-3 pt-1">
                {[0, 1, 2, 3].map((idx) => {
                  const filled = idx < pin.length;
                  return (
                    <div
                      key={idx}
                      className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition-all ${
                        error
                          ? 'border-rose-400 bg-rose-50'
                          : filled
                          ? 'border-[#5A5CE6] bg-indigo-50/70 shadow-sm scale-105'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full transition-all ${
                          filled
                            ? error
                              ? 'bg-rose-500'
                              : 'bg-[#5A5CE6] scale-100'
                            : 'bg-slate-200 scale-75'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="min-h-[18px]">
                {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDigit(digit)}
                  className="h-12 sm:h-14 lg:h-16 rounded-2xl bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 active:translate-y-[2px] border-2 border-slate-200 shadow-[0_3px_0_#CBD5E1] active:shadow-none font-extrabold text-lg sm:text-xl text-slate-900 transition cursor-pointer"
                >
                  {digit}
                </button>
              ))}

              <button
                onClick={() => {
                  setPin('');
                  setError(null);
                }}
                className="h-12 sm:h-14 lg:h-16 rounded-2xl bg-rose-50 hover:bg-rose-100 active:translate-y-[2px] border-2 border-rose-200 shadow-[0_3px_0_#FECDD3] active:shadow-none text-xs sm:text-sm font-extrabold text-rose-700 transition cursor-pointer"
              >
                Clear
              </button>

              <button
                onClick={() => handleDigit('0')}
                className="h-12 sm:h-14 lg:h-16 rounded-2xl bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 active:translate-y-[2px] border-2 border-slate-200 shadow-[0_3px_0_#CBD5E1] active:shadow-none font-extrabold text-lg sm:text-xl text-slate-900 transition cursor-pointer"
              >
                0
              </button>

              <button
                onClick={() => {
                  setError(null);
                  setPin((p) => p.slice(0, -1));
                }}
                className="h-12 sm:h-14 lg:h-16 rounded-2xl bg-slate-50 hover:bg-slate-100 active:translate-y-[2px] border-2 border-slate-200 shadow-[0_3px_0_#CBD5E1] active:shadow-none flex items-center justify-center text-slate-700 transition cursor-pointer"
                aria-label="Backspace"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
