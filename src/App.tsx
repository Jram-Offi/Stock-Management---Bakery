import { useEffect, useState } from 'react';
import {
  ActiveTab,
  AdvanceOrder,
  OrderStatus,
  Product,
  QuickMode,
  StaffMember,
  StockMovement,
  StoreSettings,
  TrayItem,
} from './types/stock';
import { DEFAULT_SETTINGS, DEFAULT_STAFF } from './data/seedData';
import {
  clearHistoryAndOrdersOnly,
  downloadBackupJson,
  loadAppState,
  resetDemoState,
  restoreBackupJson,
  saveActiveStaffId,
  saveMovements,
  saveOrders,
  saveProducts,
  saveSettings,
  saveStaff,
} from './utils/storage';
import { playFeedbackTone } from './utils/sound';
import { roundQty } from './utils/visuals';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { QuickStock } from './components/QuickStock';
import { Inventory, InventoryFilter } from './components/Inventory';
import { Orders } from './components/Orders';
import { Ledger } from './components/Ledger';
import { Reports } from './components/Reports';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { PinLockModal } from './components/PinLockModal';
import { PinLoginGate } from './components/PinLoginGate';
import { SettingsModal } from './components/SettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SESSION_UNLOCK_KEY = 'stockflow_unlocked_session_v1';
const SESSION_STAFF_KEY = 'stockflow_session_staff_v1';
const SESSION_TAB_KEY = 'stockflow_session_tab_v1';

