/**
 * Servicio de almacenamiento dual:
 * - Supabase cuando está configurado (producción)
 * - localStorage como fallback (desarrollo sin Supabase)
 */

import supabase, { isSupabaseConfigured } from './supabaseClient';

// =============== LOCAL STORAGE KEYS & DEFAULTS ===============

const CONFIG_KEY = 'boxer_presupuestos_config';
const CONFIG_VERSION = 2; // Bump to force localStorage reset when module prices change
const PRESUPUESTOS_KEY = 'boxer_presupuestos_data';

const DEFAULT_CONFIG = {
  _configVersion: CONFIG_VERSION,
  moneda: 'USD',
  planes: [
    {
      id: 1, nombre: 'Plan Común', precioLista: 150, color: '#42A5F5', activo: true,
      descripcion: 'Ideal para emprendedores y pequeños negocios (5 o 10 listas de precios)',
      contenidoPdf: '**Servicio Básico de Soporte Técnico por Whatsapp e Implementación**\nLa implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones de 30 min por semana durante el primer mes.',
      proveedoresOpciones: [
        { listas: 5, nombre: 'Proveedores - 5 listas', mensual: 23, trimestral: 68, semestral: 135, anual: 270 },
        { listas: 10, nombre: 'Proveedores - 10 listas', mensual: 45, trimestral: 135, semestral: 270, anual: 540 }
      ],
      modulos: [
        { nombre: 'Ventas', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Presupuestos', ponderacion: 5, habilitadoVenta: true, mensual: 7.50, trimestral: 22.50, semestral: 45, anual: 90 },
        { nombre: 'Cuentas', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Compras', ponderacion: 20, habilitadoVenta: true, mensual: 30, trimestral: 90, semestral: 180, anual: 360 },
        { nombre: 'Proveedores - 10 listas', ponderacion: 30, habilitadoVenta: true, esProveedor: true, mensual: 45, trimestral: 135, semestral: 270, anual: 540 },
        { nombre: 'Clientes', ponderacion: 20, habilitadoVenta: true, mensual: 30, trimestral: 90, semestral: 180, anual: 360 },
        { nombre: 'Artículos', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Informes', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Mercado Libre', ponderacion: 30, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Ordenes de trabajo', ponderacion: 33, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Mas pedidos', ponderacion: 100, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Tienda Nube', ponderacion: 20, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 }
      ]
    },
    {
      id: 2, nombre: 'Plan Super', precioLista: 250, color: '#66BB6A', activo: true,
      descripcion: 'Para negocios en crecimiento (20, 30 o 40 listas de precios)',
      contenidoPdf: '**Servicios Super**\n**Servicio Avanzado de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico por Whatsapp**\nLa implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones (de 4 a 6 capacitaciones) de 1 hora por semana durante los primeros 2 meses.\n**Funcionalidad Artículo Padre / Agrupación de Artículos**\nCon esta nueva funcionalidad el sistema te permite vincular artículos y asociarles códigos de tus listas de precios que te faciliten tanto la venta como la comparativa de precios.\n- Prioridad MEDIA para Sugerencias\n- Servidores en EEUU\n- Cantidad de proveedores con imágenes de forma ILIMITADA\nCromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors\n- Actualizaciones de funcionalidades de forma semanal\n- Posibilidad de tener diferentes márgenes de descuento y de recargo para Listas de Precios',
      proveedoresOpciones: [
        { listas: 20, nombre: 'Proveedores - 20 listas', mensual: 38, trimestral: 113, semestral: 225, anual: 450 },
        { listas: 30, nombre: 'Proveedores - 30 listas', mensual: 56, trimestral: 169, semestral: 338, anual: 675 },
        { listas: 40, nombre: 'Proveedores - 40 listas', mensual: 75, trimestral: 225, semestral: 450, anual: 900 }
      ],
      modulos: [
        { nombre: 'Dashboard', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Capacitaciones', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Ventas', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Presupuestos', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Cuentas', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Compras', ponderacion: 15, habilitadoVenta: true, mensual: 37.50, trimestral: 112.50, semestral: 225, anual: 450 },
        { nombre: 'Proveedores - 40 listas', ponderacion: 30, habilitadoVenta: true, esProveedor: true, mensual: 75, trimestral: 225, semestral: 450, anual: 900 },
        { nombre: 'Clientes', ponderacion: 15, habilitadoVenta: true, mensual: 37.50, trimestral: 112.50, semestral: 225, anual: 450 },
        { nombre: 'Artículos', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Pedidos', ponderacion: 10, habilitadoVenta: true, mensual: 25, trimestral: 75, semestral: 150, anual: 300 },
        { nombre: 'Informes', ponderacion: 10, habilitadoVenta: true, mensual: 25, trimestral: 75, semestral: 150, anual: 300 },
        { nombre: 'Servidor en EEUU', ponderacion: 5, habilitadoVenta: true, mensual: 12.50, trimestral: 37.50, semestral: 75, anual: 150 },
        { nombre: 'Mercado Libre', ponderacion: 22, habilitadoVenta: true, mensual: 55, trimestral: 165, semestral: 330, anual: 660 },
        { nombre: 'Ordenes de trabajo', ponderacion: 25, habilitadoVenta: true, mensual: 62.50, trimestral: 187.50, semestral: 375, anual: 750 },
        { nombre: 'Mas pedidos', ponderacion: 80, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Tienda nube', ponderacion: 18, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 }
      ]
    },
    {
      id: 3, nombre: 'Plan Premium', precioLista: 400, color: '#FFA726', activo: true,
      descripcion: 'Para empresas con operaciones avanzadas (40, 60, 80 o 100 listas de precios)',
      contenidoPdf: '**Servicios Premium**\n**Servicio Premium de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico**\nLa implementación incluye puesta a punto del sistema, migraciones, videos explicativos y 10 capacitaciones de hasta 1 hora de duración por semana durante el primer mes sumado a 2 meses de seguimiento con reuniones más cortas para dudas puntuales.\nPrimero se hará una reunión de "Kick Off" con el implementador para planificar en conjunto cómo será la incorporación del sistema al local y al equipo de trabajo.\n- Prioridad ALTA para Sugerencias\n- Actualizaciones de funcionalidades de forma semanal\n- Acceso a la Comunidad Boxer y sus capacitaciones\n- Cantidad de proveedores con imágenes de forma ILIMITADA\nCromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors\n**Funcionalidad Artículo Padre / Agrupación de Artículos**',
      proveedoresOpciones: [
        { listas: 40, nombre: 'Proveedores - 40 listas', mensual: 75, trimestral: 225, semestral: 450, anual: 900 },
        { listas: 60, nombre: 'Proveedores - 60 listas', mensual: 108, trimestral: 324, semestral: 648, anual: 1296 },
        { listas: 80, nombre: 'Proveedores - 80 listas', mensual: 140, trimestral: 420, semestral: 840, anual: 1680 },
        { listas: 100, nombre: 'Proveedores - 100 listas', mensual: 170, trimestral: 510, semestral: 1020, anual: 2040 }
      ],
      modulos: [
        { nombre: 'Ventas', ponderacion: 3, habilitadoVenta: true, mensual: 12, trimestral: 36, semestral: 72, anual: 144 },
        { nombre: 'Presupuestos', ponderacion: 3, habilitadoVenta: true, mensual: 12, trimestral: 36, semestral: 72, anual: 144 },
        { nombre: 'Cuentas', ponderacion: 3, habilitadoVenta: true, mensual: 12, trimestral: 36, semestral: 72, anual: 144 },
        { nombre: 'Compras', ponderacion: 12, habilitadoVenta: true, mensual: 48, trimestral: 144, semestral: 288, anual: 576 },
        { nombre: 'Proveedores - 60 listas', ponderacion: 27, habilitadoVenta: true, esProveedor: true, mensual: 108, trimestral: 324, semestral: 648, anual: 1296 },
        { nombre: 'Clientes', ponderacion: 10, habilitadoVenta: true, mensual: 40, trimestral: 120, semestral: 240, anual: 480 },
        { nombre: 'Artículos', ponderacion: 17, habilitadoVenta: true, mensual: 68, trimestral: 204, semestral: 408, anual: 816 },
        { nombre: 'Pedidos', ponderacion: 5, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Informes', ponderacion: 5, habilitadoVenta: true, mensual: 20, trimestral: 60, semestral: 120, anual: 240 },
        { nombre: 'Mercado Libre', ponderacion: 15, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Ordenes de trabajo', ponderacion: 20, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Mas pedidos', ponderacion: 70, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Tienda nube', ponderacion: 15, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 }
      ]
    }
  ],
  // Módulos adicionales que se pueden agregar a cualquier plan (los no habilitados para venta en cada plan)
  adicionales: [],
  // Métodos de pago con descuentos/recargos según período
  metodosPago: [
    {
      id: 1, nombre: 'Contado', activo: true, cuotas: 0, moneda: 'ARS', conIva: true,
      periodos: {
        mensual: { disponible: true, porcentaje: -15 },
        trimestral: { disponible: true, porcentaje: -15 },
        semestral: { disponible: true, porcentaje: -10 },
        anual: { disponible: true, porcentaje: -10 }
      }
    },
    {
      id: 2, nombre: '3 cuotas tarjeta de crédito', activo: true, cuotas: 3, moneda: 'ARS', conIva: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: true, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: 0 },
        anual: { disponible: true, porcentaje: -5 }
      }
    },
    {
      id: 3, nombre: '3 cuotas echeq', activo: true, cuotas: 3, moneda: 'ARS', conIva: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: true, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: -5 },
        anual: { disponible: true, porcentaje: -5 }
      }
    },
    {
      id: 4, nombre: '6 cuotas echeq', activo: true, cuotas: 6, moneda: 'ARS', conIva: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: false, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: 5 },
        anual: { disponible: true, porcentaje: 5 }
      }
    },
    {
      id: 5, nombre: 'Contado Stripe', activo: true, cuotas: 0, moneda: 'USD', conIva: false,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: false, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: -20 },
        anual: { disponible: false, porcentaje: 0 }
      }
    }
  ],
  descuentos: [
    { id: 1, nombre: 'Referido', porcentaje: 10, activo: true },
    { id: 2, nombre: 'Promoción especial', porcentaje: 15, activo: true }
  ],
  descuentosPlazo: {
    mensual: 0,
    trimestral: 5,
    semestral: 10,
    anual: 15
  },
  cotizacionDolar: 1200,
  empresa: { nombre: 'Boxer Gestión', cuit: '', direccion: '', telefono: '', email: '', logo: '' },
  garantia: {
    titulo: 'Garantía de Éxito',
    texto: 'El cliente puede pedir la total devolución de dinero dentro de los primeros 60 días de uso con la condición de que el mismo asista a las primeras 4 capacitaciones dentro de ese período de tiempo.'
  },
  validezDias: 30
};

