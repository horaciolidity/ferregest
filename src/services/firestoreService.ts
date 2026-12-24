import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, SUPERADMIN_EMAIL } from '../config/firebase';
import {
  AuditLog,
  Branch,
  CashMovement,
  CashRegister,
  CashSession,
  Customer,
  CustomerPayment,
  DisplaySnapshot,
  Employee,
  InventoryMovement,
  InventoryMovementType,
  PhysicalLocation,
  PlatformAuditLog,
  PriceList,
  Product,
  Purchase,
  Quotation,
  Sale,
  SaleItem,
  SalePayment,
  SubscriptionPlan,
  SubscriptionPayment,
  Supplier,
  Tenant,
  UserProfile,
} from '../types';
import { addDaysIso, makeId } from '../utils/format';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'standard',
    name: 'Plan Standard',
    description: 'Ideal para ferreterías que buscan digitalizar mostrador, ubicaciones y stock con cobro mensual flexible.',
    billingCycle: 'monthly',
    priceArs: 12490,
    bonusMonths: 0,
    trialDays: 14,
    maxBranches: 2,
    maxRegisters: 3,
    maxEmployees: 10,
    promoLabel: '14 días de prueba gratis',
    features: [
      'POS rápido táctil y lector de barras',
      'Ubicaciones físicas personalizadas (C1, A-01, Estante)',
      'Inventario con unidades decimales y conversiones',
      'Multicaja y pantalla cliente en tiempo real',
      'Cuentas corrientes, proveedores y presupuestos',
      'Reportes, etiquetas QR y modo móvil completo',
    ],
    active: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'annual',
    name: 'Plan Anual',
    description: 'Pagás 10 meses y recibís 2 meses bonificados. Incluye todas las funcionalidades completas sin límites iniciales.',
    billingCycle: 'annual',
    priceArs: 124900,
    bonusMonths: 2,
    trialDays: 14,
    maxBranches: 5,
    maxRegisters: 8,
    maxEmployees: 25,
    promoLabel: '2 meses bonificados',
    features: [
      'Todas las funciones del Plan Standard',
      '2 meses gratis incluidos (pagás 10, usás 12)',
      'Hasta 5 sucursales y 8 cajas simultáneas',
      'Etiquetas QR e impresión térmica 58/80mm',
      'Preparación fiscal ARCA y soporte prioritario',
      'Precio congelado durante todo el año',
    ],
    active: true,
    updatedAt: new Date().toISOString(),
  },
];

// ===== PLANS =====
export async function fetchPlans(): Promise<SubscriptionPlan[]> {
  try {
    const q = query(collection(db, 'plans'), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_PLANS;
    }
    return snap.docs
      .map((d) => d.data() as SubscriptionPlan)
      .sort((a, b) => a.priceArs - b.priceArs);
  } catch (err) {
    console.warn('Using fallback plans while database loads:', err);
    return DEFAULT_PLANS;
  }
}

