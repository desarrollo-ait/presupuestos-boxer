-- =============================================
-- Update module prices for all 3 plans
-- Run this in Supabase SQL Editor
-- =============================================

-- ===== PLAN COMÚN (id=1, precioLista=150) =====
DELETE FROM plan_modulos WHERE plan_id = 1;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(1, 'Ventas',                 10,  true,  false, 15.00,  45.00,   90.00,  180.00, 1),
(1, 'Presupuestos',            5,  true,  false,  7.50,  22.50,   45.00,   90.00, 2),
(1, 'Cuentas',                10,  true,  false, 15.00,  45.00,   90.00,  180.00, 3),
(1, 'Compras',                20,  true,  false, 30.00,  90.00,  180.00,  360.00, 4),
(1, 'Proveedores - 10 listas',30,  true,  true,  45.00, 135.00,  270.00,  540.00, 5),
(1, 'Clientes',               20,  true,  false, 30.00,  90.00,  180.00,  360.00, 6),
(1, 'Artículos',              10,  true,  false, 15.00,  45.00,   90.00,  180.00, 7),
(1, 'Informes',               10,  true,  false, 15.00,  45.00,   90.00,  180.00, 8),
(1, 'Mercado Libre',          30, false,  false,  0.00,   0.00,    0.00,    0.00, 9),
(1, 'Ordenes de trabajo',     33, false,  false,  0.00,   0.00,    0.00,    0.00, 10),
(1, 'Mas pedidos',           100, false,  false,  0.00,   0.00,    0.00,    0.00, 11),
(1, 'Tienda Nube',            20, false,  false,  0.00,   0.00,    0.00,    0.00, 12);

-- ===== PLAN SUPER (id=2, precioLista=250) =====
DELETE FROM plan_modulos WHERE plan_id = 2;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(2, 'Dashboard',               5,  true,  false, 12.50,  37.50,   75.00,  150.00, 1),
(2, 'Capacitaciones',          5,  true,  false, 12.50,  37.50,   75.00,  150.00, 2),
(2, 'Ventas',                  5,  true,  false, 12.50,  37.50,   75.00,  150.00, 3),
(2, 'Presupuestos',            5,  true,  false, 12.50,  37.50,   75.00,  150.00, 4),
(2, 'Cuentas',                 5,  true,  false, 12.50,  37.50,   75.00,  150.00, 5),
(2, 'Compras',                15,  true,  false, 37.50, 112.50,  225.00,  450.00, 6),
(2, 'Proveedores - 40 listas',30,  true,  true,  75.00, 225.00,  450.00,  900.00, 7),
(2, 'Clientes',               15,  true,  false, 37.50, 112.50,  225.00,  450.00, 8),
(2, 'Artículos',               5,  true,  false, 12.50,  37.50,   75.00,  150.00, 9),
(2, 'Pedidos',                10,  true,  false, 25.00,  75.00,  150.00,  300.00, 10),
(2, 'Informes',               10,  true,  false, 25.00,  75.00,  150.00,  300.00, 11),
(2, 'Servidor en EEUU',        5,  true,  false, 12.50,  37.50,   75.00,  150.00, 12),
(2, 'Mercado Libre',          22,  true,  false, 55.00, 165.00,  330.00,  660.00, 13),
(2, 'Ordenes de trabajo',     25,  true,  false, 62.50, 187.50,  375.00,  750.00, 14),
(2, 'Mas pedidos',            80, false,  false,  0.00,   0.00,    0.00,    0.00, 15),
(2, 'Tienda nube',            18, false,  false,  0.00,   0.00,    0.00,    0.00, 16);

-- ===== PLAN PREMIUM (id=3, precioLista=400) =====
DELETE FROM plan_modulos WHERE plan_id = 3;

INSERT INTO plan_modulos (plan_id, nombre, ponderacion, habilitado_venta, es_proveedor, mensual, trimestral, semestral, anual, orden) VALUES
(3, 'Ventas',                  3,  true,  false, 12.00,  36.00,   72.00,  144.00, 1),
(3, 'Presupuestos',            3,  true,  false, 12.00,  36.00,   72.00,  144.00, 2),
(3, 'Cuentas',                 3,  true,  false, 12.00,  36.00,   72.00,  144.00, 3),
(3, 'Compras',                12,  true,  false, 48.00, 144.00,  288.00,  576.00, 4),
(3, 'Proveedores - 60 listas',27,  true,  true, 108.00, 324.00,  648.00, 1296.00, 5),
(3, 'Clientes',               10,  true,  false, 40.00, 120.00,  240.00,  480.00, 6),
(3, 'Artículos',              17,  true,  false, 68.00, 204.00,  408.00,  816.00, 7),
(3, 'Pedidos',                 5, false,  false,  0.00,   0.00,    0.00,    0.00, 8),
(3, 'Informes',                5,  true,  false, 20.00,  60.00,  120.00,  240.00, 9),
(3, 'Mercado Libre',          15, false,  false,  0.00,   0.00,    0.00,    0.00, 10),
(3, 'Ordenes de trabajo',     20, false,  false,  0.00,   0.00,    0.00,    0.00, 11),
(3, 'Mas pedidos',            70, false,  false,  0.00,   0.00,    0.00,    0.00, 12),
(3, 'Tienda nube',            15, false,  false,  0.00,   0.00,    0.00,    0.00, 13);
