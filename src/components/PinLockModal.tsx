import React, { useState } from 'react';
import { ShieldCheck, X, Delete, Lock, LockKeyhole, User } from 'lucide-react';
import { StaffMember } from '../types/stock';

interface PinLockModalProps {
  staff: StaffMember[];
  activeStaff: StaffMember;
  onSelectStaff: (staffId: string) => void;
  onLockApp: () => void;
  onClose: () => void;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({
  staff,
  activeStaff,
  onSelectStaff,
  onLockApp,
  onClose,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDigit = (d: string) => {
    setError(null);
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      const matched = staff.find((s) => s.pin === next);
      if (matched) {
        onSelectStaff(matched.id);
        onClose();
      } else {
        setError('Wrong PIN. Enter Admin or Staff 4-digit PIN.');
        setTimeout(() => setPin(''), 450);
      }
    }
  };

  const isAdmin = activeStaff.role === 'owner';

  return (
    <div className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full p-4 sm:p-7 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-4 sm:gap-5 md:min-h-[480px] max-h-[94dvh] overflow-y-auto animate-pop-success">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-slate-900 leading-tight">
                Switch Role with PIN
              </h3>
              <p className="text-xs text-slate-500">
                Enter Admin or Staff 4-digit PIN to switch access level
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Column Split */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          {/* LEFT ON TABLET / BELOW ON MOBILE: Status, PIN Dots, Role Summary & Lock Button */}
          <div className="order-2 md:order-1 md:col-span-5 flex flex-col justify-between gap-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-4 sm:p-5">
            <div className="text-center space-y-3 pt-1">
              <div className="w-14 h-14 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center mx-auto text-[#5A5CE6]">
                <LockKeyhole className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Logged in as</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">{activeStaff.name}</p>
                <span
                  className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    isAdmin
                      ? 'bg-indigo-100 text-[#4A47D5]'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {isAdmin ? 'Admin (Full Access)' : 'Staff (Counter & Kitchen Only)'}
                </span>
              </div>

              {/* 4-Dot PIN Indicator */}
              <div className="flex justify-center gap-3.5 py-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-all ${
                      idx < pin.length
                        ? 'bg-[#5A5CE6] border-[#5A5CE6] scale-110'
                        : 'border-slate-300 bg-white'
                    }`}
                  />
                ))}
              </div>
              {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-200/80">
              <div className="space-y-1.5 text-xs text-slate-600">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Access Split
                </p>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5A5CE6] shrink-0" />
                  <span>
                    <strong>Admin:</strong> Reports, Add/Edit Items, Settings
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>
                    <strong>Staff:</strong> Stock IN/OUT, Made, Waste, History
                  </span>
                </div>
              </div>

              <button
                onClick={() => {
                  onClose();
                  onLockApp();
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Lock App to PIN Screen
              </button>
            </div>
          </div>

          {/* RIGHT ON TABLET / FIRST ON MOBILE: Big Touch Keypad */}
          <div className="order-1 md:order-2 md:col-span-7 flex flex-col justify-center">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDigit(digit)}
                  className="h-14 sm:h-16 md:h-20 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-0.5 border border-slate-200/80 shadow-[0_3px_0_#CBD5E1] active:shadow-none font-extrabold text-xl text-slate-900 transition cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={() => {
                  setPin('');
                  setError(null);
                }}
                className="h-14 sm:h-16 md:h-20 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs sm:text-sm font-extrabold text-rose-700 transition cursor-pointer"
              >
                Clear
              </button>
              <button
                onClick={() => handleDigit('0')}
                className="h-14 sm:h-16 md:h-20 rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-0.5 border border-slate-200/80 shadow-[0_3px_0_#CBD5E1] active:shadow-none font-extrabold text-xl text-slate-900 transition cursor-pointer"
              >
                0
              </button>
              <button
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-14 sm:h-16 md:h-20 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200/80 flex items-center justify-center text-slate-700 transition cursor-pointer"
                aria-label="Backspace"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