export async function savePlan(plan: SubscriptionPlan): Promise<void> {
  const path = `plans/${plan.id}`;
  try {
    await setDoc(doc(db, 'plans', plan.id), stripUndefined({ ...plan, updatedAt: new Date().toISOString() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ===== USER PROFILE & TENANT BOOTSTRAP =====
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function fetchTenant(tenantId: string): Promise<Tenant | null> {
  if (!tenantId) return null;
  try {
    const snap = await getDoc(doc(db, 'tenants', tenantId));
    return snap.exists() ? (snap.data() as Tenant) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `tenants/${tenantId}`);
  }
}

export async function registerMerchantAccount(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  ownerName: string;
  storeName: string;
  phone: string;
  planId: string;
  photoURL?: string;
}): Promise<{ profile: UserProfile; tenant: Tenant }> {
  const now = new Date().toISOString();
  const isSuper = params.emailVerified && params.email === SUPERADMIN_EMAIL;
  const tenantId = `ferre-${params.uid.slice(0, 12)}`;
  const branchId = 'branch-main';
  const registerId = 'caja-1';

  const profile: UserProfile = {
    uid: params.uid,
    email: params.email,
    displayName: params.ownerName.trim() || 'Propietario',
    phone: params.phone.trim(),
    photoURL: params.photoURL || '',
    tenantId,
    role: isSuper ? 'superadmin' : 'owner',
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const tenant: Tenant = {
    id: tenantId,
    ownerUid: params.uid,
    ownerEmail: params.email,
    ownerName: params.ownerName.trim(),
    name: params.storeName.trim() || 'Mi Ferretería',
    legalName: params.storeName.trim() || 'Mi Ferretería',
    cuit: '',
    address: '',
    phone: params.phone.trim(),
    whatsapp: params.phone.trim(),
    email: params.email,
    currency: 'ARS',
    taxRate: 21,
    brandColor: '#1D4ED8',
    logoUrl: '',
    ticketHeader: params.storeName.trim(),
    ticketFooter: '¡Gracias por su compra! Conserve este ticket interno.',
    printerPaperSize: '80mm',
    printerAutoPrint: false,
    arcaPointOfSale: '00001',
    arcaCondition: 'Responsable Inscripto',
    arcaEnabled: false,
    subscriptionStatus: 'trial',
    planId: params.planId || 'standard',
    billingCycle: params.planId === 'annual' ? 'annual' : 'monthly',
    discountPercent: 0,
    bonusMonths: params.planId === 'annual' ? 2 : 0,
    maxBranches: 2,
    maxRegisters: 3,
    maxEmployees: 10,
    subscriptionExpiresAt: addDaysIso(now, 14),
    tutorialStep: 1,
    tutorialCompleted: false,
    createdAt: now,
    updatedAt: now,
  };

  const mainBranch: Branch = {
    id: branchId,
    tenantId,
    name: 'Casa Central',
    address: 'Dirección principal',
    phone: params.phone.trim(),
    active: true,
    createdAt: now,
  };

  const defaultRegister: CashRegister = {
    id: registerId,
    tenantId,
    name: 'Caja 1 Mostrador',
    branchId,
    branchName: 'Casa Central',
    active: true,
    status: 'closed',
    currentBalance: 0,
    welcomeMessage: `Bienvenidos a ${tenant.name}`,
    promoTitle: 'Herramientas y soluciones para tu obra',
    promoSubtitle: 'Consultá descuentos por cantidad y cuentas corrientes',
    createdAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', params.uid), profile);
    batch.set(doc(db, 'tenants', tenantId), tenant);
    batch.set(doc(db, 'tenants', tenantId, 'branches', branchId), mainBranch);
    batch.set(doc(db, 'tenants', tenantId, 'cashRegisters', registerId), defaultRegister);
    await batch.commit();
    return { profile, tenant };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}`);
  }
}

export async function updateTenantSettings(tenantId: string, patch: Partial<Tenant>): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'tenants', tenantId),
      stripUndefined({
        ...patch,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tenants/${tenantId}`);
  }
}

// ===== SUPERADMIN =====
export async function fetchAllTenants(maxItems = 100): Promise<Tenant[]> {
  try {
    const q = query(collection(db, 'tenants'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Tenant);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'tenants');
  }
}

export async function fetchSubscriptionPayments(maxItems = 100): Promise<SubscriptionPayment[]> {
  try {
    const q = query(collection(db, 'subscriptionPayments'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SubscriptionPayment);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscriptionPayments');
  }
}

export async function fetchPlatformAuditLogs(maxItems = 100): Promise<PlatformAuditLog[]> {
  try {
    const q = query(collection(db, 'platformAuditLogs'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlatformAuditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'platformAuditLogs');
  }
}

export async function superAdminUpdateTenant(params: {
  tenantId: string;
  tenantName: string;
  adminEmail: string;
  action: string;
  reason: string;
  patch: Partial<Tenant>;
  previousState?: string;
  nextState?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const logId = makeId('pal');
  const log: PlatformAuditLog = {
    id: logId,
    tenantId: params.tenantId,
    tenantName: params.tenantName,
    adminEmail: params.adminEmail,
    action: params.action,
    reason: params.reason || 'Ajuste manual desde panel Superadmin',
    previousState: params.previousState || '',
    nextState: params.nextState || '',
    createdAt: now,
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'tenants', params.tenantId), { ...params.patch, updatedAt: now });
    batch.set(doc(db, 'platformAuditLogs', logId), log);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tenants/${params.tenantId}`);
  }
}

export async function recordManualSubscriptionPayment(
  payment: Omit<SubscriptionPayment, 'id' | 'createdAt'>,
  adminEmail: string,
  newExpiresAt: string
): Promise<void> {
  const id = makeId('spay');
  const now = new Date().toISOString();
  const entry: SubscriptionPayment = { ...payment, id, createdAt: now };
  const logId = makeId('pal');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'subscriptionPayments', id), entry);
    batch.set(doc(db, 'tenants', payment.tenantId, 'payments', id), entry);
    if (payment.status === 'approved') {
      batch.update(doc(db, 'tenants', payment.tenantId), {
        subscriptionStatus: 'active',
        planId: payment.planId,
        billingCycle: payment.billingCycle,
        subscriptionExpiresAt: newExpiresAt,
        updatedAt: now,
      });
    }
    batch.set(doc(db, 'platformAuditLogs', logId), {
      id: logId,
      tenantId: payment.tenantId,
      tenantName: payment.tenantName,
      adminEmail,
      action: 'Registro de pago manual',
      reason: `Pago ${payment.status} ($${payment.amountArs} ARS) - ${payment.method}`,
      createdAt: now,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'subscriptionPayments');
  }
}

// ===== TENANT COLLECTIONS (BOUNDED QUERIES) =====
export async function fetchLocations(tenantId: string): Promise<PhysicalLocation[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'locations'), orderBy('code'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PhysicalLocation);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/locations`);
  }
}

export async function saveLocation(tenantId: string, loc: PhysicalLocation): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'locations', loc.id), stripUndefined({ ...loc, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/locations/${loc.id}`);
  }
}

export async function deleteLocation(tenantId: string, locationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'locations', locationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tenants/${tenantId}/locations/${locationId}`);
  }
}

