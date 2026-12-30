import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Package,
  RefreshCw,
  ShieldCheck,
  User,
  Lock,
  Settings,
} from 'lucide-react';
import { ActiveTab, AppLanguage, StaffMember, StoreSettings } from '../types/stock';
import { COPY } from '../utils/i18n';

interface LayoutProps {
  activeTab: ActiveTab;
  onGoHome: () => void;
  settings: StoreSettings;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
  activeStaff: StaffMember;
  isAdmin: boolean;
  onOpenPinModal: () => void;
  onLockApp: () => void;
  onOpenSettings: () => void;
  pageTitle: string;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onGoHome,
  settings,
  isOnline,
  pendingSyncCount,
  isSyncing,
  onSyncNow,
  activeStaff,
  isAdmin,
  onOpenPinModal,
  onLockApp,
  onOpenSettings,
  pageTitle,
  children,
}) => {
  const isHome = activeTab === 'dashboard';
  const lang: AppLanguage = settings.language ?? 'en';
  const t = COPY[lang];

  const prevTabRef = useRef<ActiveTab>(activeTab);
  const navDirRef = useRef<'forward' | 'back'>('forward');

  if (prevTabRef.current !== activeTab) {
    navDirRef.current = activeTab === 'dashboard' ? 'back' : 'forward';
    prevTabRef.current = activeTab;
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-app-dots text-slate-900">
      {/* Full-Width Glassy Header (Mobile & Tablet First) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-5 lg:px-8 py-2.5 sm:py-3 shadow-sm">
        <div className="w-full flex items-center justify-between gap-2.5 sm:gap-3">
          {/* Left: Tactile Back Button on sub-pages, or Store Icon on Home */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            {!isHome ? (
              <button
                onClick={onGoHome}
                className="group flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:translate-y-0.5 text-white font-bold text-xs sm:text-sm shadow-[0_3px_0_#0f172a] active:shadow-none transition shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                <span>{t.back}</span>
              </button>
            ) : (
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[#5A5CE6] to-[#4338CA] flex items-center justify-center text-white shadow-md shadow-indigo-500/25 shrink-0 hover:rotate-3 transition-transform overflow-hidden">
                {settings.storeLogo ? (
                  <img
                    src={settings.storeLogo}
                    alt={settings.storeName}
                    className="w-full h-full object-cover bg-white p-0.5"
                  />
                ) : (
                  <Package className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
              </div>
            )}

            <div key={isHome ? 'home' : activeTab} className="min-w-0 flex-1 animate-header-swap">
              <h1 className="font-extrabold text-sm sm:text-base lg:text-lg text-slate-900 truncate leading-tight">
                {isHome ? settings.storeName : pageTitle}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate flex items-center gap-1.5">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                    isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span className="truncate">
                  {isHome
                    ? `${activeStaff.name} • ${isAdmin ? t.fullAccess : t.staffMode}`
                    : `${isOnline ? t.online : t.offline} • ${settings.storeName}`}
                </span>
              </p>
            </div>
          </div>

          {/* Right: Clean Role Switch, Lock & Settings (Online/Lang/Install live inside Settings!) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {pendingSyncCount > 0 && (
              <button
                onClick={onSyncNow}
                disabled={!isOnline || isSyncing}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition active:scale-95 cursor-pointer ${
                  isOnline
                    ? 'bg-[#5A5CE6] text-white hover:bg-[#4C4ED6] shadow-sm'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync ({pendingSyncCount})</span>
                <span className="sm:hidden">{pendingSyncCount}</span>
              </button>
            )}

            {/* Active Role Badge -> Opens PIN Switcher */}
            <button
              onClick={onOpenPinModal}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold active:scale-95 transition cursor-pointer ${
                isAdmin
                  ? 'bg-indigo-50 border-indigo-200 text-[#4A47D5] hover:bg-indigo-100'
                  : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              }`}
              title="Switch Role via PIN"
            >
              {isAdmin ? (
                <ShieldCheck className="w-4 h-4 text-[#5A5CE6]" />
              ) : (
                <User className="w-4 h-4 text-slate-600" />
              )}
              <span className="hidden sm:inline">{isAdmin ? t.admin : t.staff}</span>
            </button>

            {/* Lock Screen Button */}
            <button
              onClick={onLockApp}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold active:scale-95 transition cursor-pointer"
              title="Lock App (Return to PIN screen)"
              aria-label={t.lock}
            >
              <Lock className="w-4 h-4" />
              <span className="hidden md:inline">{t.lock}</span>
            </button>

            {/* Settings Gear -> Language, Online/Offline, Install & Admin Store Settings */}
            <button
              onClick={onOpenSettings}
              className="group flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold active:scale-95 transition cursor-pointer"
              aria-label="Settings"
              title="App & Store Settings"
            >
              <Settings className="w-4 h-4 group-hover:rotate-45 transition-transform duration-300" />
              <span className="hidden lg:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 px-3 sm:px-4 py-2 text-center text-xs sm:text-sm font-bold">
          OFFLINE MODE — Entries are safely saved on this device and will sync automatically when online.
        </div>
      )}

      {/* Full-Width Main Container with Smooth Page Transitions */}
      <main className="flex-1 flex flex-col w-full px-3 sm:px-5 lg:px-8 py-3.5 sm:py-5 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-x-clip">
        <div
          key={activeTab}
          className={`flex-1 flex flex-col ${
            navDirRef.current === 'back' ? 'page-enter-back' : 'page-enter-forward'
          }`}
        >
          {children}
        </div>
      </main>
    </div>
  );
};
