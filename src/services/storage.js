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
  planes: [
    { id: 1, nombre: 'Starter', descripcion: 'Ideal para emprendedores y negocios pequeños', precioMensual: 15000, precioAnual: 150000, color: '#42A5F5', activo: true, caracteristicas: ['Hasta 100 clientes','1 usuario','Facturación básica','Soporte por email'] },
    { id: 2, nombre: 'Profesional', descripcion: 'Para negocios en crecimiento', precioMensual: 30000, precioAnual: 300000, color: '#66BB6A', activo: true, caracteristicas: ['Hasta 500 clientes','3 usuarios','Facturación completa','Reportes avanzados','Soporte prioritario'] },
    { id: 3, nombre: 'Business', descripcion: 'Para empresas medianas', precioMensual: 55000, precioAnual: 550000, color: '#FFA726', activo: true, caracteristicas: ['Hasta 2000 clientes','10 usuarios','Facturación completa','Reportes avanzados','API acceso','Soporte telefónico'] },
    { id: 4, nombre: 'Enterprise', descripcion: 'Para grandes empresas', precioMensual: 95000, precioAnual: 950000, color: '#AB47BC', activo: true, caracteristicas: ['Clientes ilimitados','Usuarios ilimitados','Facturación completa','Reportes personalizados','API acceso completo','Soporte dedicado 24/7','Implementación asistida'] }
  ],
  adicionales: [
    { id: 1, nombre: 'Usuario adicional', precio: 5000, tipo: 'por_unidad', activo: true },
    { id: 2, nombre: 'Módulo de Stock', precio: 8000, tipo: 'fijo', activo: true },
    { id: 3, nombre: 'Módulo de E-commerce', precio: 12000, tipo: 'fijo', activo: true },
    { id: 4, nombre: 'Integración MercadoLibre', precio: 10000, tipo: 'fijo', activo: true },
    { id: 5, nombre: 'Módulo de Producción', precio: 15000, tipo: 'fijo', activo: true },
    { id: 6, nombre: 'Soporte Premium', precio: 7000, tipo: 'fijo', activo: true }
  ],
  descuentos: [
    { id: 1, nombre: 'Plan anual (ahorro)', porcentaje: 15, activo: true },
    { id: 2, nombre: 'Referido', porcentaje: 10, activo: true },
    { id: 3, nombre: 'Promoción especial', porcentaje: 20, activo: true }
  ],
  empresa: { nombre: 'Boxer Gestión', cuit: '', direccion: '', telefono: '', email: '', logo: '' }
};

// =============== LOCAL HELPERS ===============

const getLocalConfig = () => {
  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...DEFAULT_CONFIG, ...parsed, empresa: { ...DEFAULT_CONFIG.empresa, ...(parsed.empresa || {}) } };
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

export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount || 0);
};
