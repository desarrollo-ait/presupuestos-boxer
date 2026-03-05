/**
 * Servicio de almacenamiento dual:
 * - Supabase cuando está configurado (producción)
 * - localStorage como fallback (desarrollo sin Supabase)
 */

import supabase, { isSupabaseConfigured } from './supabaseClient';

// =============== LOCAL STORAGE KEYS & DEFAULTS ===============

const CONFIG_KEY = 'boxer_presupuestos_config';
const PRESUPUESTOS_KEY = 'boxer_presupuestos_data';

const DEFAULT_CONFIG = {
  moneda: 'USD',
  planes: [
    {
      id: 1, nombre: 'Plan Común', precioLista: 150, color: '#42A5F5', activo: true,
      descripcion: 'Ideal para emprendedores y pequeños negocios (5 o 10 listas de precios)',
      proveedoresOpciones: [
        { listas: 5, nombre: 'Proveedores - 5 listas', mensual: 23, trimestral: 68, semestral: 135, anual: 270 },
        { listas: 10, nombre: 'Proveedores - 10 listas', mensual: 45, trimestral: 135, semestral: 270, anual: 540 }
      ],
      modulos: [
        { nombre: 'Ventas', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Presupuestos', ponderacion: 5, habilitadoVenta: true, mensual: 8, trimestral: 23, semestral: 45, anual: 90 },
        { nombre: 'Cuentas', ponderacion: 10, habilitadoVenta: true, mensual: 15, trimestral: 45, semestral: 90, anual: 180 },
        { nombre: 'Compras', ponderacion: 20, habilitadoVenta: true, mensual: 30, trimestral: 90, semestral: 180, anual: 360 },
        { nombre: 'Proveedores - 5 listas', ponderacion: 15, habilitadoVenta: true, esProveedor: true, mensual: 23, trimestral: 68, semestral: 135, anual: 270 },
        { nombre: 'Clientes', ponderacion: 20, habilitadoVenta: true, mensual: 30, trimestral: 90, semestral: 180, anual: 180 },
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
      proveedoresOpciones: [
        { listas: 20, nombre: 'Proveedores - 20 listas', mensual: 38, trimestral: 113, semestral: 225, anual: 450 },
        { listas: 30, nombre: 'Proveedores - 30 listas', mensual: 56, trimestral: 169, semestral: 338, anual: 675 },
        { listas: 40, nombre: 'Proveedores - 40 listas', mensual: 75, trimestral: 225, semestral: 450, anual: 900 }
      ],
      modulos: [
        { nombre: 'Dashboard', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Capacitaciones', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Ventas', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Presupuestos', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Cuentas', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Compras', ponderacion: 15, habilitadoVenta: true, mensual: 38, trimestral: 113, semestral: 225, anual: 450 },
        { nombre: 'Proveedores - 20 listas', ponderacion: 30, habilitadoVenta: true, esProveedor: true, mensual: 38, trimestral: 113, semestral: 225, anual: 450 },
        { nombre: 'Clientes', ponderacion: 15, habilitadoVenta: true, mensual: 38, trimestral: 113, semestral: 113, anual: 450 },
        { nombre: 'Artículos', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 75, anual: 150 },
        { nombre: 'Pedidos', ponderacion: 10, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Informes', ponderacion: 10, habilitadoVenta: true, mensual: 25, trimestral: 75, semestral: 150, anual: 300 },
        { nombre: 'Servidor en EEUU', ponderacion: 5, habilitadoVenta: true, mensual: 13, trimestral: 38, semestral: 38, anual: 0 },
        { nombre: 'Mercado Libre', ponderacion: 22, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Ordenes de trabajo', ponderacion: 25, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Mas pedidos', ponderacion: 80, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Tienda Nube', ponderacion: 18, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 }
      ]
    },
    {
      id: 3, nombre: 'Plan Premium', precioLista: 400, color: '#FFA726', activo: true,
      descripcion: 'Para empresas con operaciones avanzadas (40, 60, 80 o 100 listas de precios)',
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
        { nombre: 'Proveedores - 40 listas', ponderacion: 27, habilitadoVenta: true, esProveedor: true, mensual: 75, trimestral: 225, semestral: 450, anual: 900 },
        { nombre: 'Clientes', ponderacion: 10, habilitadoVenta: true, mensual: 40, trimestral: 120, semestral: 240, anual: 480 },
        { nombre: 'Artículos', ponderacion: 17, habilitadoVenta: true, mensual: 68, trimestral: 204, semestral: 408, anual: 816 },
        { nombre: 'Pedidos', ponderacion: 5, habilitadoVenta: true, mensual: 20, trimestral: 60, semestral: 120, anual: 240 },
        { nombre: 'Informes', ponderacion: 5, habilitadoVenta: true, mensual: 20, trimestral: 60, semestral: 120, anual: 240 },
        { nombre: 'Mercado Libre', ponderacion: 15, habilitadoVenta: true, mensual: 60, trimestral: 180, semestral: 360, anual: 720 },
        { nombre: 'Ordenes de trabajo', ponderacion: 20, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Mas pedidos', ponderacion: 70, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 },
        { nombre: 'Tienda Nube', ponderacion: 15, habilitadoVenta: false, mensual: 0, trimestral: 0, semestral: 0, anual: 0 }
      ]
    }
  ],
  // Módulos adicionales que se pueden agregar a cualquier plan (los no habilitados para venta en cada plan)
  adicionales: [],
  // Métodos de pago con descuentos/recargos según período
  metodosPago: [
    {
      id: 1, nombre: 'Contado', activo: true,
      periodos: {
        mensual: { disponible: true, porcentaje: -15 },
        trimestral: { disponible: true, porcentaje: -15 },
        semestral: { disponible: true, porcentaje: -10 },
        anual: { disponible: true, porcentaje: -10 }
      }
    },
    {
      id: 2, nombre: '3 cuotas tarjeta de crédito', activo: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: true, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: 0 },
        anual: { disponible: true, porcentaje: -5 }
      }
    },
    {
      id: 3, nombre: '3 cuotas echeq', activo: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: true, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: -5 },
        anual: { disponible: true, porcentaje: -5 }
      }
    },
    {
      id: 4, nombre: '6 cuotas echeq', activo: true,
      periodos: {
        mensual: { disponible: false, porcentaje: 0 },
        trimestral: { disponible: false, porcentaje: 0 },
        semestral: { disponible: true, porcentaje: 5 },
        anual: { disponible: true, porcentaje: 5 }
      }
    },
    {
      id: 5, nombre: 'Contado Stripe', activo: true,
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
  cotizacionDolar: 1200,
  empresa: { nombre: 'Boxer Gestión', cuit: '', direccion: '', telefono: '', email: '', logo: '' }
};

// =============== LOCAL HELPERS ===============

const getLocalConfig = () => {
  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Detectar config vieja (sin modulos o sin proveedoresOpciones) y resetear
      if (parsed.planes && parsed.planes.length > 0 && (!parsed.planes[0].modulos || !parsed.planes[0].proveedoresOpciones)) {
        localStorage.removeItem(CONFIG_KEY);
      } else {
        return {
          ...DEFAULT_CONFIG, ...parsed,
          metodosPago: parsed.metodosPago || DEFAULT_CONFIG.metodosPago,
          empresa: { ...DEFAULT_CONFIG.empresa, ...(parsed.empresa || {}) }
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

const mapPlanFromDB = (p) => ({
  id: p.id, nombre: p.nombre, descripcion: p.descripcion || '',
  precioMensual: parseFloat(p.precio_mensual), precioAnual: parseFloat(p.precio_anual),
  color: p.color, activo: p.activo, caracteristicas: p.caracteristicas || [], orden: p.orden
});

const mapPlanToDB = (p) => ({
  nombre: p.nombre, descripcion: p.descripcion || '',
  precio_mensual: p.precioMensual, precio_anual: p.precioAnual,
  color: p.color, activo: p.activo, caracteristicas: p.caracteristicas || [], orden: p.orden || 0
});

const mapAdicionalFromDB = (a) => ({ id: a.id, nombre: a.nombre, precio: parseFloat(a.precio), tipo: a.tipo, activo: a.activo });

const mapPresupuestoFromDB = (p) => ({
  id: p.id, numero: p.numero,
  plan: { id: p.plan_id, nombre: p.plan_nombre, precio: parseFloat(p.plan_precio), periodo: p.plan_periodo },
  adicionales: p.adicionales || [],
  descuento: p.descuento_nombre ? { id: p.descuento_id, nombre: p.descuento_nombre, porcentaje: parseFloat(p.descuento_porcentaje), monto: parseFloat(p.descuento_monto) } : null,
  subtotal: parseFloat(p.subtotal), descuentoMonto: parseFloat(p.descuento_monto || 0), total: parseFloat(p.total),
  cliente: { nombre: p.cliente_nombre || '', empresa: p.cliente_empresa || '', email: p.cliente_email || '', telefono: p.cliente_telefono || '', notas: p.cliente_notas || '' },
  estado: p.estado, creadoPor: p.creado_por_nombre || '', createdAt: p.created_at, updatedAt: p.updated_at
});

// =============== CONFIGURACIÓN ===============

export const getConfig = async () => {
  if (!isSupabaseConfigured) return getLocalConfig();

  try {
    const [planesRes, adicionalesRes, descuentosRes, empresaRes] = await Promise.all([
      supabase.from('planes').select('*').order('orden'),
      supabase.from('adicionales').select('*').order('id'),
      supabase.from('descuentos').select('*').order('id'),
      supabase.from('empresa').select('*').limit(1).single()
    ]);
    return {
      planes: (planesRes.data || []).map(mapPlanFromDB),
      adicionales: (adicionalesRes.data || []).map(mapAdicionalFromDB),
      descuentos: (descuentosRes.data || []).map(d => ({ id: d.id, nombre: d.nombre, porcentaje: parseFloat(d.porcentaje), activo: d.activo })),
      empresa: empresaRes.data || DEFAULT_CONFIG.empresa
    };
  } catch (e) {
    console.error('Error al obtener config:', e);
    return { planes: [], adicionales: [], descuentos: [], empresa: DEFAULT_CONFIG.empresa };
  }
};

export const saveConfig = async (config) => {
  if (!isSupabaseConfigured) return saveLocalConfig(config);
  if (config.empresa) return saveEmpresa(config.empresa);
  return { success: true };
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
  const dbData = mapPlanToDB(plan);
  if (plan.id) {
    const { error } = await supabase.from('planes').update(dbData).eq('id', plan.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from('planes').insert(dbData);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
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
  const { data, error } = await supabase.from('adicionales').select('*').order('id');
  if (error) { console.error('Error adicionales:', error); return []; }
  return (data || []).map(mapAdicionalFromDB);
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
  const { data, error } = await supabase.from('empresa').select('*').limit(1).single();
  if (error) { console.error('Error empresa:', error); return DEFAULT_CONFIG.empresa; }
  return data;
};

export const saveEmpresa = async (empresa) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.empresa = empresa;
    return saveLocalConfig(config);
  }
  const { data: existing } = await supabase.from('empresa').select('id').limit(1).single();
  if (existing) {
    const { error } = await supabase.from('empresa').update(empresa).eq('id', existing.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from('empresa').insert(empresa);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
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
        presupuesto.numero = Math.max(...list.map(p => p.numero || 0), 0) + 1;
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
      plan_precio: presupuesto.plan?.precio || 0,
      plan_periodo: presupuesto.plan?.periodo || 'mensual',
      adicionales: presupuesto.adicionales || [],
      descuento_id: presupuesto.descuento?.id || null,
      descuento_nombre: presupuesto.descuento?.nombre || null,
      descuento_porcentaje: presupuesto.descuento?.porcentaje || 0,
      descuento_monto: presupuesto.descuentoMonto || presupuesto.descuento?.monto || 0,
      subtotal: presupuesto.subtotal || 0,
      total: presupuesto.total || 0,
      cliente_nombre: presupuesto.cliente?.nombre || '',
      cliente_empresa: presupuesto.cliente?.empresa || '',
      cliente_email: presupuesto.cliente?.email || '',
      cliente_telefono: presupuesto.cliente?.telefono || '',
      cliente_notas: presupuesto.cliente?.notas || '',
      estado: presupuesto.estado || 'borrador',
      creado_por_id: presupuesto.creadoPorId || null,
      creado_por_nombre: presupuesto.creadoPor || ''
    };
    if (presupuesto.id) {
      const { error } = await supabase.from('presupuestos').update(dbData).eq('id', presupuesto.id);
      if (error) return { success: false, error: error.message };
      return { success: true, presupuesto };
    } else {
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
  const { data, error } = await supabase.from('presupuestos').select('*').eq('id', id).single();
  if (error) return null;
  return mapPresupuestoFromDB(data);
};

// =============== UTILIDADES ===============

export const formatCurrency = (amount, currency = 'USD') => {
  if (currency === 'USD') {
    return 'USD ' + new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount || 0);
  }
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount || 0);
};

export const formatARS = (amountUSD, cotizacion) => {
  const ars = (amountUSD || 0) * (cotizacion || 1);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(ars);
};

export const saveCotizacion = async (cotizacion) => {
  if (!isSupabaseConfigured) {
    const config = getLocalConfig();
    config.cotizacionDolar = cotizacion;
    return saveLocalConfig(config);
  }
  return { success: true };
};