export async function fetchProducts(tenantId: string, maxItems = 250): Promise<Product[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'products'), orderBy('name'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/products`);
  }
}

export async function saveProduct(tenantId: string, product: Product): Promise<void> {
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'products', product.id),
      stripUndefined({
        ...product,
        tenantId,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/products/${product.id}`);
  }
}

export async function deleteProduct(tenantId: string, productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tenants/${tenantId}/products/${productId}`);
  }
}

export async function bulkUpdatePrices(
  tenantId: string,
  updates: { id: string; salePrice: number; profitMargin?: number }[]
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const chunkSize = 400;
    for (let i = 0; i < updates.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const item of updates.slice(i, i + chunkSize)) {
        batch.update(doc(db, 'tenants', tenantId, 'products', item.id), {
          salePrice: item.salePrice,
          ...(item.profitMargin !== undefined ? { profitMargin: item.profitMargin } : {}),
          updatedAt: now,
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/products`);
  }
}

export async function fetchInventoryMovements(tenantId: string, maxItems = 120): Promise<InventoryMovement[]> {
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'inventoryMovements'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as InventoryMovement);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/inventoryMovements`);
  }
}

export async function applyStockMovement(params: {
  tenantId: string;
  productId: string;
  type: InventoryMovementType;
  quantity: number;
  reason: string;
  userUid: string;
  userName: string;
  branchId?: string;
}): Promise<{ prevStock: number; nextStock: number }> {
  const prodRef = doc(db, 'tenants', params.tenantId, 'products', params.productId);
  const movId = makeId('mov');
  const movRef = doc(db, 'tenants', params.tenantId, 'inventoryMovements', movId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(prodRef);
      if (!snap.exists()) throw new Error('Producto no encontrado.');
      const prod = snap.data() as Product;
      if (prod.itemType === 'service') throw new Error('Los servicios no manejan stock.');
      const prevStock = Number(prod.stock || 0);
      const nextStock = Math.max(0, Number((prevStock + params.quantity).toFixed(3)));
      const now = new Date().toISOString();

      tx.update(prodRef, { stock: nextStock, updatedAt: now });
      tx.set(movRef, {
        id: movId,
        tenantId: params.tenantId,
        productId: prod.id,
        productName: prod.name,
        internalCode: prod.internalCode,
        type: params.type,
        quantity: params.quantity,
        prevStock,
        nextStock,
        reason: params.reason || 'Ajuste de stock',
        branchId: params.branchId || prod.branchId || 'branch-main',
        userUid: params.userUid,
        userName: params.userName,
        createdAt: now,
      });
      return { prevStock, nextStock };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/inventoryMovements`);
  }
}

// ===== BRANCHES & CASH REGISTERS =====
export async function fetchBranches(tenantId: string): Promise<Branch[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'branches'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Branch);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/branches`);
  }
}

export async function saveBranch(tenantId: string, branch: Branch): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'branches', branch.id), stripUndefined({ ...branch, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/branches/${branch.id}`);
  }
}