// =============== LOCAL HELPERS ===============

const getLocalConfig = () => {
  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Detectar config vieja (sin modulos, sin proveedoresOpciones, o version desactualizada) y resetear
      if (parsed.planes && parsed.planes.length > 0 && (!parsed.planes[0].modulos || !parsed.planes[0].proveedoresOpciones || (parsed._configVersion || 0) < CONFIG_VERSION)) {
        localStorage.removeItem(CONFIG_KEY);
      } else {
        return {
          ...DEFAULT_CONFIG, ...parsed,
          metodosPago: parsed.metodosPago || DEFAULT_CONFIG.metodosPago,
          empresa: { ...DEFAULT_CONFIG.empresa, ...(parsed.empresa || {}) },
          garantia: { ...DEFAULT_CONFIG.garantia, ...(parsed.garantia || {}) },
          validezDias: parsed.validezDias != null ? parsed.validezDias : DEFAULT_CONFIG.validezDias
        };
      }
    }
  } catch (e) { /* ignore */ }
  localStorage.setItem(CONFIG_KEY, JSON.stringify(DEFAULT_CONFIG));
  return { ...DEFAULT_CONFIG };
};

const saveLocalConfig = (config) => {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  return { success: true };
};

const getLocalPresupuestos = () => {
  try {
    const stored = localStorage.getItem(PRESUPUESTOS_KEY);
    if (stored) return JSON.parse(stored);
  } catch (e) { /* ignore */ }
  return [];
};

