import { AdvanceOrder, Product, StaffMember, StockMovement, StoreSettings } from '../types/stock';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STAFF,
  SEED_MOVEMENTS,
  SEED_ORDERS,
  SEED_PRODUCTS,
} from '../data/seedData';

const STORAGE_KEYS = {
  PRODUCTS: 'stockflow_bakery_products_v4',
  MOVEMENTS: 'stockflow_bakery_movements_v4',
  ORDERS: 'stockflow_bakery_orders_v4',
  SETTINGS: 'stockflow_bakery_settings_v4',
  STAFF: 'stockflow_bakery_staff_v4',
  ACTIVE_STAFF_ID: 'stockflow_bakery_active_staff_v4',
};

const DB_NAME = 'stockflow_bakery_db_v4';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
  const db = await openIDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIDB();
  if (db) {
    const val = await new Promise<T | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (val !== null) return val;
  }

  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export interface PersistedState {
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
  staff: StaffMember[];
  activeStaffId: string;
}

export async function loadAppState(): Promise<PersistedState> {
  const [products, movements, orders, settings, staff, activeStaffId] = await Promise.all([
    idbGet<Product[]>(STORAGE_KEYS.PRODUCTS),
    idbGet<StockMovement[]>(STORAGE_KEYS.MOVEMENTS),
    idbGet<AdvanceOrder[]>(STORAGE_KEYS.ORDERS),
    idbGet<StoreSettings>(STORAGE_KEYS.SETTINGS),
    idbGet<StaffMember[]>(STORAGE_KEYS.STAFF),
    idbGet<string>(STORAGE_KEYS.ACTIVE_STAFF_ID),
  ]);

  if (!products || products.length === 0) {
    await saveProducts(SEED_PRODUCTS);
  }
  if (!movements) {
    await saveMovements(SEED_MOVEMENTS);
  }
  if (!orders) {
    await saveOrders(SEED_ORDERS);
  }
  if (!settings) {
    await saveSettings(DEFAULT_SETTINGS);
  }
  if (!staff) {
    await idbSet(STORAGE_KEYS.STAFF, DEFAULT_STAFF);
  }

  const resolvedProducts =
    products && products.length > 0
      ? products.map((p) => {
          const seedMatch = SEED_PRODUCTS.find((s) => s.id === p.id);
          if (seedMatch) {
            return {
              ...p,
              image: !p.image || p.image.endsWith('.png') ? seedMatch.image : p.image,
              tamilName: p.tamilName ?? seedMatch.tamilName,
            };
          }
          return p;
        })
      : SEED_PRODUCTS;

  const resolvedStaff =
    staff && staff.length > 0
      ? staff.map((s) =>
          s.id === 'staff-owner' && s.name === 'Archana (Owner)'
            ? { ...s, name: 'Archana (Admin)' }
            : s.id === 'staff-1' && s.name === 'Karthik (Counter Staff)'
            ? { ...s, name: 'Karthik (Staff)' }
            : s
        )
      : DEFAULT_STAFF;

  const resolvedSettings: StoreSettings = settings
    ? {
        ...DEFAULT_SETTINGS,
        ...settings,
        language: settings.language ?? 'en',
        fontSize: settings.fontSize ?? 'normal',
        accentColor: settings.accentColor ?? 'indigo',
        expiryWarningDays: settings.expiryWarningDays ?? 2,
        soundEnabled: settings.soundEnabled ?? true,
        allowNegativeStock: settings.allowNegativeStock ?? true,
        showPricesToStaff: settings.showPricesToStaff ?? true,
        autoLockMinutes: settings.autoLockMinutes ?? 0,
      }
    : DEFAULT_SETTINGS;

  return {
    products: resolvedProducts,
    movements: movements ?? SEED_MOVEMENTS,
    orders: orders ?? SEED_ORDERS,
    settings: resolvedSettings,
    staff: resolvedStaff,
    activeStaffId: activeStaffId ?? DEFAULT_STAFF[0].id,
  };
}

export async function saveProducts(products: Product[]): Promise<void> {
  await idbSet(STORAGE_KEYS.PRODUCTS, products);
}

export async function saveMovements(movements: StockMovement[]): Promise<void> {
  await idbSet(STORAGE_KEYS.MOVEMENTS, movements);
}

export async function saveOrders(orders: AdvanceOrder[]): Promise<void> {
  await idbSet(STORAGE_KEYS.ORDERS, orders);
}

export async function saveSettings(settings: StoreSettings): Promise<void> {
  await idbSet(STORAGE_KEYS.SETTINGS, settings);
}

export async function saveStaff(staff: StaffMember[]): Promise<void> {
  await idbSet(STORAGE_KEYS.STAFF, staff);
}

export async function saveActiveStaffId(id: string): Promise<void> {
  await idbSet(STORAGE_KEYS.ACTIVE_STAFF_ID, id);
}

export async function resetDemoState(): Promise<PersistedState> {
  const freshSettings: StoreSettings = {
    ...DEFAULT_SETTINGS,
    lastSyncedAt: new Date().toISOString(),
  };
  await Promise.all([
    saveProducts(SEED_PRODUCTS),
    saveMovements(SEED_MOVEMENTS),
    saveOrders(SEED_ORDERS),
    saveSettings(freshSettings),
    idbSet(STORAGE_KEYS.STAFF, DEFAULT_STAFF),
    saveActiveStaffId(DEFAULT_STAFF[0].id),
  ]);

  return {
    products: SEED_PRODUCTS,
    movements: SEED_MOVEMENTS,
    orders: SEED_ORDERS,
    settings: freshSettings,
    staff: DEFAULT_STAFF,
    activeStaffId: DEFAULT_STAFF[0].id,
  };
}

export interface BackupPayload {
  app: 'archana-stock-management';
  version: number;
  exportedAt: string;
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
  staff: StaffMember[];
}

export function downloadBackupJson(state: {
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
  staff: StaffMember[];
}): void {
  const payload: BackupPayload = {
    app: 'archana-stock-management',
    version: 1,
    exportedAt: new Date().toISOString(),
    products: state.products,
    movements: state.movements,
    orders: state.orders,
    settings: state.settings,
    staff: state.staff,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug =
    state.settings.storeName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'bakery';
  a.href = url;
  a.download = `${slug}-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function restoreBackupJson(rawText: string): Promise<{
  products: Product[];
  movements: StockMovement[];
  orders: AdvanceOrder[];
  settings: StoreSettings;
  staff: StaffMember[];
}> {
  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (
    !parsed ||
    !Array.isArray(parsed.products) ||
    !Array.isArray(parsed.movements)
  ) {
    throw new Error('Invalid backup file format.');
  }

  const nextProducts = parsed.products;
  const nextMovements = parsed.movements;
  const nextOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
  const nextSettings: StoreSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    lastSyncedAt: new Date().toISOString(),
  };
  const nextStaff =
    Array.isArray(parsed.staff) && parsed.staff.length > 0
      ? parsed.staff
      : DEFAULT_STAFF;

  await Promise.all([
    saveProducts(nextProducts),
    saveMovements(nextMovements),
    saveOrders(nextOrders),
    saveSettings(nextSettings),
    saveStaff(nextStaff),
  ]);

  return {
    products: nextProducts,
    movements: nextMovements,
    orders: nextOrders,
    settings: nextSettings,
    staff: nextStaff,
  };
}

export async function clearHistoryAndOrdersOnly(): Promise<void> {
  await Promise.all([saveMovements([]), saveOrders([])]);
}