export async function fetchCashRegisters(tenantId: string): Promise<CashRegister[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'cashRegisters'), orderBy('createdAt'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CashRegister);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/cashRegisters`);
  }
}

export async function saveCashRegister(tenantId: string, reg: CashRegister): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'cashRegisters', reg.id), stripUndefined({ ...reg, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/cashRegisters/${reg.id}`);
  }
}

export async function updateDisplaySnapshot(
  tenantId: string,
  registerId: string,
  snapshot: DisplaySnapshot
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tenants', tenantId, 'cashRegisters', registerId), {
      displaySnapshot: stripUndefined(snapshot),
    });
  } catch (err) {
    // Non-blocking customer display sync warning
    console.warn('Display sync skipped:', err);
  }
}

export async function fetchCashSessions(tenantId: string, maxItems = 50): Promise<CashSession[]> {
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'cashSessions'),
      orderBy('openedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CashSession);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/cashSessions`);
  }
}

export async function openCashSession(params: {
  tenantId: string;
  register: CashRegister;
  initialCash: number;
  userUid: string;
  userName: string;
}): Promise<CashSession> {
  const sessionId = makeId('csess');
  const now = new Date().toISOString();
  const session: CashSession = {
    id: sessionId,
    tenantId: params.tenantId,
    registerId: params.register.id,
    registerName: params.register.name,
    branchId: params.register.branchId,
    openedByUid: params.userUid,
    openedByName: params.userName,
    openedAt: now,
    status: 'open',
    initialCash: params.initialCash,
    totalSales: 0,
    totalCashSales: 0,
    totalTransferSales: 0,
    totalCardSales: 0,
    totalMpSales: 0,
    totalCreditSales: 0,
    totalOtherSales: 0,
    totalIncome: 0,
    totalExpense: 0,
    expectedCash: params.initialCash,
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tenants', params.tenantId, 'cashSessions', sessionId), session);
    batch.update(doc(db, 'tenants', params.tenantId, 'cashRegisters', params.register.id), {
      status: 'open',
      activeSessionId: sessionId,
      assignedEmployeeName: params.userName,
      currentBalance: params.initialCash,
    });
    await batch.commit();
    return session;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/cashSessions`);
  }
}

export async function addCashMovement(params: {
  tenantId: string;
  registerId: string;
  sessionId: string;
  type: CashMovement['type'];
  amount: number;
  description: string;
  userUid: string;
  userName: string;
}): Promise<void> {
  const id = makeId('cmov');
  const now = new Date().toISOString();
  const sessRef = doc(db, 'tenants', params.tenantId, 'cashSessions', params.sessionId);
  const regRef = doc(db, 'tenants', params.tenantId, 'cashRegisters', params.registerId);
  const movRef = doc(db, 'tenants', params.tenantId, 'cashMovements', id);

  try {
    await runTransaction(db, async (tx) => {
      const sessSnap = await tx.get(sessRef);
      if (!sessSnap.exists()) throw new Error('Sesión de caja no encontrada.');
      const sess = sessSnap.data() as CashSession;
      const isIncome = params.type === 'income';
      const totalIncome = Number(sess.totalIncome || 0) + (isIncome ? params.amount : 0);
      const totalExpense = Number(sess.totalExpense || 0) + (!isIncome ? params.amount : 0);
      const expectedCash = Number((sess.initialCash + sess.totalCashSales + totalIncome - totalExpense).toFixed(2));

      tx.set(movRef, {
        id,
        tenantId: params.tenantId,
        registerId: params.registerId,
        sessionId: params.sessionId,
        type: params.type,
        amount: params.amount,
        description: params.description,
        userUid: params.userUid,
        userName: params.userName,
        createdAt: now,
      });
      tx.update(sessRef, { totalIncome, totalExpense, expectedCash });
      tx.update(regRef, { currentBalance: expectedCash });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/cashMovements`);
  }
}