const saveLocalPresupuestos = (list) => {
  localStorage.setItem(PRESUPUESTOS_KEY, JSON.stringify(list));
};

// =============== SUPABASE MAPPERS ===============

const mapModuloFromDB = (m) => ({
  nombre: m.nombre, ponderacion: parseFloat(m.ponderacion || 0),
  ponderacionSimulada: parseFloat(m.ponderacion_simulada || 0),
  habilitadoVenta: m.habilitado_venta, tildadoInicial: m.tildado_inicial !== false, esProveedor: m.es_proveedor || false,
  mensual: parseFloat(m.mensual || 0), trimestral: parseFloat(m.trimestral || 0),
  semestral: parseFloat(m.semestral || 0), anual: parseFloat(m.anual || 0),
  _dbId: m.id, _orden: m.orden || 0
});

const mapProvOpcionFromDB = (o) => ({
  listas: o.listas, nombre: o.nombre,
  mensual: parseFloat(o.mensual || 0), trimestral: parseFloat(o.trimestral || 0),
  semestral: parseFloat(o.semestral || 0), anual: parseFloat(o.anual || 0),
  ponderacionSimulada: parseFloat(o.ponderacion_simulada || 0)
});

const mapPlanFromDB = (p, modulos, provOpciones) => ({
  id: p.id, nombre: p.nombre, descripcion: p.descripcion || '',
  contenidoPdf: p.contenido_pdf || '',
  precioLista: parseFloat(p.precio_lista || 0),
  color: p.color, activo: p.activo, orden: p.orden,
  modulos: (modulos || []).sort((a, b) => (a._orden || 0) - (b._orden || 0)),
  proveedoresOpciones: provOpciones || []
});