export function App() {
  const [loaded, setLoaded] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    try {
      const saved = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_TAB_KEY) : null;
      if (
        saved === 'dashboard' ||
        saved === 'quick' ||
        saved === 'inventory' ||
        saved === 'orders' ||
        saved === 'ledger' ||
        saved === 'reports'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'dashboard';
  });
  const [quickMode, setQuickMode] = useState<QuickMode>('OUT');
  const [inventoryFilter, setInventoryFilter] = useState<InventoryFilter>('all');
  const [preselectProductId, setPreselectProductId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [orders, setOrders] = useState<AdvanceOrder[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [staff, setStaff] = useState<StaffMember[]>(DEFAULT_STAFF);
  const [activeStaffId, setActiveStaffId] = useState<string>(DEFAULT_STAFF[0].id);

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const [showScanner, setShowScanner] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    loadAppState().then((state) => {
      setProducts(state.products);
      setMovements(state.movements);
      setOrders(state.orders);
      setSettings(state.settings);
      setStaff(state.staff);
      try {
        const sessionStaffId = sessionStorage.getItem(SESSION_STAFF_KEY);
        const validSessionStaff = state.staff.find((s) => s.id === sessionStaffId);
        if (validSessionStaff) {
          setActiveStaffId(validSessionStaff.id);
          if (validSessionStaff.role !== 'owner' && activeTab === 'reports') {
            setActiveTab('dashboard');
          }
        } else {
          setActiveStaffId(state.activeStaffId);
        }
      } catch {
        setActiveStaffId(state.activeStaffId);
      }
      setLoaded(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      if (isUnlocked) {
        sessionStorage.setItem(SESSION_TAB_KEY, activeTab);
      }
    } catch {
      // ignore
    }
  }, [activeTab, isUnlocked]);

  // Apply live user Text Size & Brand Accent Color preferences
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', settings.fontSize ?? 'normal');
    document.documentElement.setAttribute('data-accent', settings.accentColor ?? 'indigo');
  }, [settings.fontSize, settings.accentColor]);

  // Auto-Lock timer when tablet/phone stays idle
  useEffect(() => {
    if (!isUnlocked || !settings.autoLockMinutes || settings.autoLockMinutes <= 0) {
      return;
    }
    let timerId: number;
    const ms = settings.autoLockMinutes * 60 * 1000;
    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        handleLockApp();
      }, ms);
    };
    resetTimer();
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnlocked, settings.autoLockMinutes]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const isOnline = browserOnline && !settings.simulateOffline;
  const pendingSyncCount = movements.filter((m) => m.syncStatus === 'pending').length;
  const activeStaff = staff.find((s) => s.id === activeStaffId) ?? staff[0];
  const isAdmin = activeStaff.role === 'owner';

  const today = new Date().toDateString();
  const todayEntriesCount = movements.filter(
    (m) => new Date(m.createdAt).toDateString() === today
  ).length;

  useEffect(() => {
    if (loaded && isOnline && pendingSyncCount > 0 && !isSyncing) {
      handleSyncNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, loaded]);

  const handleSyncNow = () => {
    if (!isOnline || pendingSyncCount === 0) return;
    setIsSyncing(true);
    setTimeout(() => {
      setMovements((prev) => {
        const updated = prev.map((m) =>
          m.syncStatus === 'pending' ? { ...m, syncStatus: 'synced' as const } : m
        );
        saveMovements(updated);
        return updated;
      });
      setSettings((prev) => {
        const next = { ...prev, lastSyncedAt: new Date().toISOString() };
        saveSettings(next);
        return next;
      });
      setIsSyncing(false);
    }, 650);
  };

  const handleToggleOfflineMode = () => {
    if (!isAdmin) return;
    const nextSettings = {
      ...settings,
      simulateOffline: !settings.simulateOffline,
    };
    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  const handleQuickModeNavigate = (mode: QuickMode, productId?: string) => {
    setQuickMode(mode);
    if (productId) {
      setPreselectProductId(productId);
    }
    setActiveTab('quick');
  };

  const handleNavigate = (tab: ActiveTab, filterMode: InventoryFilter = 'all') => {
    if (tab === 'reports' && !isAdmin) {
      return;
    }
    setInventoryFilter(filterMode);
    setActiveTab(tab);
  };

  const handleCommitStock = (
    mode: QuickMode,
    trayItems: TrayItem[],
    party: string,
    note: string
  ) => {
    const now = new Date().toISOString();
    const newMovements: StockMovement[] = [];
    const isPositive = mode === 'IN' || mode === 'PRODUCTION';

    const updatedProducts = products.map((product) => {
      const trayItem = trayItems.find((t) => t.productId === product.id);
      if (!trayItem) return product;

      const delta = isPositive ? roundQty(trayItem.quantity) : -roundQty(trayItem.quantity);
      const previousStock = product.currentStock;
      const newStock = roundQty(previousStock + delta);
      const unitPrice = mode === 'IN' ? product.costPrice : product.sellingPrice;
      const lineTotal =
        mode === 'OUT' ? Math.round(Math.abs(delta) * unitPrice) : undefined;

      newMovements.push({
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unit: product.unit,
        type: mode,
        quantity: delta,
        previousStock,
        newStock,
        unitPrice: mode === 'OUT' ? unitPrice : undefined,
        lineTotal,
        party: party || (mode === 'PRODUCTION' ? 'Kitchen Batch' : undefined),
        note: note || undefined,
        staffName: activeStaff.name,
        staffRole: activeStaff.role,
        createdAt: now,
        syncStatus: isOnline ? 'synced' : 'pending',
      });

      return {
        ...product,
        currentStock: newStock,
        lastBatchDate: mode === 'PRODUCTION' ? now : product.lastBatchDate,
        updatedAt: now,
      };
    });

    const combinedMovements = [...newMovements, ...movements];
    setProducts(updatedProducts);
    setMovements(combinedMovements);
    saveProducts(updatedProducts);
    saveMovements(combinedMovements);

    if (isOnline) {
      const nextSettings = { ...settings, lastSyncedAt: now };
      setSettings(nextSettings);
      saveSettings(nextSettings);
    }
  };

  const handleSaveProduct = (product: Product, isNew: boolean) => {
    if (!isAdmin) return;
    const next = isNew
      ? [product, ...products]
      : products.map((p) => (p.id === product.id ? product : p));
    setProducts(next);
    saveProducts(next);
  };

  const handleDeleteProduct = (id: string) => {
    if (!isAdmin) return;
    const next = products.filter((p) => p.id !== id);
    setProducts(next);
    saveProducts(next);
  };

  const handleAdjustStock = (productId: string, exactStock: number, reason: string) => {
    if (!isAdmin) return;
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const cleanExact = Math.max(0, roundQty(exactStock));
    const delta = roundQty(cleanExact - product.currentStock);
    if (delta === 0) return;

    const now = new Date().toISOString();
    const adjustMovement: StockMovement = {
      id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      unit: product.unit,
      type: 'ADJUST',
      quantity: delta,
      previousStock: product.currentStock,
      newStock: cleanExact,
      party: reason.trim() || 'Exact Stock Count',
      staffName: activeStaff.name,
      staffRole: activeStaff.role,
      createdAt: now,
      syncStatus: isOnline ? 'synced' : 'pending',
    };

    const nextProducts = products.map((p) =>
      p.id === productId ? { ...p, currentStock: cleanExact, updatedAt: now } : p
    );
    const nextMovements = [adjustMovement, ...movements];
    setProducts(nextProducts);
    setMovements(nextMovements);
    saveProducts(nextProducts);
    saveMovements(nextMovements);
  };

  const handleUndoMovement = (movementId: string) => {
    if (!isAdmin) return;
    const target = movements.find((m) => m.id === movementId);
    if (!target) return;

    const now = new Date().toISOString();
    const nextProducts = products.map((p) => {
      if (p.id !== target.productId) return p;
      const reverted = Math.max(0, roundQty(p.currentStock - target.quantity));
      return { ...p, currentStock: reverted, updatedAt: now };
    });
    const nextMovements = movements.filter((m) => m.id !== movementId);

    setProducts(nextProducts);
    setMovements(nextMovements);
    saveProducts(nextProducts);
    saveMovements(nextMovements);
  };

  const handleSaveOrder = (order: AdvanceOrder, isNew: boolean) => {
    const next = isNew
      ? [order, ...orders]
      : orders.map((o) => (o.id === order.id ? order : o));
    setOrders(next);
    saveOrders(next);
  };

  const handleDeleteOrder = (id: string) => {
    if (!isAdmin) return;
    const next = orders.filter((o) => o.id !== id);
    setOrders(next);
    saveOrders(next);
  };

  const handleOrderStatus = (id: string, status: OrderStatus) => {
    const next = orders.map((o) => (o.id === id ? { ...o, status } : o));
    setOrders(next);
    saveOrders(next);
  };

  const handleToggleLanguage = () => {
    const nextLang = settings.language === 'ta' ? 'en' : 'ta';
    const nextSettings: StoreSettings = { ...settings, language: nextLang };
    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  const handleSelectStaff = (id: string) => {
    const matched = staff.find((s) => s.id === id);
    setActiveStaffId(id);
    saveActiveStaffId(id);
    try {
      sessionStorage.setItem(SESSION_STAFF_KEY, id);
    } catch {
      // ignore
    }
    if (matched?.role !== 'owner' && activeTab === 'reports') {
      setActiveTab('dashboard');
    }
  };

  const handleLockApp = () => {
    setShowScanner(false);
    setShowPinModal(false);
    setShowSettings(false);
    setActiveTab('dashboard');
    try {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
      sessionStorage.removeItem(SESSION_STAFF_KEY);
      sessionStorage.removeItem(SESSION_TAB_KEY);
    } catch {
      // ignore
    }
    setIsUnlocked(false);
  };

  const handleResetDemo = async () => {
    if (!isAdmin) return;
    const fresh = await resetDemoState();
    setProducts(fresh.products);
    setMovements(fresh.movements);
    setOrders(fresh.orders);
    setSettings(fresh.settings);
    setStaff(fresh.staff);
    setActiveStaffId(fresh.activeStaffId);
  };

  const handleExportBackup = () => {
    if (!isAdmin) return;
    downloadBackupJson({ products, movements, orders, settings, staff });
  };

  const handleRestoreBackup = async (rawJson: string) => {
    if (!isAdmin) return;
    const restored = await restoreBackupJson(rawJson);
    setProducts(restored.products);
    setMovements(restored.movements);
    setOrders(restored.orders);
    setSettings(restored.settings);
    setStaff(restored.staff);
    if (!restored.staff.some((s) => s.id === activeStaffId)) {
      const nextId = restored.staff[0]?.id ?? DEFAULT_STAFF[0].id;
      setActiveStaffId(nextId);
      saveActiveStaffId(nextId);
    }
  };

  const handleClearHistory = async () => {
    if (!isAdmin) return;
    await clearHistoryAndOrdersOnly();
    setMovements([]);
    setOrders([]);
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const getPageTitle = () => {
    const isTa = settings.language === 'ta';
    switch (activeTab) {
      case 'quick':
        if (quickMode === 'PRODUCTION')
          return isTa ? 'இன்று தயாரிப்பு (சமையலறை)' : 'Made Today (Kitchen)';
        if (quickMode === 'IN') return isTa ? 'ஸ்டாக் உள் (+)' : 'Stock IN (+)';
        if (quickMode === 'WASTE') return isTa ? 'வீண் / பழையது (-)' : 'Waste / Spoiled (-)';
        return isTa ? 'ஸ்டாக் வெளி & பில் (-)' : 'Stock OUT & Bill (-)';
      case 'inventory':
        if (inventoryFilter === 'low') return isTa ? 'குறைந்த ஸ்டாக் பொருட்கள்' : 'Low Stock Items';
        if (inventoryFilter === 'expiring')
          return isTa ? 'விரைவில் விற்க வேண்டியவை' : 'Sell Fast / Old Items';
        return isTa ? 'எல்லா பேக்கரி & சமையல் பொருட்கள்' : 'All Bakery & Raw Items';
      case 'orders':
        return isTa ? 'கேக் & மொத்த ஆர்டர்கள்' : 'Cake & Bulk Orders';
      case 'ledger':
        return isTa ? 'ஸ்டாக் வரலாறு' : 'Stock History';
      case 'reports':
        return isTa ? 'அறிக்கை & எக்செல்' : 'Bakery Reports & Export';
      default:
        return settings.storeName;
    }
  };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-700 text-base font-bold">
        Loading...
      </div>
    );
  }

  // Show PIN Login Gate when app opens freshly or when locked
  if (!isUnlocked) {
    return (
      <PinLoginGate
        staff={staff}
        settings={settings}
        onToggleLanguage={handleToggleLanguage}
        onUnlock={(member) => {
          try {
            sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
            sessionStorage.setItem(SESSION_STAFF_KEY, member.id);
            sessionStorage.setItem(SESSION_TAB_KEY, 'dashboard');
          } catch {
            // ignore
          }
          handleSelectStaff(member.id);
          setActiveTab('dashboard');
          setIsUnlocked(true);
        }}
      />
    );
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        onGoHome={() => setActiveTab('dashboard')}
        settings={settings}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        isSyncing={isSyncing}
        onSyncNow={handleSyncNow}
        activeStaff={activeStaff}
        isAdmin={isAdmin}
        onOpenPinModal={() => setShowPinModal(true)}
        onLockApp={handleLockApp}
        onOpenSettings={() => setShowSettings(true)}
        pageTitle={getPageTitle()}
      >
        {activeTab === 'dashboard' && (
          <Dashboard
            products={products}
            movements={movements}
            orders={orders}
            settings={settings}
            todayEntriesCount={todayEntriesCount}
            activeUserName={activeStaff.name}
            isAdmin={isAdmin}
            onNavigate={handleNavigate}
            onQuickMode={(mode) => handleQuickModeNavigate(mode)}
            onOpenScanner={() => setShowScanner(true)}
          />
        )}

        {activeTab === 'quick' && (
          <QuickStock
            products={products}
            settings={settings}
            mode={quickMode}
            onModeChange={setQuickMode}
            preselectedProductId={preselectProductId}
            onClearPreselect={() => setPreselectProductId(null)}
            onOpenScanner={() => setShowScanner(true)}
            onCommitStock={handleCommitStock}
            onGoHome={() => setActiveTab('dashboard')}
            onGoHistory={() => setActiveTab('ledger')}
            staffName={activeStaff.name}
            isAdmin={isAdmin}
            isOnline={isOnline}
          />
        )}

        {activeTab === 'inventory' && (
          <Inventory
            products={products}
            settings={settings}
            isOwner={isAdmin}
            initialFilter={inventoryFilter}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onAdjustStock={handleAdjustStock}
            onQuickRestock={(id, mode) => handleQuickModeNavigate(mode, id)}
          />
        )}

        {activeTab === 'orders' && (
          <Orders
            orders={orders}
            settings={settings}
            isAdmin={isAdmin}
            onSaveOrder={handleSaveOrder}
            onDeleteOrder={handleDeleteOrder}
            onUpdateStatus={handleOrderStatus}
          />
        )}

        {activeTab === 'ledger' && (
          <Ledger
            movements={movements}
            settings={settings}
            isAdmin={isAdmin}
            onUndoMovement={handleUndoMovement}
          />
        )}

        {activeTab === 'reports' && isAdmin && (
          <Reports
            products={products}
            movements={movements}
            orders={orders}
            settings={settings}
          />
        )}
      </Layout>

      {showScanner && (
        <BarcodeScannerModal
          products={products}
          onClose={() => setShowScanner(false)}
          onDetected={(product, action) => {
            playFeedbackTone('scan', settings.soundEnabled);
            setShowScanner(false);
            handleQuickModeNavigate(action, product.id);
          }}
        />
      )}

      {showPinModal && (
        <PinLockModal
          staff={staff}
          activeStaff={activeStaff}
          onSelectStaff={handleSelectStaff}
          onLockApp={handleLockApp}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          staff={staff}
          activeStaffId={activeStaffId}
          isAdmin={isAdmin}
          isOnline={isOnline}
          onToggleOfflineMode={handleToggleOfflineMode}
          onToggleLanguage={handleToggleLanguage}
          canInstallPwa={Boolean(installPrompt)}
          onInstallPwa={handleInstallPwa}
          onSave={(updated) => {
            setSettings(updated);
            saveSettings(updated);
          }}
          onSaveStaff={(updatedStaff) => {
            setStaff(updatedStaff);
            saveStaff(updatedStaff);
          }}
          onExportBackup={handleExportBackup}
          onRestoreBackup={handleRestoreBackup}
          onClearHistory={handleClearHistory}
          onResetDemo={handleResetDemo}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}

export default App;
