export type UserRole =
  | 'superadmin'
  | 'owner'
  | 'admin'
  | 'manager'
  | 'cashier'
  | 'seller'
  | 'warehouse';

export type SubscriptionStatus =
  | 'trial'
  | 'active'
  | 'expired'
  | 'cancelled'
  | 'suspended';

export type BillingCycle = 'monthly' | 'annual';

export type LocationType =
  | 'deposito'
  | 'pasillo'
  | 'estanteria'
  | 'cajon'
  | 'bandeja'
  | 'compartimento'
  | 'sector';

export type UnitOfMeasure =
  | 'Unidad'
  | 'Metro'
  | 'Centímetro'
  | 'Kilogramo'
  | 'Gramo'
  | 'Litro'
  | 'Mililitro'
  | 'Caja'
  | 'Bolsa'
  | 'Rollo'
  | 'Paquete'
  | 'Docena'
  | 'Juego'
  | 'Metro cuadrado';

export type PaymentMethod =
  | 'Efectivo'
  | 'Transferencia'
  | 'Mercado Pago'
  | 'Tarjeta de débito'
  | 'Tarjeta de crédito'
  | 'Cuenta corriente'
  | 'Otro';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoURL?: string;
  tenantId: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string;
  billingCycle: BillingCycle;
  priceArs: number;
  bonusMonths: number;
  trialDays: number;
  maxBranches: number;
  maxRegisters: number;
  maxEmployees: number;
  promoLabel?: string;
  features?: string[];
  active: boolean;
  updatedAt: string;
}

export interface Tenant {
  id: string;
  ownerUid: string;
  ownerEmail?: string;
  ownerName?: string;
  name: string;
  legalName?: string;
  cuit?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  currency?: string;
  taxRate?: number;
  brandColor?: string;
  logoUrl?: string;
  ticketHeader?: string;
  ticketFooter?: string;
  printerPaperSize?: '58mm' | '80mm' | 'A4';
  printerAutoPrint?: boolean;
  arcaPointOfSale?: string;
  arcaCondition?: string;
  arcaEnabled?: boolean;
  customPaymentMethods?: string[];
  subscriptionStatus: SubscriptionStatus;
  planId: string;
  billingCycle?: BillingCycle;
  discountPercent?: number;
  bonusMonths?: number;
  maxBranches?: number;
  maxRegisters?: number;
  maxEmployees?: number;
  subscriptionExpiresAt?: string;
  tutorialStep?: number;
  tutorialCompleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  address: string;
  phone?: string;
  active: boolean;
  createdAt: string;
}

export interface PhysicalLocation {
  id: string;
  tenantId: string;
  code: string;
  label: string;
  type: LocationType;
  zone?: string;
  aisle?: string;
  shelf?: string;
  drawer?: string;
  branchId?: string;
  colorTag?: string;
  notes?: string;
  mapX?: number;
  mapY?: number;
  createdAt: string;
}

export interface PriceTier {
  minQty: number;
  price: number;
}