export async function fetchCashMovements(tenantId: string, sessionId?: string): Promise<CashMovement[]> {
  try {
    const col = collection(db, 'tenants', tenantId, 'cashMovements');
    const q = sessionId
      ? query(col, where('sessionId', '==', sessionId), limit(100))
      : query(col, orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CashMovement);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/cashMovements`);
  }
}

export async function closeCashSession(params: {
  tenantId: string;
  session: CashSession;
  declaredCash: number;
  notes?: string;
  userUid: string;
  userName: string;
}): Promise<CashSession> {
  const now = new Date().toISOString();
  const difference = Number((params.declaredCash - params.session.expectedCash).toFixed(2));
  const updated: CashSession = {
    ...params.session,
    status: 'closed',
    closedAt: now,
    closedByUid: params.userUid,
    closedByName: params.userName,
    declaredCash: params.declaredCash,
    difference,
    notes: params.notes || '',
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'tenants', params.tenantId, 'cashSessions', params.session.id), {
      status: 'closed',
      closedAt: now,
      closedByUid: params.userUid,
      closedByName: params.userName,
      declaredCash: params.declaredCash,
      difference,
      notes: params.notes || '',
    });
    batch.update(doc(db, 'tenants', params.tenantId, 'cashRegisters', params.session.registerId), {
      status: 'closed',
      activeSessionId: '',
      currentBalance: params.declaredCash,
    });
    await batch.commit();
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tenants/${params.tenantId}/cashSessions`);
  }
}

