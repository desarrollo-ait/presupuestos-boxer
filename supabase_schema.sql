-- =============================================
-- Schema para Presupuestos Boxer - Supabase
-- =============================================

-- Tabla de usuarios del sistema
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

-- Tabla de planes de suscripción
CREATE TABLE IF NOT EXISTS planes (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  precio_mensual NUMERIC(12,2) NOT NULL DEFAULT 0,
  precio_anual NUMERIC(12,2) NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#42A5F5',
  activo BOOLEAN DEFAULT true,
  caracteristicas JSONB DEFAULT '[]'::jsonb,
  orden INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla de servicios adicionales
CREATE TABLE IF NOT EXISTS adicionales (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  tipo TEXT NOT NULL DEFAULT 'fijo' CHECK (tipo IN ('fijo', 'por_unidad')),
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla de descuentos
CREATE TABLE IF NOT EXISTS descuentos (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  porcentaje NUMERIC(5,2) NOT NULL DEFAULT 0,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla de datos de la empresa
CREATE TABLE IF NOT EXISTS empresa (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT DEFAULT 'Boxer Gestión',
  cuit TEXT DEFAULT '',
  direccion TEXT DEFAULT '',
  telefono TEXT DEFAULT '',
  email TEXT DEFAULT '',
  logo TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabla de presupuestos
CREATE TABLE IF NOT EXISTS presupuestos (
  id BIGSERIAL PRIMARY KEY,
  numero SERIAL,
  plan_id BIGINT REFERENCES planes(id) ON DELETE SET NULL,
  plan_nombre TEXT NOT NULL,
  plan_precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  plan_periodo TEXT NOT NULL DEFAULT 'mensual' CHECK (plan_periodo IN ('mensual', 'anual')),
  adicionales JSONB DEFAULT '[]'::jsonb,
  descuento_id BIGINT REFERENCES descuentos(id) ON DELETE SET NULL,
  descuento_nombre TEXT,
  descuento_porcentaje NUMERIC(5,2) DEFAULT 0,
  descuento_monto NUMERIC(12,2) DEFAULT 0,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  cliente_nombre TEXT DEFAULT '',
  cliente_empresa TEXT DEFAULT '',
  cliente_email TEXT DEFAULT '',
  cliente_telefono TEXT DEFAULT '',
  cliente_notas TEXT DEFAULT '',
  estado TEXT DEFAULT 'borrador',
  creado_por_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_por_nombre TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Datos iniciales
-- =============================================

-- Usuario admin por defecto (password: admin123)
-- NOTA: En producción usar un hash real. Aquí usamos texto plano para simplicidad.
INSERT INTO usuarios (username, password_hash, nombre, role)
VALUES ('admin', 'admin123', 'Administrador', 'admin')
ON CONFLICT (username) DO NOTHING;

-- Usuario normal por defecto (password: usuario123)
INSERT INTO usuarios (username, password_hash, nombre, role)
VALUES ('usuario', 'usuario123', 'Usuario', 'usuario')
ON CONFLICT (username) DO NOTHING;

-- Planes por defecto
INSERT INTO planes (nombre, descripcion, precio_mensual, precio_anual, color, activo, caracteristicas, orden) VALUES
('Starter', 'Ideal para emprendedores y negocios pequeños', 15000, 150000, '#42A5F5', true, '["Hasta 100 clientes","1 usuario","Facturación básica","Soporte por email"]', 1),
('Profesional', 'Para negocios en crecimiento', 30000, 300000, '#66BB6A', true, '["Hasta 500 clientes","3 usuarios","Facturación completa","Reportes avanzados","Soporte prioritario"]', 2),
('Business', 'Para empresas medianas', 55000, 550000, '#FFA726', true, '["Hasta 2000 clientes","10 usuarios","Facturación completa","Reportes avanzados","API acceso","Soporte telefónico"]', 3),
('Enterprise', 'Para grandes empresas', 95000, 950000, '#AB47BC', true, '["Clientes ilimitados","Usuarios ilimitados","Facturación completa","Reportes personalizados","API acceso completo","Soporte dedicado 24/7","Implementación asistida"]', 4)
ON CONFLICT DO NOTHING;

-- Adicionales por defecto
INSERT INTO adicionales (nombre, precio, tipo, activo) VALUES
('Usuario adicional', 5000, 'por_unidad', true),
('Módulo de Stock', 8000, 'fijo', true),
('Módulo de E-commerce', 12000, 'fijo', true),
('Integración MercadoLibre', 10000, 'fijo', true),
('Módulo de Producción', 15000, 'fijo', true),
('Soporte Premium', 7000, 'fijo', true)
ON CONFLICT DO NOTHING;

-- Descuentos por defecto
INSERT INTO descuentos (nombre, porcentaje, activo) VALUES
('Plan anual (ahorro)', 15, true),
('Referido', 10, true),
('Promoción especial', 20, true)
ON CONFLICT DO NOTHING;

-- Datos empresa por defecto
INSERT INTO empresa (nombre) VALUES ('Boxer Gestión')
ON CONFLICT DO NOTHING;

-- =============================================
-- Row Level Security (RLS)
-- =============================================

-- Habilitar RLS en todas las tablas
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE planes ENABLE ROW LEVEL SECURITY;
ALTER TABLE adicionales ENABLE ROW LEVEL SECURITY;
ALTER TABLE descuentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE presupuestos ENABLE ROW LEVEL SECURITY;

-- Políticas: permitir lectura y escritura con anon key (auth manejada a nivel app)
CREATE POLICY "Acceso completo usuarios" ON usuarios FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso completo planes" ON planes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso completo adicionales" ON adicionales FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso completo descuentos" ON descuentos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso completo empresa" ON empresa FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso completo presupuestos" ON presupuestos FOR ALL USING (true) WITH CHECK (true);

-- =============================================
-- Función para updated_at automático
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_usuarios_updated_at BEFORE UPDATE ON usuarios FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_planes_updated_at BEFORE UPDATE ON planes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_adicionales_updated_at BEFORE UPDATE ON adicionales FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_descuentos_updated_at BEFORE UPDATE ON descuentos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_empresa_updated_at BEFORE UPDATE ON empresa FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_presupuestos_updated_at BEFORE UPDATE ON presupuestos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
