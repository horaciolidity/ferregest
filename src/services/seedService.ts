import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Customer, PhysicalLocation, PriceList, Product, Supplier } from '../types';
import { DEFAULT_PLANS } from './firestoreService';

// Strictly called ONLY when a user clicks an explicit button — never automatically on mount
export async function seedInitialHardwareCatalog(tenantId: string): Promise<void> {
  const now = new Date().toISOString();
  const batch = writeBatch(db);

  const locations: PhysicalLocation[] = [
    { id: 'loc-c1', tenantId, code: 'C1', label: 'Cajón Tornillería Fina', type: 'cajon', zone: 'Mostrador', aisle: 'M1', shelf: '1', drawer: '1', colorTag: '#D97706', mapX: 1, mapY: 1, createdAt: now },
    { id: 'loc-c2', tenantId, code: 'C2', label: 'Cajón Tarugos y Arandelas', type: 'cajon', zone: 'Mostrador', aisle: 'M1', shelf: '1', drawer: '2', colorTag: '#D97706', mapX: 2, mapY: 1, createdAt: now },
    { id: 'loc-a01', tenantId, code: 'A-01', label: 'Estantería Cables Eléctricos', type: 'estanteria', zone: 'Salón', aisle: 'A', shelf: '01', colorTag: '#1D4ED8', mapX: 1, mapY: 2, createdAt: now },
    { id: 'loc-b15', tenantId, code: 'B-15', label: 'Herramientas Manuales', type: 'estanteria', zone: 'Salón', aisle: 'B', shelf: '15', colorTag: '#0F766E', mapX: 2, mapY: 2, createdAt: now },
    { id: 'loc-est4', tenantId, code: 'ESTANTE-4', label: 'Pinturas y Selladores', type: 'estanteria', zone: 'Salón', aisle: 'C', shelf: '4', colorTag: '#4338CA', mapX: 3, mapY: 2, createdAt: now },
    { id: 'loc-depa', tenantId, code: 'DEPOSITO-A', label: 'Depósito Mayorista', type: 'deposito', zone: 'Depósito', aisle: 'D1', colorTag: '#475569', mapX: 3, mapY: 1, createdAt: now },
  ];

  const products: Product[] = [
    {
      id: 'prod-torn-8x1',
      tenantId,
      itemType: 'product',
      name: 'Tornillo autoperforante 8x1"',
      description: 'Cabeza hexagonal, cincado, apto chapa y madera.',
      internalCode: 'ART-10001',
      barcode: '7791234560011',
      sku: 'TOR-AUT-8X1',
      category: 'Fijaciones',
      brand: 'Fixer',
      costPrice: 28,
      salePrice: 55,
      profitMargin: 96,
      taxRate: 21,
      stock: 480,
      minStock: 100,
      maxStock: 2000,
      unit: 'Unidad',
      baseUnit: 'Caja',
      conversionFactor: 100,
      primaryLocationCode: 'C1',
      secondaryLocationCodes: ['C2'],
      warehouseLocationCode: 'DEPOSITO-A',
      priceTiers: [{ minQty: 10, price: 48 }, { minQty: 100, price: 40 }],
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-cable-25',
      tenantId,
      itemType: 'product',
      name: 'Cable unipolar 2.5mm normalizado',
      description: 'Cobre electrolítico, antillama IRAM NM 247-3.',
      internalCode: 'ART-10002',
      barcode: '7791234560028',
      sku: 'CAB-UNI-25',
      category: 'Electricidad',
      brand: 'Argenplas',
      costPrice: 680,
      salePrice: 1150,
      profitMargin: 69,
      taxRate: 21,
      stock: 84.5,
      minStock: 20,
      maxStock: 300,
      unit: 'Metro',
      baseUnit: 'Rollo',
      conversionFactor: 100,
      primaryLocationCode: 'A-01',
      warehouseLocationCode: 'DEPOSITO-A',
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-llave-fr',
      tenantId,
      itemType: 'product',
      name: 'Llave francesa ajustable 10"',
      description: 'Acero cromo vanadio, empuñadura ergonómica.',
      internalCode: 'ART-10003',
      barcode: '7791234560035',
      sku: 'HER-LFR-10',
      category: 'Herramientas',
      brand: 'Bremen',
      costPrice: 9200,
      salePrice: 14800,
      profitMargin: 61,
      taxRate: 21,
      stock: 4,
      minStock: 6,
      maxStock: 30,
      unit: 'Unidad',
      primaryLocationCode: 'B-15',
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-sella-sil',
      tenantId,
      itemType: 'product',
      name: 'Silicona neutra transparente 280ml',
      description: 'Sellador antihongos para vidrio, aluminio y sanitarios.',
      internalCode: 'ART-10004',
      barcode: '7791234560042',
      sku: 'QUI-SIL-280',
      category: 'Pinturería y Selladores',
      brand: 'Sika',
      costPrice: 4100,
      salePrice: 6900,
      profitMargin: 68,
      taxRate: 21,
      stock: 19,
      minStock: 8,
      maxStock: 60,
      unit: 'Unidad',
      primaryLocationCode: 'ESTANTE-4',
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-disco-corte',
      tenantId,
      itemType: 'product',
      name: 'Disco de corte fino 115mm inox',
      description: 'Corte extra fino para amoladora angular.',
      internalCode: 'ART-10005',
      barcode: '7791234560059',
      sku: 'ABR-DCF-115',
      category: 'Abrasivos',
      brand: 'Tyrolit',
      costPrice: 950,
      salePrice: 1650,
      profitMargin: 74,
      taxRate: 21,
      stock: 0,
      minStock: 25,
      maxStock: 200,
      unit: 'Unidad',
      primaryLocationCode: 'B-15',
      secondaryLocationCodes: ['DEPOSITO-A'],
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-duplicado-llave',
      tenantId,
      itemType: 'service',
      name: 'Duplicado de llave común',
      description: 'Copia en el acto de llave Yale o paleta.',
      internalCode: 'SRV-20001',
      category: 'Servicios',
      costPrice: 600,
      salePrice: 2800,
      taxRate: 21,
      stock: 0,
      minStock: 0,
      maxStock: 0,
      unit: 'Unidad',
      durationMinutes: 10,
      primaryLocationCode: 'C1',
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const customer: Customer = {
    id: 'cust-obra-sur',
    tenantId,
    firstName: 'Martín',
    lastName: 'Gómez',
    businessName: 'Constructora Del Sur SRL',
    cuit: '30-71523841-9',
    phone: '1155443322',
    whatsapp: '5491155443322',
    email: 'compras@constructoradelsur.example',
    address: 'Av. San Martín 1420',
    notes: 'Cuenta corriente a 30 días',
    creditLimit: 350000,
    currentDebt: 48500,
    creditBalance: 0,
    totalPurchases: 215000,
    createdAt: now,
    updatedAt: now,
  };

  const supplier: Supplier = {
    id: 'sup-distrib-ind',
    tenantId,
    name: 'Laura Méndez',
    company: 'Distribuidora Industrial del Centro',
    cuit: '30-68912455-2',
    phone: '1144228899',
    email: 'ventas@dicentro.example',
    address: 'Ruta 9 Km 42',
    categories: 'Fijaciones, Herramientas, Abrasivos',
    pendingDebt: 0,
    createdAt: now,
  };

  const priceLists: PriceList[] = [
    { id: 'pl-minorista', tenantId, name: 'Minorista', adjustmentPercent: 0, description: 'Precio de mostrador estándar', active: true, createdAt: now },
    { id: 'pl-mayorista', tenantId, name: 'Mayorista', adjustmentPercent: -12, description: 'Descuento 12% para revendedores', active: true, createdAt: now },
    { id: 'pl-constructor', tenantId, name: 'Constructor', adjustmentPercent: -8, description: 'Obras y profesionales matriculados', active: true, createdAt: now },
  ];

  locations.forEach((l) => batch.set(doc(db, 'tenants', tenantId, 'locations', l.id), l));
  products.forEach((p) => batch.set(doc(db, 'tenants', tenantId, 'products', p.id), p));
  batch.set(doc(db, 'tenants', tenantId, 'customers', customer.id), customer);
  batch.set(doc(db, 'tenants', tenantId, 'suppliers', supplier.id), supplier);
  priceLists.forEach((pl) => batch.set(doc(db, 'tenants', tenantId, 'priceLists', pl.id), pl));

  await batch.commit();
}

export async function seedDefaultPlans(): Promise<void> {
  const batch = writeBatch(db);
  for (const plan of DEFAULT_PLANS) {
    batch.set(doc(db, 'plans', plan.id), plan);
  }
  await batch.commit();
}
