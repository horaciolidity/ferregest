-- FerreGest — Esquema relacional de referencia para PostgreSQL / Supabase
-- Incluye aislamiento multi-tenant mediante tenant_id, índices optimizados y tipos precisos.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  price_ars NUMERIC(12,2) NOT NULL CHECK (price_ars >= 0),
  bonus_months INT NOT NULL DEFAULT 0,
  trial_days INT NOT NULL DEFAULT 14,
  max_branches INT NOT NULL DEFAULT 2,
  max_registers INT NOT NULL DEFAULT 3,
  max_employees INT NOT NULL DEFAULT 10,
  promo_label TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_uid UUID NOT NULL,
  name TEXT NOT NULL,
  legal_name TEXT,
  cuit TEXT,
  address TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  logo_url TEXT,
  currency TEXT NOT NULL DEFAULT 'ARS',
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 21.00,
  ticket_footer TEXT,
  printer_paper_size TEXT NOT NULL DEFAULT '80mm',
  arca_point_of_sale TEXT,
  arca_condition TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'trial' CHECK (subscription_status IN ('trial','active','expired','cancelled','suspended')),
  plan_id TEXT REFERENCES subscription_plans(id),
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  bonus_months INT NOT NULL DEFAULT 0,
  subscription_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin','owner','admin','manager','cashier','seller','warehouse')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('deposito','pasillo','estanteria','cajon','bandeja','compartimento','sector')),
  zone TEXT,
  aisle TEXT,
  shelf TEXT,
  drawer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('product','service')),
  name TEXT NOT NULL,
  description TEXT,
  internal_code TEXT NOT NULL,
  barcode TEXT,
  sku TEXT,
  category TEXT,
  brand TEXT,
  cost_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  sale_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 21.00,
  stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  min_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  max_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'Unidad',
  conversion_factor NUMERIC(12,3) NOT NULL DEFAULT 1,
  primary_location_code TEXT,
  warehouse_location_code TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  movement_type TEXT NOT NULL,
  quantity NUMERIC(14,3) NOT NULL,
  prev_stock NUMERIC(14,3) NOT NULL,
  next_stock NUMERIC(14,3) NOT NULL,
  reason TEXT,
  user_uid UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cash_registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES branches(id),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'closed' CHECK (status IN ('open','closed')),
  current_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cash_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  register_id UUID NOT NULL REFERENCES cash_registers(id),
  opened_by UUID,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'open',
  initial_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  expected_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  declared_cash NUMERIC(12,2),
  difference NUMERIC(12,2)
);

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT,
  business_name TEXT,
  cuit TEXT,
  whatsapp TEXT,
  credit_limit NUMERIC(12,2) NOT NULL DEFAULT 0,
  current_debt NUMERIC(12,2) NOT NULL DEFAULT 0,
  credit_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  sale_number TEXT NOT NULL,
  register_id UUID NOT NULL REFERENCES cash_registers(id),
  session_id UUID REFERENCES cash_sessions(id),
  customer_id UUID REFERENCES customers(id),
  subtotal NUMERIC(12,2) NOT NULL,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','cancelled','suspended')),
  fiscal_type TEXT NOT NULL DEFAULT 'internal_ticket',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  plan_id TEXT REFERENCES subscription_plans(id),
  mp_payment_id TEXT UNIQUE,
  amount_ars NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de rendimiento para miles de productos y búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_products_tenant_name ON products (tenant_id, name);
CREATE INDEX IF NOT EXISTS idx_products_tenant_barcode ON products (tenant_id, barcode);
CREATE INDEX IF NOT EXISTS idx_products_tenant_loc ON products (tenant_id, primary_location_code);
CREATE INDEX IF NOT EXISTS idx_sales_tenant_date ON sales (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inv_mov_tenant_date ON inventory_movements (tenant_id, created_at DESC);

-- Planes iniciales
INSERT INTO subscription_plans (id, name, description, billing_cycle, price_ars, bonus_months, trial_days, max_branches, max_registers, max_employees, promo_label)
VALUES
  ('standard', 'Plan Standard', 'Suscripción mensual completa', 'monthly', 12490, 0, 14, 2, 3, 10, '14 días de prueba gratis'),
  ('annual', 'Plan Anual', 'Pagás 10 meses y recibís 2 bonificados', 'annual', 124900, 2, 14, 5, 8, 25, '2 meses bonificados')
ON CONFLICT (id) DO NOTHING;