const mapMetodoPagoFromDB = (mp, periodos) => ({
  id: mp.id, nombre: mp.nombre, activo: mp.activo, cuotas: mp.cuotas != null ? parseInt(mp.cuotas) : 0,
  moneda: mp.moneda || 'ARS', conIva: mp.con_iva != null ? mp.con_iva : true,
  periodos: (periodos || []).reduce((acc, p) => {
    acc[p.periodo] = { disponible: p.disponible, porcentaje: parseFloat(p.porcentaje || 0) };
    return acc;
  }, {})
});

const mapPresupuestoFromDB = (p) => ({
  id: p.id, numero: p.numero,
  plan: { id: p.plan_id, nombre: p.plan_nombre, periodo: p.plan_periodo },
  modulos: p.modulos || [], adicionales: p.modulos || [],
  metodosPago: p.metodos_pago || [],
  metodoPago: (p.metodos_pago || [])[0] || null,
  descuento: p.descuento_nombre ? { id: p.descuento_id, nombre: p.descuento_nombre, porcentaje: parseFloat(p.descuento_porcentaje), monto: parseFloat(p.descuento_monto) } : null,
  subtotal: parseFloat(p.subtotal), descuentoMonto: parseFloat(p.descuento_monto || 0), total: parseFloat(p.total),
  cotizacionDolar: parseFloat(p.cotizacion_dolar || 1200), totalARS: parseFloat(p.total_ars || 0),
  cliente: { nombre: p.cliente_nombre || '', empresa: p.cliente_empresa || '', email: p.cliente_email || '', telefono: p.cliente_telefono || '', notas: p.cliente_notas || '' },
  cotizaciones: p.cotizaciones || [],
  estado: p.estado, creadoPor: p.creado_por_nombre || '', creadoPorId: p.creado_por_id, createdAt: p.created_at, updatedAt: p.updated_at
});

// =============== CONFIGURACIÓN ===============

export const getConfig = async () => {
  if (!isSupabaseConfigured) return getLocalConfig();

  try {
    const [planesRes, modulosRes, provRes, metodosRes, periodosRes, descuentosRes, empresaRes] = await Promise.all([
      supabase.from('planes').select('*').order('orden'),
      supabase.from('plan_modulos').select('*').order('orden'),
      supabase.from('plan_proveedores_opciones').select('*'),
      supabase.from('metodos_pago').select('*').order('id'),
      supabase.from('metodo_pago_periodos').select('*'),
      supabase.from('descuentos').select('*').order('id'),
      supabase.from('empresa').select('*').limit(1).maybeSingle()
    ]);

    const modulosByPlan = {};
    (modulosRes.data || []).forEach(m => {
      if (!modulosByPlan[m.plan_id]) modulosByPlan[m.plan_id] = [];
      modulosByPlan[m.plan_id].push(mapModuloFromDB(m));
    });

    const provByPlan = {};
    (provRes.data || []).forEach(o => {
      if (!provByPlan[o.plan_id]) provByPlan[o.plan_id] = [];
      provByPlan[o.plan_id].push(mapProvOpcionFromDB(o));
    });

    const periodosByMetodo = {};
    (periodosRes.data || []).forEach(p => {
      if (!periodosByMetodo[p.metodo_pago_id]) periodosByMetodo[p.metodo_pago_id] = [];
      periodosByMetodo[p.metodo_pago_id].push(p);
    });

    const empresaData = empresaRes.data || {};
    return {
      planes: (planesRes.data || []).map(p => mapPlanFromDB(p, modulosByPlan[p.id] || [], provByPlan[p.id] || [])),
      adicionales: [],
      metodosPago: (metodosRes.data || []).map(mp => mapMetodoPagoFromDB(mp, periodosByMetodo[mp.id] || [])),
      descuentos: (descuentosRes.data || []).map(d => ({ id: d.id, nombre: d.nombre, porcentaje: parseFloat(d.porcentaje), activo: d.activo })),
      descuentosPlazo: empresaData.descuentos_plazo || DEFAULT_CONFIG.descuentosPlazo,
      cotizacionDolar: parseFloat(empresaData.cotizacion_dolar || 1200),
      empresa: { nombre: empresaData.nombre || '', cuit: empresaData.cuit || '', direccion: empresaData.direccion || '', telefono: empresaData.telefono || '', email: empresaData.email || '', logo: empresaData.logo || '' },
      garantia: {
        titulo: empresaData.garantia_titulo || DEFAULT_CONFIG.garantia.titulo,
        texto: empresaData.garantia_texto || DEFAULT_CONFIG.garantia.texto
      },
      validezDias: empresaData.validez_dias != null ? empresaData.validez_dias : DEFAULT_CONFIG.validezDias
    };
  } catch (e) {
    console.error('Error al obtener config:', e);
    return { planes: [], adicionales: [], metodosPago: [], descuentos: [], descuentosPlazo: DEFAULT_CONFIG.descuentosPlazo, empresa: DEFAULT_CONFIG.empresa, cotizacionDolar: 1200, garantia: DEFAULT_CONFIG.garantia, validezDias: DEFAULT_CONFIG.validezDias };
  }
};