// ===== TRANSACTIONAL SALES =====
export async function completeSaleTransaction(params: {
  tenantId: string;
  register: CashRegister;
  sellerUid: string;
  sellerName: string;
  customer?: Customer | null;
  items: SaleItem[];
  subtotal: number;
  generalDiscountPercent: number;
  discountAmount: number;
  total: number;
  payments: SalePayment[];
  paidAmount: number;
  changeAmount: number;
  fiscalType: 'internal_ticket' | 'arca_pending';
  notes?: string;
}): Promise<Sale> {
  const saleId = makeId('sale');
  const saleNumber = `V-${String(Date.now()).slice(-6)}`;
  const now = new Date().toISOString();

  const estimatedCost = params.items.reduce((acc, i) => acc + i.costPrice * i.quantity, 0);
  const estimatedProfit = Number((params.total - estimatedCost).toFixed(2));

  const sale: Sale = {
    id: saleId,
    tenantId: params.tenantId,
    saleNumber,
    registerId: params.register.id,
    registerName: params.register.name,
    sessionId: params.register.activeSessionId || '',
    branchId: params.register.branchId || 'branch-main',
    sellerUid: params.sellerUid,
    sellerName: params.sellerName,
    customerId: params.customer?.id || '',
    customerName: params.customer
      ? `${params.customer.firstName} ${params.customer.lastName || ''}`.trim()
      : 'Consumidor Final',
    items: params.items,
    subtotal: Number(params.subtotal.toFixed(2)),
    generalDiscountPercent: params.generalDiscountPercent,
    discountAmount: Number(params.discountAmount.toFixed(2)),
    total: Number(params.total.toFixed(2)),
    estimatedCost: Number(estimatedCost.toFixed(2)),
    estimatedProfit,
    payments: params.payments,
    paidAmount: Number(params.paidAmount.toFixed(2)),
    changeAmount: Number(params.changeAmount.toFixed(2)),
    fiscalType: params.fiscalType,
    status: 'completed',
    notes: params.notes || '',
    createdAt: now,
  };

  try {
    await runTransaction(db, async (tx) => {
      // 1. Read all product docs first (Firestore transaction rule: all reads before writes)
      const productItems = params.items.filter((i) => i.itemType === 'product');
      const productSnaps = new Map<string, Product>();
      for (const item of productItems) {
        if (!productSnaps.has(item.productId)) {
          const ref = doc(db, 'tenants', params.tenantId, 'products', item.productId);
          const snap = await tx.get(ref);
          if (snap.exists()) {
            productSnaps.set(item.productId, snap.data() as Product);
          }
        }
      }

      // Check active cash session if open
      let sessionData: CashSession | null = null;
      if (params.register.activeSessionId) {
        const sessRef = doc(db, 'tenants', params.tenantId, 'cashSessions', params.register.activeSessionId);
        const sessSnap = await tx.get(sessRef);
        if (sessSnap.exists() && sessSnap.data().status === 'open') {
          sessionData = sessSnap.data() as CashSession;
        }
      }

      // Check customer if using Cuenta corriente
      const creditPaid = params.payments
        .filter((p) => p.method === 'Cuenta corriente')
        .reduce((acc, p) => acc + p.amount, 0);
      let customerData: Customer | null = null;
      if (params.customer?.id) {
        const custRef = doc(db, 'tenants', params.tenantId, 'customers', params.customer.id);
        const custSnap = await tx.get(custRef);
        if (custSnap.exists()) {
          customerData = custSnap.data() as Customer;
        }
      }

      // 2. Writes: decrement product stock & log inventory movement
      for (const item of productItems) {
        const current = productSnaps.get(item.productId);
        if (!current) continue;
        const prevStock = Number(current.stock || 0);
        const nextStock = Number((prevStock - item.quantity).toFixed(3));
        const prodRef = doc(db, 'tenants', params.tenantId, 'products', item.productId);
        tx.update(prodRef, { stock: Math.max(0, nextStock), updatedAt: now });
        productSnaps.set(item.productId, { ...current, stock: Math.max(0, nextStock) });

        const movId = makeId('mov');
        tx.set(doc(db, 'tenants', params.tenantId, 'inventoryMovements', movId), {
          id: movId,
          tenantId: params.tenantId,
          productId: item.productId,
          productName: item.name,
          internalCode: item.internalCode,
          type: 'sale',
          quantity: -item.quantity,
          prevStock,
          nextStock: Math.max(0, nextStock),
          reason: `Venta ${saleNumber} (${params.register.name})`,
          branchId: sale.branchId,
          userUid: params.sellerUid,
          userName: params.sellerName,
          createdAt: now,
        });
      }

      // 3. Update active cash session
      if (sessionData) {
        let cashAdd = 0;
        let transferAdd = 0;
        let cardAdd = 0;
        let mpAdd = 0;
        let creditAdd = 0;
        let otherAdd = 0;
        for (const p of params.payments) {
          if (p.method === 'Efectivo') cashAdd += p.amount;
          else if (p.method === 'Transferencia') transferAdd += p.amount;
          else if (p.method === 'Mercado Pago') mpAdd += p.amount;
          else if (p.method.includes('Tarjeta')) cardAdd += p.amount;
          else if (p.method === 'Cuenta corriente') creditAdd += p.amount;
          else otherAdd += p.amount;
        }
        // Net cash added after change returned
        const netCashAdd = Math.max(0, cashAdd - params.changeAmount);
        const totalSales = Number((sessionData.totalSales + params.total).toFixed(2));
        const totalCashSales = Number((sessionData.totalCashSales + netCashAdd).toFixed(2));
        const expectedCash = Number(
          (sessionData.initialCash + totalCashSales + sessionData.totalIncome - sessionData.totalExpense).toFixed(2)
        );
        tx.update(doc(db, 'tenants', params.tenantId, 'cashSessions', sessionData.id), {
          totalSales,
          totalCashSales,
          totalTransferSales: Number((sessionData.totalTransferSales + transferAdd).toFixed(2)),
          totalCardSales: Number((sessionData.totalCardSales + cardAdd).toFixed(2)),
          totalMpSales: Number((sessionData.totalMpSales + mpAdd).toFixed(2)),
          totalCreditSales: Number((sessionData.totalCreditSales + creditAdd).toFixed(2)),
          totalOtherSales: Number((sessionData.totalOtherSales + otherAdd).toFixed(2)),
          expectedCash,
        });
        tx.update(doc(db, 'tenants', params.tenantId, 'cashRegisters', params.register.id), {
          currentBalance: expectedCash,
          displaySnapshot: {
            status: 'paid',
            items: params.items.map((i) => ({
              name: i.name,
              quantity: i.quantity,
              unit: i.unit,
              unitPrice: i.unitPrice,
              discount: i.discountPercent,
              subtotal: i.subtotal,
            })),
            subtotal: params.subtotal,
            discountTotal: params.discountAmount,
            total: params.total,
            paymentSummary: params.payments.map((p) => p.method).join(' + '),
            changeAmount: params.changeAmount,
            updatedAt: now,
          },
        });
      }

      // 4. Update customer debt / purchase history
      if (customerData) {
        tx.update(doc(db, 'tenants', params.tenantId, 'customers', customerData.id), {
          currentDebt: Number((customerData.currentDebt + creditPaid).toFixed(2)),
          totalPurchases: Number((customerData.totalPurchases + params.total).toFixed(2)),
          updatedAt: now,
        });
      }

      // 5. Save immutable sale document
      tx.set(doc(db, 'tenants', params.tenantId, 'sales', saleId), sale);
    });
    return sale;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/sales`);
  }
}

export async function fetchSales(tenantId: string, maxItems = 150): Promise<Sale[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'sales'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Sale);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/sales`);
  }
}

