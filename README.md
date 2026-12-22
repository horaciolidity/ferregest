# FerreGest — Sistema SaaS Multicomercio para Ferreterías

Sistema completo de gestión comercial, punto de venta (POS), ubicaciones físicas personalizadas, inventario transaccional, multicaja, pantalla cliente, cuentas corrientes, presupuestos, reportes y **modo móvil**.

## Características principales
- **Multicomercio y multisucursal**: Datos completamente aislados por comercio (`tenantId`).
- **Panel Superadmin**: Métricas, gráficos de crecimiento, gestión manual auditada de suscripciones, edición dinámica de planes/precios y registro de pagos.
- **Ubicaciones físicas personalizadas**: Códigos libres (`C1`, `A-01`, `ESTANTE-4`, `DEPOSITO-A`), búsqueda inversa por cajón, mapa visual y etiquetas imprimibles con **código QR**.
- **Productos y servicios**: Unidades decimales (metros, kg, rollo, etc.), factores de conversión, actualización masiva con vista previa e importación/exportación CSV.
- **POS rápido y móvil**: Búsqueda por nombre, código, barras o ubicación, pagos mixtos divididos, cálculo de vuelto, ventas suspendidas e impresión térmica de ticket interno.
- **Multicaja y seguridad**: Alta de nuevas cajas protegida por clave maestra verificada en el backend (`scrypt`), aperturas, ingresos/egresos y arqueos.
- **Pantalla cliente en tiempo real**: Sincronizada por caja sin exponer costos ni ganancias.
- **Clientes, proveedores, presupuestos y reportes**: Cuentas corrientes con resumen por WhatsApp, compras que actualizan stock/costos, presupuestos convertibles en venta y reportes con gráficos y exportación CSV.
- **Preparación Mercado Pago y ARCA**: Endpoints de servidor seguros (`/api/payments/*`) con verificación de firma HMAC, idempotencia y consulta directa a la API de Mercado Pago. Datos fiscales ARCA configurables por comercio.
- **Tutorial interactivo de 10 pasos**, centro de ayuda y tema claro/oscuro.

## Base de datos y despliegue
- En esta instancia la aplicación opera en vivo conectada a **Firebase Firestore** (reglas de aislamiento multi-tenant en `firestore.rules` y blueprint en `firebase-blueprint.json`) y **Firebase Auth**.
- Como referencia adicional para migración o despliegue en **PostgreSQL / Supabase**, se incluyen los scripts en:
  - `supabase/migrations/001_initial_schema.sql`
  - `supabase/policies/002_rls_policies.sql`

## Variables de entorno (`.env.example`)
Copiá `.env.example` y configurá las variables privadas únicamente en el servidor (nunca con prefijo `VITE_`):
- `MP_ACCESS_TOKEN`: Token privado de tu cuenta de Mercado Pago.
- `MP_WEBHOOK_SECRET`: Clave secreta para validar firmas HMAC de webhooks.
- `REGISTER_ADMIN_PIN`: Clave maestra opcional para autorizar nuevas cajas (si no se define, la app ofrece configurarla y cifrarla con `scrypt` en el primer uso).
- `APP_URL`: URL pública de la aplicación para `notification_url` y `back_urls`.

## Comandos
- Desarrollo: `npm run dev`
- Compilación producción: `npm run build`
- Validación TypeScript: `npm run lint`