export const saveConfig = async (config) => {
  if (!isSupabaseConfigured) return saveLocalConfig(config);
  if (config.empresa) return saveEmpresa(config.empresa);
  return { success: true };
};

export const saveDescuentosPlazo = async (descuentosPlazo) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.descuentosPlazo = descuentosPlazo;
    return saveLocalConfig(config);
  }
  try {
    const { error } = await supabase.from('empresa').update({ descuentos_plazo: descuentosPlazo }).not('id', 'is', null);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

// =============== PLANES ===============

export const getPlanes = async () => {
  if (!isSupabaseConfigured) return getLocalConfig().planes;
  const { data, error } = await supabase.from('planes').select('*').order('orden');
  if (error) { console.error('Error planes:', error); return []; }
  return (data || []).map(mapPlanFromDB);
};

export const savePlan = async (plan) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    if (plan.id) {
      const idx = config.planes.findIndex(p => p.id === plan.id);
      if (idx !== -1) config.planes[idx] = { ...config.planes[idx], ...plan };
    } else {
      plan.id = Math.max(...config.planes.map(p => p.id), 0) + 1;
      config.planes.push(plan);
    }
    return saveLocalConfig(config);
  }
  try {
    const dbPlan = { nombre: plan.nombre, descripcion: plan.descripcion || '', contenido_pdf: plan.contenidoPdf || '', precio_lista: plan.precioLista || 0, color: plan.color, activo: plan.activo, orden: plan.orden || 0 };
    let planId = plan.id;
    if (planId) {
      const { error } = await supabase.from('planes').update(dbPlan).eq('id', planId);
      if (error) return { success: false, error: error.message };
    } else {
      const { data, error } = await supabase.from('planes').insert(dbPlan).select().single();
      if (error) return { success: false, error: error.message };
      planId = data.id;
    }
    // Replace modules: delete all then re-insert
    await supabase.from('plan_modulos').delete().eq('plan_id', planId);
    if (plan.modulos && plan.modulos.length > 0) {
      const mods = plan.modulos.map((m, idx) => ({
        plan_id: planId, nombre: m.nombre, ponderacion: m.ponderacion || 0,
        ponderacion_simulada: m.ponderacionSimulada || 0,
        habilitado_venta: m.habilitadoVenta, tildado_inicial: m.tildadoInicial !== false, es_proveedor: m.esProveedor || false,
        mensual: m.mensual || 0, trimestral: m.trimestral || 0, semestral: m.semestral || 0, anual: m.anual || 0, orden: idx
      }));
      let { error: modErr } = await supabase.from('plan_modulos').insert(mods);
      if (modErr && /tildado_inicial/.test(modErr.message)) {
        ({ error: modErr } = await supabase.from('plan_modulos').insert(mods.map(({ tildado_inicial, ...rest }) => rest)));
      }
      if (modErr) return { success: false, error: modErr.message };
    }
    // Replace proveedores opciones
    if (plan.proveedoresOpciones) {
      await supabase.from('plan_proveedores_opciones').delete().eq('plan_id', planId);
      if (plan.proveedoresOpciones.length > 0) {
        const provs = plan.proveedoresOpciones.map(o => ({
          plan_id: planId, listas: o.listas, nombre: o.nombre,
          mensual: o.mensual || 0, trimestral: o.trimestral || 0, semestral: o.semestral || 0, anual: o.anual || 0,
          ponderacion_simulada: o.ponderacionSimulada || 0
        }));
        await supabase.from('plan_proveedores_opciones').insert(provs);
      }
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const deletePlan = async (id) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.planes = config.planes.filter(p => p.id !== id);
    return saveLocalConfig(config);
  }
  const { error } = await supabase.from('planes').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== ADICIONALES ===============

export const getAdicionales = async () => {
  if (!isSupabaseConfigured) return getLocalConfig().adicionales;
  // Adicionales are now part of plan modulos, not a separate table
  return [];
};

export const saveAdicional = async (adicional) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    if (adicional.id) {
      const idx = config.adicionales.findIndex(a => a.id === adicional.id);
      if (idx !== -1) config.adicionales[idx] = { ...config.adicionales[idx], ...adicional };
    } else {
      adicional.id = Math.max(...config.adicionales.map(a => a.id), 0) + 1;
      config.adicionales.push(adicional);
    }
    return saveLocalConfig(config);
  }
  const dbData = { nombre: adicional.nombre, precio: adicional.precio, tipo: adicional.tipo, activo: adicional.activo };
  if (adicional.id) {
    const { error } = await supabase.from('adicionales').update(dbData).eq('id', adicional.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from('adicionales').insert(dbData);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
};

export const deleteAdicional = async (id) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.adicionales = config.adicionales.filter(a => a.id !== id);
    return saveLocalConfig(config);
  }
  const { error } = await supabase.from('adicionales').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== MÉTODOS DE PAGO ===============

