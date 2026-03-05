/**
 * Servicio de almacenamiento con Supabase como backend
 */

import supabase from './supabaseClient';

// =============== HELPERS ===============

// Mapea columnas snake_case de Supabase a camelCase del frontend
const mapPlanFromDB = (p) => ({
  id: p.id,
  nombre: p.nombre,
  descripcion: p.descripcion || '',
  precioMensual: parseFloat(p.precio_mensual),
  precioAnual: parseFloat(p.precio_anual),
  color: p.color,
  activo: p.activo,
  caracteristicas: p.caracteristicas || [],
  orden: p.orden
});

const mapPlanToDB = (p) => ({
  nombre: p.nombre,
  descripcion: p.descripcion || '',
  precio_mensual: p.precioMensual,
  precio_anual: p.precioAnual,
  color: p.color,
  activo: p.activo,
  caracteristicas: p.caracteristicas || [],
  orden: p.orden || 0
});

const mapAdicionalFromDB = (a) => ({
  id: a.id,
  nombre: a.nombre,
  precio: parseFloat(a.precio),
  tipo: a.tipo,
  activo: a.activo
});

const mapPresupuestoFromDB = (p) => ({
  id: p.id,
  numero: p.numero,
  plan: {
    id: p.plan_id,
    nombre: p.plan_nombre,
    precio: parseFloat(p.plan_precio),
    periodo: p.plan_periodo
  },
  adicionales: p.adicionales || [],
  descuento: p.descuento_nombre ? {
    id: p.descuento_id,
    nombre: p.descuento_nombre,
    porcentaje: parseFloat(p.descuento_porcentaje),
    monto: parseFloat(p.descuento_monto)
  } : null,
  subtotal: parseFloat(p.subtotal),
  descuentoMonto: parseFloat(p.descuento_monto || 0),
  total: parseFloat(p.total),
  cliente: {
    nombre: p.cliente_nombre || '',
    empresa: p.cliente_empresa || '',
    email: p.cliente_email || '',
    telefono: p.cliente_telefono || '',
    notas: p.cliente_notas || ''
  },
  estado: p.estado,
  creadoPor: p.creado_por_nombre || '',
  createdAt: p.created_at,
  updatedAt: p.updated_at
});

// =============== CONFIGURACIÓN (agrupada) ===============

export const getConfig = async () => {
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
      descuentos: (descuentosRes.data || []).map(d => ({
        id: d.id, nombre: d.nombre, porcentaje: parseFloat(d.porcentaje), activo: d.activo
      })),
      empresa: empresaRes.data || { nombre: 'Boxer Gestión', cuit: '', direccion: '', telefono: '', email: '', logo: '' }
    };
  } catch (e) {
    console.error('Error al obtener config:', e);
    return { planes: [], adicionales: [], descuentos: [], empresa: { nombre: 'Boxer Gestión' } };
  }
};

export const saveConfig = async (config) => {
  // saveConfig ahora no es necesario como operación única; cada sección se guarda individualmente
  // Se mantiene para compatibilidad pero delega a saveEmpresa
  if (config.empresa) {
    return saveEmpresa(config.empresa);
  }
  return { success: true };
};

// =============== PLANES ===============

export const getPlanes = async () => {
  const { data, error } = await supabase.from('planes').select('*').order('orden');
  if (error) { console.error('Error planes:', error); return []; }
  return (data || []).map(mapPlanFromDB);
};

export const savePlan = async (plan) => {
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
  const { error } = await supabase.from('planes').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== ADICIONALES ===============

export const getAdicionales = async () => {
  const { data, error } = await supabase.from('adicionales').select('*').order('id');
  if (error) { console.error('Error adicionales:', error); return []; }
  return (data || []).map(mapAdicionalFromDB);
};

export const saveAdicional = async (adicional) => {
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
  const { error } = await supabase.from('adicionales').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== DESCUENTOS ===============

export const getDescuentos = async () => {
  const { data, error } = await supabase.from('descuentos').select('*').order('id');
  if (error) { console.error('Error descuentos:', error); return []; }
  return (data || []).map(d => ({ id: d.id, nombre: d.nombre, porcentaje: parseFloat(d.porcentaje), activo: d.activo }));
};

export const saveDescuento = async (descuento) => {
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
  const { error } = await supabase.from('descuentos').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

// =============== EMPRESA ===============

export const getEmpresa = async () => {
  const { data, error } = await supabase.from('empresa').select('*').limit(1).single();
  if (error) { console.error('Error empresa:', error); return { nombre: 'Boxer Gestión' }; }
  return data;
};

export const saveEmpresa = async (empresa) => {
  // Upsert: actualizar si existe, insertar si no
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
  const { data, error } = await supabase
    .from('presupuestos')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) { console.error('Error presupuestos:', error); return []; }
  return (data || []).map(mapPresupuestoFromDB);
};

export const savePresupuesto = async (presupuesto) => {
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
  const { error } = await supabase.from('presupuestos').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  return { success: true };
};

export const getPresupuestoById = async (id) => {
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