export async function cancelSaleWithCompensation(params: {
  tenantId: string;
  sale: Sale;
  reason: string;
  userUid: string;
  userName: string;
}): Promise<void> {
  const now = new Date().toISOString();
  try {
    await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'tenants', params.tenantId, 'sales', params.sale.id);
      const snap = await tx.get(saleRef);
      if (!snap.exists() || snap.data().status !== 'completed') {
        throw new Error('La venta no puede anularse.');
      }
      const productItems = params.sale.items.filter((i) => i.itemType === 'product');
      const prodSnaps = new Map<string, Product>();
      for (const item of productItems) {
        const ref = doc(db, 'tenants', params.tenantId, 'products', item.productId);
        const pSnap = await tx.get(ref);
        if (pSnap.exists()) prodSnaps.set(item.productId, pSnap.data() as Product);
      }
      tx.update(saleRef, {
        status: 'cancelled',
        cancelReason: params.reason || 'Anulación con devolución de stock',
        cancelledAt: now,
        cancelledBy: params.userName,
      });
      for (const item of productItems) {
        const cur = prodSnaps.get(item.productId);
        if (!cur) continue;
        const prevStock = Number(cur.stock || 0);
        const nextStock = Number((prevStock + item.quantity).toFixed(3));
        tx.update(doc(db, 'tenants', params.tenantId, 'products', item.productId), {
          stock: nextStock,
          updatedAt: now,
        });
        const movId = makeId('mov');
        tx.set(doc(db, 'tenants', params.tenantId, 'inventoryMovements', movId), {
          id: movId,
          tenantId: params.tenantId,
          productId: item.productId,
          productName: item.name,
          internalCode: item.internalCode,
          type: 'sale_cancel',
          quantity: item.quantity,
          prevStock,
          nextStock,
          reason: `Anulación ${params.sale.saleNumber}: ${params.reason}`,
          userUid: params.userUid,
          userName: params.userName,
          createdAt: now,
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tenants/${params.tenantId}/sales/${params.sale.id}`);
  }
}

// ===== CUSTOMERS =====
export async function fetchCustomers(tenantId: string, maxItems = 150): Promise<Customer[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'customers'), orderBy('firstName'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Customer);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/customers`);
  }
}

export async function saveCustomer(tenantId: string, customer: Customer): Promise<void> {
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'customers', customer.id),
      stripUndefined({
        ...customer,
        tenantId,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/customers/${customer.id}`);
  }
}

export async function registerCustomerPayment(params: {
  tenantId: string;
  customer: Customer;
  amount: number;
  method: string;
  notes?: string;
  userUid: string;
  userName: string;
}): Promise<void> {
  const id = makeId('cpay');
  const now = new Date().toISOString();
  const custRef = doc(db, 'tenants', params.tenantId, 'customers', params.customer.id);
  const payRef = doc(db, 'tenants', params.tenantId, 'customerPayments', id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(custRef);
      if (!snap.exists()) throw new Error('Cliente no encontrado.');
      const c = snap.data() as Customer;
      const newDebt = c.currentDebt - params.amount;
      const currentDebt = newDebt > 0 ? Number(newDebt.toFixed(2)) : 0;
      const creditBalance = newDebt < 0 ? Number((c.creditBalance + Math.abs(newDebt)).toFixed(2)) : c.creditBalance;

      tx.update(custRef, { currentDebt, creditBalance, updatedAt: now });
      tx.set(payRef, {
        id,
        tenantId: params.tenantId,
        customerId: c.id,
        customerName: `${c.firstName} ${c.lastName || ''}`.trim(),
        amount: params.amount,
        method: params.method,
        notes: params.notes || '',
        userUid: params.userUid,
        userName: params.userName,
        createdAt: now,
      } as CustomerPayment);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/customerPayments`);
  }
}

export async function fetchCustomerPayments(tenantId: string, customerId?: string): Promise<CustomerPayment[]> {
  try {
    const col = collection(db, 'tenants', tenantId, 'customerPayments');
    const q = customerId
      ? query(col, where('customerId', '==', customerId), limit(60))
      : query(col, orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomerPayment);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/customerPayments`);
  }
}

// ===== SUPPLIERS & PURCHASES =====
export async function fetchSuppliers(tenantId: string): Promise<Supplier[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'suppliers'), orderBy('company'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Supplier);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/suppliers`);
  }
}