export const saveMetodoPago = async (metodo) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    if (metodo.id) {
      const idx = config.metodosPago.findIndex(m => m.id === metodo.id);
      if (idx !== -1) config.metodosPago[idx] = { ...config.metodosPago[idx], ...metodo };
    } else {
      metodo.id = Math.max(...config.metodosPago.map(m => m.id), 0) + 1;
      config.metodosPago.push(metodo);
    }
    return saveLocalConfig(config);
  }
  try {
    const dbData = { nombre: metodo.nombre, activo: metodo.activo !== false, cuotas: metodo.cuotas || 0, moneda: metodo.moneda || 'ARS', con_iva: metodo.conIva !== false };
    let metodoId = metodo.id;
    if (metodo.id) {
      const { error } = await supabase.from('metodos_pago').update(dbData).eq('id', metodo.id);
      if (error) return { success: false, error: error.message };
    } else {
      const { data, error } = await supabase.from('metodos_pago').insert(dbData).select().maybeSingle();
      if (error) return { success: false, error: error.message };
      metodoId = data.id;
    }
    // Upsert periodos
    if (metodo.periodos) {
      await supabase.from('metodo_pago_periodos').delete().eq('metodo_pago_id', metodoId);
      const rows = Object.entries(metodo.periodos).map(([periodo, info]) => ({
        metodo_pago_id: metodoId, periodo, disponible: info.disponible !== false, porcentaje: info.porcentaje || 0
      }));
      if (rows.length > 0) {
        const { error: pErr } = await supabase.from('metodo_pago_periodos').insert(rows);
        if (pErr) return { success: false, error: pErr.message };
      }
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const deleteMetodoPago = async (id) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.metodosPago = config.metodosPago.filter(m => m.id !== id);
    return saveLocalConfig(config);
  }
  await supabase.from('metodo_pago_periodos').delete().eq('metodo_pago_id', id);
  const { error } = await supabase.from('metodos_pago').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== DESCUENTOS ===============

export const getDescuentos = async () => {
  if (!isSupabaseConfigured) return getLocalConfig().descuentos;
  const { data, error } = await supabase.from('descuentos').select('*').order('id');
  if (error) { console.error('Error descuentos:', error); return []; }
  return (data || []).map(d => ({ id: d.id, nombre: d.nombre, porcentaje: parseFloat(d.porcentaje), activo: d.activo }));
};

export const saveDescuento = async (descuento) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    if (descuento.id) {
      const idx = config.descuentos.findIndex(d => d.id === descuento.id);
      if (idx !== -1) config.descuentos[idx] = { ...config.descuentos[idx], ...descuento };
    } else {
      descuento.id = Math.max(...config.descuentos.map(d => d.id), 0) + 1;
      config.descuentos.push(descuento);
    }
    return saveLocalConfig(config);
  }
  const dbData = { nombre: descuento.nombre, porcentaje: descuento.porcentaje, activo: descuento.activo };
  if (descuento.id) {
    const { error } = await supabase.from('descuentos').update(dbData).eq('id', descuento.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from('descuentos').insert(dbData);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
};

export const deleteDescuento = async (id) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.descuentos = config.descuentos.filter(d => d.id !== id);
    return saveLocalConfig(config);
  }
  const { error } = await supabase.from('descuentos').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== EMPRESA ===============

