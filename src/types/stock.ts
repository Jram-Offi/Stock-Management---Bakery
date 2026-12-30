export type StockUnit = 'pcs' | 'kg' | 'ltr' | 'box' | 'pack' | 'tray';

export type ProductKind = 'finished' | 'raw';

export type MovementType = 'IN' | 'OUT' | 'PRODUCTION' | 'WASTE' | 'ADJUST';

export type SyncStatus = 'synced' | 'pending';

export type StaffRole = 'owner' | 'staff';

export type AppLanguage = 'en' | 'ta';

export type AppFontSize = 'compact' | 'normal' | 'large';

export type BrandAccent = 'indigo' | 'amber' | 'emerald' | 'rose';

export type OrderStatus = 'pending' | 'ready' | 'delivered';

export interface Product {
  id: string;
  name: string;
  tamilName?: string;
  sku: string;
  barcode: string;
  category: string;
  kind: ProductKind;
  unit: StockUnit;
  currentStock: number;
  minStock: number;
  costPrice: number;
  sellingPrice: number;
  shelfLifeDays?: number;
  lastBatchDate?: string;
  image?: string;
  supplier?: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unit: StockUnit;
  type: MovementType;
  quantity: number; // positive for IN/PRODUCTION, negative for OUT/WASTE, signed for ADJUST
  previousStock: number;
  newStock: number;
  unitPrice?: number;
  lineTotal?: number;
  party?: string; // Customer, Supplier, or Waste Reason
  note?: string;
  staffName: string;
  staffRole: StaffRole;
  createdAt: string;
  syncStatus: SyncStatus;
}

export interface AdvanceOrder {
  id: string;
  customerName: string;
  phone: string;
  itemTitle: string;
  quantityLabel: string;
  pickupDate: string; // YYYY-MM-DD
  pickupTime: string; // HH:MM
  totalAmount: number;
  advancePaid: number;
  status: OrderStatus;
  note?: string;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  pin: string;
}

export interface StoreSettings {
  storeName: string;
  storeTagline?: string;
  storeLogo?: string;
  ownerName: string;
  currency: string;
  language: AppLanguage;
  fontSize: AppFontSize;
  accentColor: BrandAccent;
  soundEnabled: boolean;
  shopPhone?: string;
  ownerWhatsApp?: string;
  shopAddress?: string;
  shopTimings?: string;
  upiId?: string;
  gstNumber?: string;
  billFooter?: string;
  expiryWarningDays: 1 | 2 | 3 | 5;
  allowNegativeStock: boolean;
  showPricesToStaff: boolean;
  autoLockMinutes: 0 | 15 | 30 | 60;
  simulateOffline: boolean;
  lastSyncedAt: string;
}

export type ActiveTab = 'dashboard' | 'quick' | 'inventory' | 'orders' | 'ledger' | 'reports';

export type QuickMode = 'OUT' | 'PRODUCTION' | 'IN' | 'WASTE';

export interface TrayItem {
  productId: string;
  quantity: number;
}
