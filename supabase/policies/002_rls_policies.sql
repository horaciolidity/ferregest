-- FerreGest — Políticas Row Level Security (RLS) de referencia para Supabase / PostgreSQL
-- Garantiza aislamiento estricto entre ferreterías.

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_registers ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT tenant_id FROM profiles WHERE id = auth.uid() AND active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'superadmin' AND active = TRUE
  );
$$;

CREATE POLICY tenant_select_own ON tenants
  FOR SELECT USING (id = public.current_tenant_id() OR public.is_superadmin());

CREATE POLICY products_tenant_isolation ON products
  FOR ALL USING (tenant_id = public.current_tenant_id() OR public.is_superadmin())
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.is_superadmin());

CREATE POLICY locations_tenant_isolation ON locations
  FOR ALL USING (tenant_id = public.current_tenant_id() OR public.is_superadmin())
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.is_superadmin());

CREATE POLICY customers_tenant_isolation ON customers
  FOR ALL USING (tenant_id = public.current_tenant_id() OR public.is_superadmin())
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.is_superadmin());

-- Las ventas históricas no se eliminan directamente
CREATE POLICY sales_read_own ON sales
  FOR SELECT USING (tenant_id = public.current_tenant_id() OR public.is_superadmin());

CREATE POLICY sales_insert_own ON sales
  FOR INSERT WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY sales_no_delete ON sales
  FOR DELETE USING (FALSE);

-- Los pagos verificados de suscripción solo pueden ser escritos por el backend (service_role) o Superadmin
CREATE POLICY payments_read_own ON subscription_payments
  FOR SELECT USING (tenant_id = public.current_tenant_id() OR public.is_superadmin());
