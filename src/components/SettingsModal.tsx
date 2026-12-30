import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Settings,
  Smartphone,
  X,
  CheckCircle2,
  Store,
  KeyRound,
  Languages,
  Wifi,
  WifiOff,
  Download,
  Upload,
  ShieldAlert,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Type,
  Receipt,
  Database,
  Users,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Clock,
  ShieldCheck,
  User,
  ImagePlus,
  QrCode,
  Palette,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { AppFontSize, BrandAccent, StaffMember, StaffRole, StoreSettings } from '../types/stock';
import { playFeedbackTone } from '../utils/sound';

interface SettingsModalProps {
  settings: StoreSettings;
  staff: StaffMember[];
  activeStaffId: string;
  isAdmin: boolean;
  isOnline: boolean;
  onToggleOfflineMode: () => void;
  onToggleLanguage: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onSave: (updated: StoreSettings) => void;
  onSaveStaff: (updatedStaff: StaffMember[]) => void;
  onExportBackup: () => void;
  onRestoreBackup: (rawJson: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onResetDemo: () => void;
  onClose: () => void;
}

type SettingsTab = 'general' | 'backup' | 'security';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  staff,
  activeStaffId,
  isAdmin,
  isOnline,
  onToggleOfflineMode,
  onToggleLanguage,
  canInstallPwa,
  onInstallPwa,
  onSave,
  onSaveStaff,
  onExportBackup,
  onRestoreBackup,
  onClearHistory,
  onResetDemo,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const lang = settings.language ?? 'en';