export const getEmpresa = async () => {
  if (!isSupabaseConfigured) return getLocalConfig().empresa;
  const { data, error } = await supabase.from('empresa').select('*').limit(1).maybeSingle();
  if (error) { console.error('Error empresa:', error); return DEFAULT_CONFIG.empresa; }
  return data;
};

export const saveEmpresa = async (empresa) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.empresa = empresa;
    return saveLocalConfig(config);
  }
  const dbData = { nombre: empresa.nombre || '', cuit: empresa.cuit || '', direccion: empresa.direccion || '', telefono: empresa.telefono || '', email: empresa.email || '', logo: empresa.logo || '' };
  const { data: existing } = await supabase.from('empresa').select('id').limit(1).maybeSingle();
  if (existing) {
    const { error } = await supabase.from('empresa').update(dbData).eq('id', existing.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from('empresa').insert(dbData);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
};

export const saveGarantiaYValidez = async ({ garantia, validezDias }) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    if (garantia) config.garantia = garantia;
    if (validezDias != null) config.validezDias = validezDias;
    return saveLocalConfig(config);
  }
  try {
    const dbData = {};
    if (garantia) { dbData.garantia_titulo = garantia.titulo || ''; dbData.garantia_texto = garantia.texto || ''; }
    if (validezDias != null) dbData.validez_dias = validezDias;
    const { data: existing } = await supabase.from('empresa').select('id').limit(1).maybeSingle();
    if (existing) {
      const { error } = await supabase.from('empresa').update(dbData).eq('id', existing.id);
      if (error) return { success: false, error: error.message };
    } else {
      const { error } = await supabase.from('empresa').insert(dbData);
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

// =============== PRESUPUESTOS ===============

export const getPresupuestos = async () => {
  if (!isSupabaseConfigured) return getLocalPresupuestos();

  const { data, error } = await supabase.from('presupuestos').select('*').order('created_at', { ascending: false });
  if (error) { console.error('Error presupuestos:', error); return []; }
  return (data || []).map(mapPresupuestoFromDB);
};

export const savePresupuesto = async (presupuesto) => {
  if (!isSupabaseConfigured) {
    try {
      const list = getLocalPresupuestos();
      if (presupuesto.id) {
        const idx = list.findIndex(p => p.id === presupuesto.id);
        if (idx !== -1) list[idx] = { ...presupuesto, updatedAt: new Date().toISOString() };
      } else {
        presupuesto.id = Math.max(...list.map(p => p.id), 0) + 1;
        presupuesto.numero = Math.max(...list.map(p => p.numero || 0), 1000000) + 1;
        presupuesto.createdAt = new Date().toISOString();
        presupuesto.updatedAt = new Date().toISOString();
        list.push(presupuesto);
      }
      saveLocalPresupuestos(list);
      return { success: true, presupuesto };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  try {
    const dbData = {
      plan_id: presupuesto.plan?.id || null,
      plan_nombre: presupuesto.plan?.nombre || '',
      plan_periodo: presupuesto.plan?.periodo || presupuesto.periodo || 'mensual',
      modulos: presupuesto.modulos || presupuesto.adicionales || [],
      metodos_pago: presupuesto.metodosPago || (presupuesto.metodoPago ? [presupuesto.metodoPago] : []),
      descuento_id: presupuesto.descuento?.id || null,
      descuento_nombre: presupuesto.descuento?.nombre || null,
      descuento_porcentaje: presupuesto.descuento?.porcentaje || 0,
      descuento_monto: presupuesto.descuentoMonto || presupuesto.descuento?.monto || 0,
      subtotal: presupuesto.subtotal || 0,
      total: presupuesto.total || 0,
      cotizacion_dolar: presupuesto.cotizacionDolar || 1200,
      total_ars: presupuesto.totalARS || 0,
      cliente_nombre: presupuesto.cliente?.nombre || '',
      cliente_empresa: presupuesto.cliente?.empresa || '',
      cliente_email: presupuesto.cliente?.email || '',
      cliente_telefono: presupuesto.cliente?.telefono || '',
      cliente_notas: presupuesto.cliente?.notas || '',
      cotizaciones: presupuesto.cotizaciones || [],
      estado: presupuesto.estado || 'borrador',
      creado_por_id: presupuesto.creadoPorId || null,
      creado_por_nombre: presupuesto.creadoPor || ''
    };
    if (presupuesto.id) {
      const { error } = await supabase.from('presupuestos').update(dbData).eq('id', presupuesto.id);
      if (error) return { success: false, error: error.message };
      return { success: true, presupuesto };
    } else {
      // Generate auto-incrementing numero starting at 1000001
      const { data: maxRow } = await supabase.from('presupuestos').select('numero').order('numero', { ascending: false }).limit(1);
      const maxNumero = maxRow && maxRow.length > 0 ? (maxRow[0].numero || 1000000) : 1000000;
      dbData.numero = Math.max(maxNumero, 1000000) + 1;
      const { data, error } = await supabase.from('presupuestos').insert(dbData).select().single();
      if (error) return { success: false, error: error.message };
      return { success: true, presupuesto: mapPresupuestoFromDB(data) };
    }
  } catch (e) {
    console.error('Error al guardar presupuesto:', e);
    return { success: false, error: e.message };
  }
};

export const deletePresupuesto = async (id) => {
  if (!isSupabaseConfigured) {
    const list = getLocalPresupuestos().filter(p => p.id !== id);
    saveLocalPresupuestos(list);
    return { success: true };
  }
  const { error } = await supabase.from('presupuestos').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

export const getPresupuestoById = async (id) => {
  if (!isSupabaseConfigured) {
    return getLocalPresupuestos().find(p => p.id === parseInt(id)) || null;
  }
  const { data, error } = await supabase.from('presupuestos').select('*').eq('id', id).maybeSingle();
  if (error) return null;
  return mapPresupuestoFromDB(data);
};

// =============== UTILIDADES ===============

// formatCurrency: USD display (secondary)
export const formatCurrency = (amount) => {
  return 'USD ' + new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount || 0);
};

// formatUSD: USD display — takes USD amount directly
export const formatUSD = (amountUSD) => {
  return 'USD ' + new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amountUSD || 0);
};

// formatARS: ARS display (primary) — takes USD amount and cotizacion
export const formatARS = (amountUSD, cotizacion) => {
  const ars = (amountUSD || 0) * (cotizacion || 1);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(ars);
};

// esMetodoUSD: determina si un método de pago se cotiza en USD.
// Prioriza el campo configurable `moneda`, con fallback a detectar "stripe" en el nombre
// (compatibilidad con métodos guardados antes de que existiera el campo explícito).
export const esMetodoUSD = (mp) => {
  if (!mp) return false;
  if (mp.moneda) return mp.moneda === 'USD';
  return /stripe/i.test(mp.nombre || '');
};

// metodoTieneIva: determina si un método de pago debe mostrarse con "+ IVA".
// Prioriza el campo configurable `conIva`, con fallback: los métodos en USD no llevan IVA por defecto.
export const metodoTieneIva = (mp) => {
  if (!mp) return true;
  if (mp.conIva != null) return mp.conIva;
  return !esMetodoUSD(mp);
};

export const saveCotizacion = async (cotizacion, userId, username) => {
  if (!isSupabaseConfigured) {
    // Guardar por usuario en localStorage
    const USERS_KEY = 'boxer_presupuestos_users';
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const idx = userId != null && userId !== 0
      ? users.findIndex(u => u.id === userId)
      : users.findIndex(u => u.username === username);
    if (idx !== -1) {
      users[idx].cotizacionDolar = cotizacion;
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return { success: true };
  }
  try {
    if (userId != null && userId !== 0) {
      // Usuario normal: guardar por id
      await supabase.from('usuarios').update({ cotizacion_dolar: cotizacion }).eq('id', userId);
    } else if (username) {
      // Admin hardcoded (id=0): buscar por username en DB
      await supabase.from('usuarios').update({ cotizacion_dolar: cotizacion }).eq('username', username.toLowerCase());
    }
    return { success: true };
  } catch (e) {
    return { success: true };
  }
};