export async function saveSupplier(tenantId: string, supplier: Supplier): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'suppliers', supplier.id), stripUndefined({ ...supplier, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/suppliers/${supplier.id}`);
  }
}

export async function fetchPurchases(tenantId: string): Promise<Purchase[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'purchases'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Purchase);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/purchases`);
  }
}

export async function confirmPurchaseTransaction(params: {
  tenantId: string;
  purchase: Omit<Purchase, 'id' | 'createdAt' | 'tenantId'>;
}): Promise<Purchase> {
  const id = makeId('pur');
  const now = new Date().toISOString();
  const full: Purchase = { ...params.purchase, id, tenantId: params.tenantId, createdAt: now };

  try {
    await runTransaction(db, async (tx) => {
      const snaps = new Map<string, Product>();
      for (const item of full.items) {
        const pSnap = await tx.get(doc(db, 'tenants', params.tenantId, 'products', item.productId));
        if (pSnap.exists()) snaps.set(item.productId, pSnap.data() as Product);
      }

      for (const item of full.items) {
        const p = snaps.get(item.productId);
        if (!p) continue;
        const prevStock = Number(p.stock || 0);
        const nextStock = Number((prevStock + item.quantity).toFixed(3));
        const patch: Partial<Product> = {
          stock: nextStock,
          costPrice: item.unitCost,
          updatedAt: now,
        };
        if (item.newSalePrice && item.newSalePrice > 0) {
          patch.salePrice = item.newSalePrice;
        }
        tx.update(doc(db, 'tenants', params.tenantId, 'products', item.productId), patch);

        const movId = makeId('mov');
        tx.set(doc(db, 'tenants', params.tenantId, 'inventoryMovements', movId), {
          id: movId,
          tenantId: params.tenantId,
          productId: item.productId,
          productName: item.productName,
          internalCode: p.internalCode,
          type: 'purchase',
          quantity: item.quantity,
          prevStock,
          nextStock,
          reason: `Compra ${full.invoiceNumber} — ${full.supplierName}`,
          userUid: full.userUid,
          userName: full.userName,
          createdAt: now,
        });
      }

      tx.set(doc(db, 'tenants', params.tenantId, 'purchases', id), stripUndefined(full));
    });
    return full;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${params.tenantId}/purchases`);
  }
}

// ===== QUOTATIONS =====
export async function fetchQuotations(tenantId: string): Promise<Quotation[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'quotations'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Quotation);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/quotations`);
  }
}

export async function saveQuotation(tenantId: string, quotation: Quotation): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'quotations', quotation.id), stripUndefined({ ...quotation, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/quotations/${quotation.id}`);
  }
}

// ===== EMPLOYEES & PRICE LISTS =====
export async function fetchEmployees(tenantId: string): Promise<Employee[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'employees'), orderBy('fullName'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Employee);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/employees`);
  }
}

export async function saveEmployee(tenantId: string, emp: Employee): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'employees', emp.id), stripUndefined({ ...emp, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/employees/${emp.id}`);
  }
}

export async function deleteEmployee(tenantId: string, employeeId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'employees', employeeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tenants/${tenantId}/employees/${employeeId}`);
  }
}

export async function fetchPriceLists(tenantId: string): Promise<PriceList[]> {
  try {
    const q = query(collection(db, 'tenants', tenantId, 'priceLists'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PriceList);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `tenants/${tenantId}/priceLists`);
  }
}

export async function savePriceList(tenantId: string, list: PriceList): Promise<void> {
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'priceLists', list.id), stripUndefined({ ...list, tenantId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${tenantId}/priceLists/${list.id}`);
  }
}

export async function writeTenantAuditLog(
  tenantId: string,
  entry: Omit<AuditLog, 'id' | 'tenantId' | 'createdAt'>
): Promise<void> {
  const id = makeId('aud');
  try {
    await setDoc(
      doc(db, 'tenants', tenantId, 'auditLogs', id),
      stripUndefined({
        ...entry,
        id,
        tenantId,
        createdAt: new Date().toISOString(),
      })
    );
  } catch {
    // non-fatal
  }
}