  // Form fields (General & Bill)
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeTagline, setStoreTagline] = useState(settings.storeTagline ?? 'Freshly Baked Daily');
  const [storeLogo, setStoreLogo] = useState(settings.storeLogo ?? '');
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [currency, setCurrency] = useState(settings.currency);
  const [shopTimings, setShopTimings] = useState(settings.shopTimings ?? '7:00 AM – 10:00 PM');
  const [upiId, setUpiId] = useState(settings.upiId ?? '');
  const [shopPhone, setShopPhone] = useState(settings.shopPhone ?? '');
  const [ownerWhatsApp, setOwnerWhatsApp] = useState(settings.ownerWhatsApp ?? '');
  const [shopAddress, setShopAddress] = useState(settings.shopAddress ?? '');
  const [gstNumber, setGstNumber] = useState(settings.gstNumber ?? '');
  const [billFooter, setBillFooter] = useState(
    settings.billFooter ?? 'Thank you! Fresh sweets & snacks made daily.'
  );

  // Staff management
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('staff');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [staffError, setStaffError] = useState<string | null>(null);

  // Confirmations & feedback banners
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Animated sliding pill for tabs
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({
    left: 4,
    width: 0,
  });

  useLayoutEffect(() => {
    const updatePill = () => {
      const el = tabRefs.current[tab];
      if (el) {
        setPillStyle({ left: el.offsetLeft, width: el.offsetWidth });
      }
    };
    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [tab, lang, isAdmin]);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3200);
  };

  const commitInstantSetting = (patch: Partial<StoreSettings>) => {
    onSave({ ...settings, ...patch });
  };

  const handleSaveProfileAndBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const next: StoreSettings = {
      ...settings,
      storeName: storeName.trim() || "Archana's Bakery & Sweets",
      storeTagline: storeTagline.trim(),
      storeLogo,
      ownerName: ownerName.trim() || 'Archana',
      currency: currency.trim() || '₹',
      shopTimings: shopTimings.trim(),
      upiId: upiId.trim(),
      shopPhone: shopPhone.trim(),
      ownerWhatsApp: ownerWhatsApp.trim(),
      shopAddress: shopAddress.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
      billFooter: billFooter.trim(),
    };
    onSave(next);
    playFeedbackTone('save', settings.soundEnabled);
    showToast(lang === 'ta' ? 'அமைப்புகள் சேமிக்கப்பட்டது!' : 'Store & bill settings saved!');
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a PNG, JPG or WEBP logo image.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 240;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        setStoreLogo(dataUrl);
        commitInstantSetting({ storeLogo: dataUrl });
        playFeedbackTone('save', settings.soundEnabled);
        showToast('Shop logo uploaded!');
      };
      img.onerror = () => showToast('Could not read logo image.', 'err');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      showToast('Fullscreen is not supported in this browser.', 'err');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await onRestoreBackup(text);
      playFeedbackTone('save', settings.soundEnabled);
      showToast('Backup restored successfully!');
    } catch {
      playFeedbackTone('warn', settings.soundEnabled);
      showToast('Invalid backup JSON file. Nothing was changed.', 'err');
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    const cleanName = newStaffName.trim();
    const cleanPin = newStaffPin.replace(/\D/g, '');
    if (!cleanName) {
      setStaffError('Enter staff or admin name.');
      return;
    }
    if (cleanPin.length !== 4) {
      setStaffError('PIN must be exactly 4 digits.');
      return;
    }
    if (staff.some((s) => s.pin === cleanPin)) {
      setStaffError('This PIN is already used by another member.');
      return;
    }

    const created: StaffMember = {
      id: `staff-${Date.now()}`,
      name: `${cleanName} (${newStaffRole === 'owner' ? 'Admin' : 'Staff'})`,
      role: newStaffRole,
      pin: cleanPin,
    };
    onSaveStaff([...staff, created]);
    setNewStaffName('');
    setNewStaffPin('');
    setNewStaffRole('staff');
    playFeedbackTone('save', settings.soundEnabled);
    showToast(`Added "${created.name}"!`);
  };

  const handleUpdateMemberPin = (id: string, rawPin: string) => {
    const clean = rawPin.replace(/\D/g, '').slice(0, 4);
    if (clean.length === 4 && staff.some((s) => s.id !== id && s.pin === clean)) {
      setStaffError('Two members cannot share the exact same 4-digit PIN.');
      return;
    }
    setStaffError(null);
    onSaveStaff(staff.map((m) => (m.id === id ? { ...m, pin: clean } : m)));
  };

  const handleDeleteStaff = (member: StaffMember) => {
    if (member.id === activeStaffId) {
      setStaffError('Cannot remove the currently logged-in account.');
      return;
    }
    const adminCount = staff.filter((s) => s.role === 'owner').length;
    if (member.role === 'owner' && adminCount <= 1) {
      setStaffError('At least one Admin account is required.');
      return;
    }
    onSaveStaff(staff.filter((s) => s.id !== member.id));
    showToast(`Removed "${member.name}"`);
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'general',
      label: lang === 'ta' ? 'ஆப் & கடை' : 'App & Shop',
      icon: <Store className="w-3.5 h-3.5" />,
    },
    ...(isAdmin
      ? [
          {
            id: 'backup' as SettingsTab,
            label: lang === 'ta' ? 'பில் & பேக்கப்' : 'Bill & Backup',
            icon: <Database className="w-3.5 h-3.5" />,
          },
          {
            id: 'security' as SettingsTab,
            label: lang === 'ta' ? 'பணியாளர் & பாதுகாப்பு' : 'Staff & Security',
            icon: <Users className="w-3.5 h-3.5" />,
          },
        ]
      : []),
  ];

  return (
    <div
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl lg:max-w-4xl w-full p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-4 max-h-[94dvh] overflow-y-auto animate-pop-success"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight truncate">
                {lang === 'ta' ? 'ஆப் & கடை அமைப்புகள்' : 'App & Store Settings'}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                {lang === 'ta'
                  ? 'மொழி, எழுத்து அளவு, பேக்கப், பில் விவரம் & பாதுகாப்பு'
                  : 'Controls, display, bill details, backups & staff PINs'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Animated Sliding Tab Bar (Admin gets 3 tabs) */}
        {isAdmin && (
          <div className="flex items-center overflow-x-auto no-scrollbar">
            <div className="relative inline-flex bg-slate-100 border border-slate-200 rounded-2xl p-1 shrink-0">
              {pillStyle.width > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-xl bg-white shadow-sm border border-slate-200/80 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                    width: `${pillStyle.width}px`,
                  }}
                />
              )}
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    ref={(el) => {
                      tabRefs.current[item.id] = el;
                    }}
                    onClick={() => setTab(item.id)}
                    className={`relative z-10 flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                      active ? 'text-[#4A47D5]' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {statusMsg && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border animate-card-in ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* TAB 1: APP & SHOP */}
        {tab === 'general' && (
          <div key="tab-general" className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch animate-card-in">
            {/* LEFT: App Controls (Everyone) */}
            <div className="md:col-span-6 flex flex-col justify-between gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-4">
              <div className="space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {lang === 'ta' ? 'விரைவு அமைப்புகள்' : 'App Controls'}
                </p>

                {/* Language */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                      <Languages className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {lang === 'ta' ? 'மொழி' : 'App Language'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">English / தமிழ்</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleLanguage}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold shrink-0 cursor-pointer"
                  >
                    {lang === 'en' ? 'தமிழ்' : 'English'}
                  </button>
                </div>

                {/* Online / Offline */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        isOnline
                          ? 'bg-emerald-50 text-[#279970] border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {isOnline ? 'Online Connected' : 'Offline Mode'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {settings.simulateOffline ? 'Simulated offline active' : 'Auto sync enabled'}
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onToggleOfflineMode}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 cursor-pointer ${
                        isOnline
                          ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                          : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      {isOnline ? 'Go Offline' : 'Go Online'}
                    </button>
                  )}
                </div>

                {/* Text Size Selector */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5A5CE6] border border-indigo-200 flex items-center justify-center shrink-0">
                      <Type className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {lang === 'ta' ? 'எழுத்து அளவு' : 'Text Size'}
                      </p>
                      <p className="text-[11px] text-slate-500">Adjust screen readability</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'compact', label: 'Compact' },
                        { id: 'normal', label: 'Normal' },
                        { id: 'large', label: 'Big' },
                      ] as { id: AppFontSize; label: string }[]
                    ).map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => commitInstantSetting({ fontSize: sz.id })}
                        className={`py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                          settings.fontSize === sz.id
                            ? 'bg-[#5A5CE6] border-[#5A5CE6] text-white'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brand Accent Color Theme */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5A5CE6] border border-indigo-200 flex items-center justify-center shrink-0">
                      <Palette className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {lang === 'ta' ? 'ஆப் நிறம்' : 'Brand Theme'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate capitalize">
                        {settings.accentColor ?? 'indigo'} accent
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(
                      [
                        { id: 'indigo', swatch: '#5A5CE6', label: 'Indigo' },
                        { id: 'amber', swatch: '#D97706', label: 'Bakery Amber' },
                        { id: 'emerald', swatch: '#059669', label: 'Emerald' },
                        { id: 'rose', swatch: '#E11D48', label: 'Rose' },
                      ] as { id: BrandAccent; swatch: string; label: string }[]
                    ).map((opt) => {
                      const active = (settings.accentColor ?? 'indigo') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => commitInstantSetting({ accentColor: opt.id })}
                          title={opt.label}
                          aria-label={opt.label}
                          className={`w-7 h-7 rounded-full cursor-pointer transition-transform active:scale-90 ${
                            active ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: opt.swatch }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Default Expiry Warning Days */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900">
                        {lang === 'ta' ? 'காலாவதி எச்சரிக்கை' : 'Expiry Alert'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">Days before &quot;Sell Fast&quot;</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {([1, 2, 3, 5] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => commitInstantSetting({ expiryWarningDays: days })}
                        className={`w-8 h-8 rounded-lg text-[11px] font-extrabold border cursor-pointer transition ${
                          (settings.expiryWarningDays ?? 2) === days
                            ? 'bg-[#5A5CE6] border-[#5A5CE6] text-white'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sound + Fullscreen Row */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.soundEnabled;
                      commitInstantSetting({ soundEnabled: next });
                      if (next) playFeedbackTone('scan', true);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      settings.soundEnabled
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {settings.soundEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                    <span>Beep {settings.soundEnabled ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="p-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                    <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
                  </button>
                </div>

                {/* Install App */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#5A5CE6] shrink-0" />
                    <span className="text-xs font-extrabold text-slate-900">
                      {lang === 'ta' ? 'ஆப் இன்ஸ்டால் (PWA)' : 'Install on Tablet / Mobile'}
                    </span>
                  </div>
                  {canInstallPwa ? (
                    <button
                      type="button"
                      onClick={onInstallPwa}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_2px_0_#3730A3] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Install App Now</span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-500 leading-snug">
                      Chrome (⋮) → <strong>Install app</strong> • Safari Share →{' '}
                      <strong>Add to Home Screen</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-emerald-900 flex items-center gap-1.5 min-w-0 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#279970] shrink-0" />
                  <span className="truncate">
                    Offline DB • {new Date(settings.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </span>
                <span className="font-mono font-extrabold text-emerald-700 shrink-0">v1.1.0</span>
              </div>
            </div>

            {/* RIGHT: Store Profile (Admin) or Locked Card (Staff) */}
            {isAdmin ? (
              <form
                onSubmit={handleSaveProfileAndBill}
                className="md:col-span-6 flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <Store className="w-4 h-4 text-[#5A5CE6]" />
                    <span>Business Profile (Admin)</span>
                  </div>

                  {/* Shop Logo Upload */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                      {storeLogo ? (
                        <img
                          src={storeLogo}
                          alt="Shop logo"
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Store className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-extrabold text-slate-900">Shop Logo</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Shown on Login, Bills &amp; Barcode labels
                      </p>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={handleLogoUpload}
                        />
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-[#5A5CE6] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <ImagePlus className="w-3 h-3" />
                          <span>{storeLogo ? 'Change' : 'Upload Logo'}</span>
                        </button>
                        {storeLogo && (
                          <button
                            type="button"
                            onClick={() => {
                              setStoreLogo('');
                              commitInstantSetting({ storeLogo: '' });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600">Bakery / Store Name</label>
                    <input
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="text-xs font-bold text-slate-600">Admin Name</label>
                      <input
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">Currency</label>
                      <input
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-bold text-slate-600">Shop Tagline</label>
                      <input
                        value={storeTagline}
                        onChange={(e) => setStoreTagline(e.target.value)}
                        placeholder="Freshly Baked Daily"
                        className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-xs font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600">Shop Timings</label>
                      <input
                        value={shopTimings}
                        onChange={(e) => setShopTimings(e.target.value)}
                        placeholder="7:00 AM – 10:00 PM"
                        className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-xs font-medium focus:border-[#5A5CE6] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                      <QrCode className="w-3.5 h-3.5 text-[#5A5CE6]" />
                      UPI ID for Bill Payment QR
                    </label>
                    <input
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. archanabakery@okicici"
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 font-mono text-xs font-bold focus:border-[#5A5CE6] outline-none"
                    />
                  </div>

                  {/* Clickable Quick-Jump Cards */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setTab('backup')}
                      className="p-2.5 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/80 text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#4A47D5]">
                        <span>Bill &amp; Backup</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                      <p className="text-[10px] text-slate-600 mt-0.5 truncate">
                        Phone, GST, JSON Backup
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('security')}
                      className="p-2.5 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/80 text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#4A47D5]">
                        <span>Staff &amp; Security</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                      <p className="text-[10px] text-slate-600 mt-0.5 truncate">
                        PINs, Auto-Lock, Rules
                      </p>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white font-extrabold text-sm shadow-[0_3px_0_#3730A3] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer"
                >
                  Save Profile ✓
                </button>
              </form>
            ) : (
              <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <p className="font-extrabold text-sm text-slate-900">
                    {lang === 'ta' ? 'கடை & PIN அமைப்புகள் (நிர்வாகி)' : 'Admin-Only Store Settings'}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {lang === 'ta'
                      ? 'பில் விவரம், பேக்கப், மற்றும் பணியாளர் PIN மாற்ற நிர்வாகி PIN மூலம் உள்நுழையவும்.'
                      : 'Store profile, bill info, backup/restore, and staff PINs require an Admin PIN.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BILL & BACKUP (ADMIN ONLY) */}
        {tab === 'backup' && isAdmin && (
          <div key="tab-backup" className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch animate-card-in">
            {/* LEFT: Bill & WhatsApp Contact Details */}
            <form
              onSubmit={handleSaveProfileAndBill}
              className="md:col-span-7 flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <Receipt className="w-4 h-4 text-[#5A5CE6]" />
                  <span>Bill &amp; WhatsApp Contact Details</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">Shop Phone</label>
                    <input
                      type="tel"
                      value={shopPhone}
                      onChange={(e) => setShopPhone(e.target.value)}
                      placeholder="98765 43210"
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm focus:border-[#5A5CE6] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Owner WhatsApp No.</label>
                    <input
                      type="tel"
                      value={ownerWhatsApp}
                      onChange={(e) => setOwnerWhatsApp(e.target.value)}
                      placeholder="For daily report alerts"
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm focus:border-[#5A5CE6] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600">Shop Address</label>
                  <input
                    value={shopAddress}
                    onChange={(e) => setShopAddress(e.target.value)}
                    placeholder="e.g. 12 Gandhi Road, Chennai"
                    className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-sm focus:border-[#5A5CE6] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">GST No. (Optional)</label>
                    <input
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value)}
                      placeholder="33ABCDE1234F1Z5"
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 font-mono text-xs focus:border-[#5A5CE6] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Bill Footer Note</label>
                    <input
                      value={billFooter}
                      onChange={(e) => setBillFooter(e.target.value)}
                      placeholder="Thank you! Visit again"
                      className="mt-1 w-full h-10 px-3 rounded-xl border-2 border-slate-200 text-xs focus:border-[#5A5CE6] outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white font-extrabold text-sm shadow-[0_3px_0_#3730A3] hover:brightness-105 cursor-pointer"
              >
                Save Bill Details ✓
              </button>
            </form>

            {/* RIGHT: Backup, Restore & Safe Data Reset */}
            <div className="md:col-span-5 flex flex-col justify-between gap-3.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <Database className="w-4 h-4 text-[#5A5CE6]" />
                  <span>Backup &amp; Restore</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onExportBackup();
                    playFeedbackTone('save', settings.soundEnabled);
                    showToast('Backup JSON downloaded!');
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Backup (.json)</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleRestoreFile}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-indigo-50 border-2 border-slate-200 hover:border-indigo-300 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#5A5CE6]" />
                  <span>Restore from Backup File</span>
                </button>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Exports all items, stock history, bulk orders, staff PINs &amp; settings into one safe file for moving between devices.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Danger Zone (2-Step Confirm)
                </p>

                {confirmClearHistory ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      className="flex-1 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearHistory();
                        setConfirmClearHistory(false);
                        showToast('History & Orders cleared. Products kept!');
                      }}
                      className="flex-1 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Clear?
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetDemo(false);
                      setConfirmClearHistory(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer"
                  >
                    Start Fresh (Clear Logs, Keep Items)
                  </button>
                )}

                {confirmResetDemo ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmResetDemo(false)}
                      className="flex-1 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmResetDemo(false);
                        onResetDemo();
                        onClose();
                      }}
                      className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Reset?
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearHistory(false);
                      setConfirmResetDemo(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Sample Demo Data</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STAFF & SECURITY (ADMIN ONLY) */}
        {tab === 'security' && isAdmin && (
          <div key="tab-security" className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch animate-card-in">
            {/* LEFT: Multi-Staff Accounts & Masked PINs */}
            <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <KeyRound className="w-4 h-4 text-[#5A5CE6]" />
                  <span>Staff &amp; Admin Accounts ({staff.length})</span>
                </div>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {staff.map((member) => {
                  const shown = Boolean(revealedPinIds[member.id]);
                  const isOwner = member.role === 'owner';
                  return (
                    <div
                      key={member.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isOwner ? 'bg-indigo-100 text-[#4A47D5]' : 'bg-emerald-100 text-[#1F835F]'
                          }`}
                        >
                          {isOwner ? <ShieldCheck className="w-4 h-4" /> : <User className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">{member.name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">
                            {isOwner ? 'Admin Full Access' : 'Staff Access'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type={shown ? 'text' : 'password'}
                          inputMode="numeric"
                          maxLength={4}
                          value={member.pin}
                          onChange={(e) => handleUpdateMemberPin(member.id, e.target.value)}
                          className="w-16 h-8 px-2 text-center rounded-lg border border-slate-300 bg-white font-mono text-xs font-extrabold tracking-widest outline-none focus:border-[#5A5CE6]"
                          title="4-digit PIN"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPinIds((prev) => ({ ...prev, [member.id]: !prev[member.id] }))
                          }
                          className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer"
                          title={shown ? 'Hide PIN' : 'Show PIN'}
                        >
                          {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        {member.id !== activeStaffId && (
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(member)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 cursor-pointer"
                            title="Remove staff"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {staffError && <p className="text-xs font-bold text-rose-600">{staffError}</p>}

              {/* Add New Staff Form */}
              <form onSubmit={handleAddStaff} className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  + Add New Staff / Admin
                </p>
                <div className="grid grid-cols-12 gap-2">
                  <input
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    placeholder="Name (e.g. Priya)"
                    className="col-span-5 h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A5CE6] text-xs font-medium outline-none"
                  />
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                    className="col-span-3 h-10 px-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold outline-none"
                  >
                    <option value="staff">Staff</option>
                    <option value="owner">Admin</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newStaffPin}
                    onChange={(e) =>
                      setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="PIN"
                    className="col-span-2 h-10 px-2 text-center rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-extrabold outline-none focus:border-[#5A5CE6]"
                  />
                  <button
                    type="submit"
                    className="col-span-2 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer"
                    title="Add Member"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>

            {/* RIGHT: Auto-Lock & Counter Permissions */}
            <div className="md:col-span-5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-4 space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Clock className="w-4 h-4 text-[#5A5CE6]" />
                <span>Security &amp; Rules</span>
              </div>

              {/* Auto-Lock Timer */}
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                <p className="text-xs font-extrabold text-slate-900">Auto-Lock When Idle</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {([0, 15, 30, 60] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => commitInstantSetting({ autoLockMinutes: mins })}
                      className={`py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                        settings.autoLockMinutes === mins
                          ? 'bg-[#5A5CE6] border-[#5A5CE6] text-white'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {mins === 0 ? 'Off' : `${mins}m`}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Locks back to PIN screen automatically after inactivity.
                </p>
              </div>

              {/* Allow Negative Stock */}
              <button
                type="button"
                onClick={() =>
                  commitInstantSetting({ allowNegativeStock: !settings.allowNegativeStock })
                }
                className="w-full p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Allow Negative Stock</p>
                  <p className="text-[11px] text-slate-500">Let stock go below 0 on OUT/Waste</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                    settings.allowNegativeStock
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {settings.allowNegativeStock ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Show Prices to Staff */}
              <button
                type="button"
                onClick={() =>
                  commitInstantSetting({ showPricesToStaff: !settings.showPricesToStaff })
                }
                className="w-full p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Show Prices to Staff</p>
                  <p className="text-[11px] text-slate-500">Display ₹ rates &amp; bill amounts</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                    settings.showPricesToStaff
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.showPricesToStaff ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
