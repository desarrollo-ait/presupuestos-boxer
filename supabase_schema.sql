-- =============================================
-- Schema para Presupuestos Boxer - Supabase
-- Versión 2: estructura con módulos, métodos de pago,
-- proveedores opciones, cotizaciones y multi-payment
-- =============================================

-- =============================================
-- TABLAS
-- =============================================

-- Usuarios del sistema
CREATE TABLE IF NOT EXISTS usuarios (
  id BIGSERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  nombre TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'usuario' CHECK (role IN ('admin', 'usuario')),
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Planes de suscripción
CREATE TABLE IF NOT EXISTS planes (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  precio_lista NUMERIC(12,2) NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#42A5F5',
  activo BOOLEAN DEFAULT true,
  orden INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Módulos de cada plan (1 plan → N módulos)
CREATE TABLE IF NOT EXISTS plan_modulos (
  id BIGSERIAL PRIMARY KEY,
  plan_id BIGINT NOT NULL REFERENCES planes(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  ponderacion NUMERIC(6,2) DEFAULT 0,
  habilitado_venta BOOLEAN DEFAULT true,
  es_proveedor BOOLEAN DEFAULT false,
  mensual NUMERIC(12,2) DEFAULT 0,
  trimestral NUMERIC(12,2) DEFAULT 0,
  semestral NUMERIC(12,2) DEFAULT 0,
  anual NUMERIC(12,2) DEFAULT 0,
  orden INT DEFAULT 0
);

-- Opciones de proveedores por plan (1 plan → N opciones)
CREATE TABLE IF NOT EXISTS plan_proveedores_opciones (
  id BIGSERIAL PRIMARY KEY,
  plan_id BIGINT NOT NULL REFERENCES planes(id) ON DELETE CASCADE,
  listas INT NOT NULL,
  nombre TEXT NOT NULL,
  mensual NUMERIC(12,2) DEFAULT 0,
  trimestral NUMERIC(12,2) DEFAULT 0,
  semestral NUMERIC(12,2) DEFAULT 0,
  anual NUMERIC(12,2) DEFAULT 0
);

-- Métodos de pago
CREATE TABLE IF NOT EXISTS metodos_pago (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  activo BOOLEAN DEFAULT true,
  cuotas INT DEFAULT 0,
  moneda TEXT DEFAULT 'ARS' CHECK (moneda IN ('ARS', 'USD')),
  con_iva BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Periodos disponibles por método de pago
CREATE TABLE IF NOT EXISTS metodo_pago_periodos (
  id BIGSERIAL PRIMARY KEY,
  metodo_pago_id BIGINT NOT NULL REFERENCES metodos_pago(id) ON DELETE CASCADE,
  periodo TEXT NOT NULL CHECK (periodo IN ('mensual', 'trimestral', 'semestral', 'anual')),
  disponible BOOLEAN DEFAULT true,
  porcentaje NUMERIC(6,2) DEFAULT 0,
  UNIQUE (metodo_pago_id, periodo)
);

-- Descuentos
CREATE TABLE IF NOT EXISTS descuentos (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  porcentaje NUMERIC(5,2) NOT NULL DEFAULT 0,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Datos de la empresa
CREATE TABLE IF NOT EXISTS empresa (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT DEFAULT 'Boxer Gestión',
  cuit TEXT DEFAULT '',
  direccion TEXT DEFAULT '',
  telefono TEXT DEFAULT '',
  email TEXT DEFAULT '',
  logo TEXT DEFAULT '',
  cotizacion_dolar NUMERIC(12,2) DEFAULT 1200,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Presupuestos
CREATE TABLE IF NOT EXISTS presupuestos (
  id BIGSERIAL PRIMARY KEY,
  numero SERIAL,
  -- Plan principal
  plan_id BIGINT REFERENCES planes(id) ON DELETE SET NULL,
  plan_nombre TEXT NOT NULL DEFAULT '',
  plan_periodo TEXT NOT NULL DEFAULT 'mensual',
  -- Módulos seleccionados (JSONB: [{nombre, precio}])
  modulos JSONB DEFAULT '[]'::jsonb,
  -- Métodos de pago seleccionados (JSONB: [{id, nombre, porcentaje, total}])
  metodos_pago JSONB DEFAULT '[]'::jsonb,
  -- Descuento
  descuento_id BIGINT REFERENCES descuentos(id) ON DELETE SET NULL,
  descuento_nombre TEXT,
  descuento_porcentaje NUMERIC(5,2) DEFAULT 0,
  descuento_monto NUMERIC(12,2) DEFAULT 0,
  -- Totales (en USD)
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  cotizacion_dolar NUMERIC(12,2) DEFAULT 1200,
  total_ars NUMERIC(14,2) DEFAULT 0,
  -- Cliente
  cliente_nombre TEXT DEFAULT '',
  cliente_empresa TEXT DEFAULT '',
  cliente_email TEXT DEFAULT '',
  cliente_telefono TEXT DEFAULT '',
  cliente_notas TEXT DEFAULT '',
  -- Cotizaciones (variantes guardadas, JSONB array)
  cotizaciones JSONB DEFAULT '[]'::jsonb,
  -- Meta
  estado TEXT DEFAULT 'borrador',
  creado_por_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_por_nombre TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- DATOS INICIALES
-- =============================================

-- Usuarios
INSERT INTO usuarios (username, password_hash, nombre, role)
VALUES ('admin', 'admin123', 'Administrador', 'admin')
ON CONFLICT (username) DO NOTHING;

INSERT INTO usuarios (username, password_hash, nombre, role)
VALUES ('usuario', 'usuario123', 'Vendedor', 'usuario')
ON CONFLICT (username) DO NOTHING;

-- Empresa
INSERT INTO empresa (nombre, cotizacion_dolar) VALUES ('Boxer Gestión', 1200)
ON CONFLICT DO NOTHING;

-- Descuentos
INSERT INTO descuentos (nombre, porcentaje, activo) VALUES
('Referido', 10, true),
('Promoción especial', 15, true)
ON CONFLICT DO NOTHING;

-- =============================================
-- Métodos de pago + periodos
-- =============================================

INSERT INTO metodos_pago (id, nombre, activo) VALUES
(1, 'Contado', true),
(2, '3 cuotas tarjeta de crédito', true),
(3, '3 cuotas echeq', true),
(4, '6 cuotas echeq', true),
(5, 'Contado Stripe', true)
ON CONFLICT DO NOTHING;

-- Contado
INSERT INTO metodo_pago_periodos (metodo_pago_id, periodo, disponible, porcentaje) VALUES
(1, 'mensual', true, -15), (1, 'trimestral', true, -15), (1, 'semestral', true, -10), (1, 'anual', true, -10)
ON CONFLICT (metodo_pago_id, periodo) DO NOTHING;

-- 3 cuotas TC
INSERT INTO metodo_pago_periodos (metodo_pago_id, periodo, disponible, porcentaje) VALUES
(2, 'mensual', false, 0), (2, 'trimestral', true, 0), (2, 'semestral', true, 0), (2, 'anual', true, -5)
ON CONFLICT (metodo_pago_id, periodo) DO NOTHING;

-- 3 cuotas echeq
INSERT INTO metodo_pago_periodos (metodo_pago_id, periodo, disponible, porcentaje) VALUES
(3, 'mensual', false, 0), (3, 'trimestral', true, 0), (3, 'semestral', true, -5), (3, 'anual', true, -5)
ON CONFLICT (metodo_pago_id, periodo) DO NOTHING;

-- 6 cuotas echeq
INSERT INTO metodo_pago_periodos (metodo_pago_id, periodo, disponible, porcentaje) VALUES
(4, 'mensual', false, 0), (4, 'trimestral', false, 0), (4, 'semestral', true, 5), (4, 'anual', true, 5)
ON CONFLICT (metodo_pago_id, periodo) DO NOTHING;

-- Contado Stripe
INSERT INTO metodo_pago_periodos (metodo_pago_id, periodo, disponible, porcentaje) VALUES
(5, 'mensual', false, 0), (5, 'trimestral', false, 0), (5, 'semestral', true, -20), (5, 'anual', false, 0)
ON CONFLICT (metodo_pago_id, periodo) DO NOTHING;

-- =============================================
-- Plan Común (id=1)
-- =============================================

INSERT INTO planes (id, nombre, descripcion, precio_lista, color, activo, orden) VALUES
(1, 'Plan Común', 'Ideal para emprendedores y pequeños negocios (5 o 10 listas de precios)', 150, '#42A5F5', true, 1)
ON CONFLICT DO NOTHING;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(1, 'Ventas', 10, true, false, 15, 45, 90, 180, 1),
(1, 'Presupuestos', 5, true, false, 8, 23, 45, 90, 2),
(1, 'Cuentas', 10, true, false, 15, 45, 90, 180, 3),
(1, 'Compras', 20, true, false, 30, 90, 180, 360, 4),
(1, 'Proveedores - 5 listas', 15, true, true, 23, 68, 135, 270, 5),
(1, 'Clientes', 20, true, false, 30, 90, 180, 180, 6),
(1, 'Artículos', 10, true, false, 15, 45, 90, 180, 7),
(1, 'Informes', 10, true, false, 15, 45, 90, 180, 8),
(1, 'Mercado Libre', 30, false, false, 0, 0, 0, 0, 9),
(1, 'Ordenes de trabajo', 33, false, false, 0, 0, 0, 0, 10),
(1, 'Mas pedidos', 100, false, false, 0, 0, 0, 0, 11),
(1, 'Tienda Nube', 20, false, false, 0, 0, 0, 0, 12);

INSERT INTO plan_proveedores_opciones (plan_id, listas, nombre, mensual, trimestral, semestral, anual) VALUES
(1, 5, 'Proveedores - 5 listas', 23, 68, 135, 270),
(1, 10, 'Proveedores - 10 listas', 45, 135, 270, 540);

-- =============================================
-- Plan Super (id=2)
-- =============================================

INSERT INTO planes (id, nombre, descripcion, precio_lista, color, activo, orden) VALUES
(2, 'Plan Super', 'Para negocios en crecimiento (20, 30 o 40 listas de precios)', 250, '#66BB6A', true, 2)
ON CONFLICT DO NOTHING;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(2, 'Dashboard', 5, true, false, 13, 38, 75, 150, 1),
(2, 'Capacitaciones', 5, true, false, 13, 38, 75, 150, 2),
(2, 'Ventas', 5, true, false, 13, 38, 75, 150, 3),
(2, 'Presupuestos', 5, true, false, 13, 38, 75, 150, 4),
(2, 'Cuentas', 5, true, false, 13, 38, 75, 150, 5),
(2, 'Compras', 15, true, false, 38, 113, 225, 450, 6),
(2, 'Proveedores - 20 listas', 30, true, true, 38, 113, 225, 450, 7),
(2, 'Clientes', 15, true, false, 38, 113, 113, 450, 8),
(2, 'Artículos', 5, true, false, 13, 38, 75, 150, 9),
(2, 'Pedidos', 10, false, false, 0, 0, 0, 0, 10),
(2, 'Informes', 10, true, false, 25, 75, 150, 300, 11),
(2, 'Servidor en EEUU', 5, true, false, 13, 38, 38, 0, 12),
(2, 'Mercado Libre', 22, false, false, 0, 0, 0, 0, 13),
(2, 'Ordenes de trabajo', 25, false, false, 0, 0, 0, 0, 14),
(2, 'Mas pedidos', 80, false, false, 0, 0, 0, 0, 15),
(2, 'Tienda Nube', 18, false, false, 0, 0, 0, 0, 16);

INSERT INTO plan_proveedores_opciones (plan_id, listas, nombre, mensual, trimestral, semestral, anual) VALUES
(2, 20, 'Proveedores - 20 listas', 38, 113, 225, 450),
(2, 30, 'Proveedores - 30 listas', 56, 169, 338, 675),
(2, 40, 'Proveedores - 40 listas', 75, 225, 450, 900);

-- =============================================
-- Plan Premium (id=3)
-- =============================================

INSERT INTO planes (id, nombre, descripcion, precio_lista, color, activo, orden) VALUES
(3, 'Plan Premium', 'Para empresas con operaciones avanzadas (40, 60, 80 o 100 listas de precios)', 400, '#FFA726', true, 3)
ON CONFLICT DO NOTHING;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(3, 'Ventas', 3, true, false, 12, 36, 72, 144, 1),
(3, 'Presupuestos', 3, true, false, 12, 36, 72, 144, 2),
(3, 'Cuentas', 3, true, false, 12, 36, 72, 144, 3),
(3, 'Compras', 12, true, false, 48, 144, 288, 576, 4),
(3, 'Proveedores - 40 listas', 27, true, true, 75, 225, 450, 900, 5),
(3, 'Clientes', 10, true, false, 40, 120, 240, 480, 6),
(3, 'Artículos', 17, true, false, 68, 204, 408, 816, 7),
(3, 'Pedidos', 5, true, false, 20, 60, 120, 240, 8),
(3, 'Informes', 5, true, false, 20, 60, 120, 240, 9),
(3, 'Mercado Libre', 15, true, false, 60, 180, 360, 720, 10),
(3, 'Ordenes de trabajo', 20, false, false, 0, 0, 0, 0, 11),
(3, 'Mas pedidos', 70, false, false, 0, 0, 0, 0, 12),
(3, 'Tienda Nube', 15, false, false, 0, 0, 0, 0, 13);

INSERT INTO plan_proveedores_opciones (plan_id, listas, nombre, mensual, trimestral, semestral, anual) VALUES
(3, 40, 'Proveedores - 40 listas', 75, 225, 450, 900),
(3, 60, 'Proveedores - 60 listas', 108, 324, 648, 1296),
(3, 80, 'Proveedores - 80 listas', 140, 420, 840, 1680),
(3, 100, 'Proveedores - 100 listas', 170, 510, 1020, 2040);

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

-- RLS deshabilitado: autenticación manejada a nivel aplicación
ALTER TABLE usuarios DISABLE ROW LEVEL SECURITY;
ALTER TABLE planes DISABLE ROW LEVEL SECURITY;
ALTER TABLE plan_modulos DISABLE ROW LEVEL SECURITY;
ALTER TABLE plan_proveedores_opciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE metodos_pago DISABLE ROW LEVEL SECURITY;
ALTER TABLE metodo_pago_periodos DISABLE ROW LEVEL SECURITY;
ALTER TABLE descuentos DISABLE ROW LEVEL SECURITY;
ALTER TABLE empresa DISABLE ROW LEVEL SECURITY;
ALTER TABLE presupuestos DISABLE ROW LEVEL SECURITY;

-- =============================================
-- TRIGGERS: updated_at automático
-- =============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_usuarios BEFORE UPDATE ON usuarios FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER tr_planes BEFORE UPDATE ON planes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER tr_metodos BEFORE UPDATE ON metodos_pago FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER tr_descuentos BEFORE UPDATE ON descuentos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER tr_empresa BEFORE UPDATE ON empresa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER tr_presupuestos BEFORE UPDATE ON presupuestos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- MIGRACIÓN: Contenido de PDF configurable
-- (Ejecutar en Supabase SQL Editor si la tabla ya existía)
-- =============================================

ALTER TABLE planes ADD COLUMN IF NOT EXISTS contenido_pdf TEXT DEFAULT '';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS garantia_titulo TEXT DEFAULT 'Garantía de Éxito';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS garantia_texto TEXT DEFAULT 'El cliente puede pedir la total devolución de dinero dentro de los primeros 60 días de uso con la condición de que el mismo asista a las primeras 4 capacitaciones dentro de ese período de tiempo.';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS validez_dias INT DEFAULT 30;

-- =============================================
-- BACKFILL: cargar el contenido de PDF que estaba hardcodeado
-- en el código, para los planes ya existentes (solo si aún están vacíos)
-- =============================================

UPDATE planes SET contenido_pdf = '**Servicio Básico de Soporte Técnico por Whatsapp e Implementación**
La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones de 30 min por semana durante el primer mes.'
WHERE nombre = 'Plan Común' AND (contenido_pdf IS NULL OR contenido_pdf = '');

UPDATE planes SET contenido_pdf = '**Servicios Super**
**Servicio Avanzado de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico por Whatsapp**
La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones (de 4 a 6 capacitaciones) de 1 hora por semana durante los primeros 2 meses.
**Funcionalidad Artículo Padre / Agrupación de Artículos**
Con esta nueva funcionalidad el sistema te permite vincular artículos y asociarles códigos de tus listas de precios que te faciliten tanto la venta como la comparativa de precios.
- Prioridad MEDIA para Sugerencias
- Servidores en EEUU
- Cantidad de proveedores con imágenes de forma ILIMITADA
Cromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors
- Actualizaciones de funcionalidades de forma semanal
- Posibilidad de tener diferentes márgenes de descuento y de recargo para Listas de Precios'
WHERE nombre = 'Plan Super' AND (contenido_pdf IS NULL OR contenido_pdf = '');

UPDATE planes SET contenido_pdf = '**Servicios Premium**
**Servicio Premium de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico**
La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y 10 capacitaciones de hasta 1 hora de duración por semana durante el primer mes sumado a 2 meses de seguimiento con reuniones más cortas para dudas puntuales.
Primero se hará una reunión de "Kick Off" con el implementador para planificar en conjunto cómo será la incorporación del sistema al local y al equipo de trabajo.
- Prioridad ALTA para Sugerencias
- Actualizaciones de funcionalidades de forma semanal
- Acceso a la Comunidad Boxer y sus capacitaciones
- Cantidad de proveedores con imágenes de forma ILIMITADA
Cromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors
**Funcionalidad Artículo Padre / Agrupación de Artículos**'
WHERE nombre = 'Plan Premium' AND (contenido_pdf IS NULL OR contenido_pdf = '');

-- =============================================
-- MIGRACIÓN: Cantidad de cuotas configurable por método de pago
-- =============================================

ALTER TABLE metodos_pago ADD COLUMN IF NOT EXISTS cuotas INT DEFAULT 0;

-- Backfill: extraer el número de cuotas del nombre existente (ej. "3 cuotas echeq" -> 3)
UPDATE metodos_pago
SET cuotas = COALESCE((regexp_match(nombre, '(\d+)\s*cuota'))[1]::int, 0)
WHERE cuotas IS NULL OR cuotas = 0;

-- =============================================
-- MIGRACIÓN: Moneda (ARS/USD) e IVA configurables por método de pago
-- =============================================

ALTER TABLE metodos_pago ADD COLUMN IF NOT EXISTS moneda TEXT DEFAULT 'ARS';
ALTER TABLE metodos_pago ADD COLUMN IF NOT EXISTS con_iva BOOLEAN DEFAULT true;

-- Backfill: los métodos "Stripe" quedan en USD sin IVA (comportamiento previo hardcodeado); el resto ARS con IVA.
UPDATE metodos_pago SET moneda = 'USD', con_iva = false WHERE nombre ILIKE '%stripe%';
UPDATE metodos_pago SET moneda = 'ARS' WHERE moneda IS NULL;
UPDATE metodos_pago SET con_iva = true WHERE con_iva IS NULL AND nombre NOT ILIKE '%stripe%';