export interface Product {
  id: string;
  tenantId: string;
  itemType: 'product' | 'service';
  name: string;
  description?: string;
  internalCode: string;
  barcode?: string;
  sku?: string;
  category: string;
  subcategory?: string;
  brand?: string;
  supplierId?: string;
  supplierName?: string;
  costPrice: number;
  salePrice: number;
  profitMargin?: number;
  taxRate: number;
  stock: number;
  minStock: number;
  maxStock: number;
  unit: UnitOfMeasure;
  baseUnit?: UnitOfMeasure;
  conversionFactor?: number;
  primaryLocationCode?: string;
  secondaryLocationCodes?: string[];
  warehouseLocationCode?: string;
  durationMinutes?: number;
  imageUrl?: string;
  branchId?: string;
  priceTiers?: PriceTier[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InventoryMovementType =
  | 'entry'
  | 'exit'
  | 'adjustment'
  | 'sale'
  | 'purchase'
  | 'loss'
  | 'breakage'
  | 'return'
  | 'transfer'
  | 'sale_cancel';

export interface InventoryMovement {
  id: string;
  tenantId: string;
  productId: string;
  productName: string;
  internalCode: string;
  type: InventoryMovementType;
  quantity: number;
  prevStock: number;
  nextStock: number;
  reason: string;
  branchId?: string;
  userUid: string;
  userName: string;
  createdAt: string;
}

export interface DisplayCartItem {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

export interface DisplaySnapshot {
  status: 'idle' | 'active' | 'paid';
  items: DisplayCartItem[];
  subtotal: number;
  discountTotal: number;
  total: number;
  paymentSummary?: string;
  changeAmount?: number;
  updatedAt: string;
}

export interface CashRegister {
  id: string;
  tenantId: string;
  name: string;
  branchId: string;
  branchName?: string;
  active: boolean;
  status: 'open' | 'closed';
  activeSessionId?: string;
  assignedEmployeeName?: string;
  currentBalance: number;
  welcomeMessage?: string;
  promoTitle?: string;
  promoSubtitle?: string;
  promoBannerUrl?: string;
  displaySnapshot?: DisplaySnapshot;
  createdAt: string;
}

export interface CashSession {
  id: string;
  tenantId: string;
  registerId: string;
  registerName: string;
  branchId?: string;
  openedByUid: string;
  openedByName: string;
  openedAt: string;
  closedByUid?: string;
  closedByName?: string;
  closedAt?: string;
  status: 'open' | 'closed';
  initialCash: number;
  totalSales: number;
  totalCashSales: number;
  totalTransferSales: number;
  totalCardSales: number;
  totalMpSales: number;
  totalCreditSales: number;
  totalOtherSales: number;
  totalIncome: number;
  totalExpense: number;
  expectedCash: number;
  declaredCash?: number;
  difference?: number;
  notes?: string;
}

export interface CashMovement {
  id: string;
  tenantId: string;
  registerId: string;
  sessionId: string;
  type: 'income' | 'withdrawal' | 'expense' | 'supplier_payment';
  amount: number;
  description: string;
  userUid: string;
  userName: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  itemType: 'product' | 'service';
  name: string;
  internalCode: string;
  primaryLocationCode?: string;
  unit: string;
  quantity: number;
  costPrice: number;
  unitPrice: number;
  discountPercent: number;
  subtotal: number;
}

export interface SalePayment {
  method: string;
  amount: number;
  reference?: string;
}

export interface Sale {
  id: string;
  tenantId: string;
  saleNumber: string;
  registerId: string;
  registerName: string;
  sessionId?: string;
  branchId?: string;
  sellerUid: string;
  sellerName: string;
  customerId?: string;
  customerName?: string;
  items: SaleItem[];
  subtotal: number;
  generalDiscountPercent: number;
  discountAmount: number;
  total: number;
  estimatedCost: number;
  estimatedProfit: number;
  payments: SalePayment[];
  paidAmount: number;
  changeAmount: number;
  fiscalType: 'internal_ticket' | 'arca_pending';
  status: 'completed' | 'cancelled' | 'suspended';
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  notes?: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  tenantId: string;
  firstName: string;
  lastName?: string;
  businessName?: string;
  dni?: string;
  cuit?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  notes?: string;
  creditLimit: number;
  currentDebt: number;
  creditBalance: number;
  totalPurchases: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPayment {
  id: string;
  tenantId: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: string;
  notes?: string;
  userUid: string;
  userName: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  tenantId: string;
  name: string;
  company: string;
  cuit?: string;
  phone?: string;
  email?: string;
  address?: string;
  categories?: string;
  pendingDebt: number;
  notes?: string;
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  newMarginPercent?: number;
  newSalePrice?: number;
  subtotal: number;
}

export interface Purchase {
  id: string;
  tenantId: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  items: PurchaseItem[];
  total: number;
  paymentStatus: 'paid' | 'pending';
  userUid: string;
  userName: string;
  createdAt: string;
}

export interface Quotation {
  id: string;
  tenantId: string;
  quoteNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  items: SaleItem[];
  subtotal: number;
  discountPercent: number;
  total: number;
  validUntil: string;
  status: 'draft' | 'sent' | 'converted' | 'expired';
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface EmployeePermissions {
  canSell: boolean;
  canDiscount: boolean;
  canEditPrice: boolean;
  canViewCosts: boolean;
  canViewProfits: boolean;
  canAddProduct: boolean;
  canEditStock: boolean;
  canDeleteProduct: boolean;
  canRefund: boolean;
  canOpenRegister: boolean;
  canCloseRegister: boolean;
  canViewReports: boolean;
  canManageCustomers: boolean;
  canManageSuppliers: boolean;
  canCreateRegister: boolean;
}

export interface Employee {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  phone?: string;
  role: Exclude<UserRole, 'superadmin'>;
  branchId?: string;
  active: boolean;
  permissions: EmployeePermissions;
  createdAt: string;
}

export interface PriceList {
  id: string;
  tenantId: string;
  name: string;
  adjustmentPercent: number;
  description?: string;
  active: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  tenantId: string;
  action: string;
  entity: string;
  details: string;
  userUid: string;
  userName: string;
  createdAt: string;
}

export interface PlatformAuditLog {
  id: string;
  tenantId: string;
  tenantName: string;
  adminEmail: string;
  action: string;
  reason: string;
  previousState?: string;
  nextState?: string;
  createdAt: string;
}

export interface SubscriptionPayment {
  id: string;
  tenantId: string;
  tenantName: string;
  planId: string;
  billingCycle: BillingCycle;
  amountArs: number;
  status: 'approved' | 'pending' | 'rejected';
  mpPaymentId?: string;
  method: string;
  notes?: string;
  createdAt: string;
}

export type AppView =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'locations'
  | 'inventory'
  | 'registers'
  | 'customers'
  | 'suppliers'
  | 'quotations'
  | 'reports'
  | 'employees'
  | 'pricelists'
  | 'subscription'
  | 'settings'
  | 'display'
  | 'tutorial'
  | 'superadmin';
