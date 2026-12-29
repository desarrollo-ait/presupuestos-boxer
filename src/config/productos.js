/**
 * Productos que conviven en el presupuestador (Boxer y Duck Gestión).
 * Marca de cada uno, y planes y precios de Duck.
 */

export const PRODUCTOS = {
  boxer: {
    id: 'boxer', nombre: 'Boxer', titulo: 'BOXER', firma: 'Boxer Gestión',
    acento: '#0066CC', acentoSuave: '#E3F2FD', acentoHover: '#BBDEFB'
  },
  duck: {
    id: 'duck', nombre: 'Duck', titulo: 'Duck Gestión', firma: 'Duck Gestión',
    acento: '#2B2B2F', acentoSuave: '#FFF3A6', acentoHover: '#FFEB66'
  }
};

export const DUCK = {
  amarillo: '#FFDC01',
  oscuro: '#2B2B2F',
  gris: '#F1F1F5',
  web: 'duckgestion.com',
  validezDias: 15,
  medioPago: 'Contado / Transferencia'
};

// Precios mensuales de lista en pesos, + IVA (diciembre de 2026)
export const DUCK_PLANES = [
  {
    id: 'inicial', nombre: 'Inicial', precioMensual: 33000, imagen: '/duck-inicial.png',
    bajada: 'Recién salís del cascarón y del talonario.',
    incluye: ['Productos y stock', 'Ventas, cobros y presupuestos', 'Factura electrónica con ARCA', 'Caja', 'Clientes', 'Informes y estadísticas', 'Soporte técnico por mail']
  },
  {
    id: 'full', nombre: 'Full', precioMensual: 66000, imagen: '/duck-full.png',
    bajada: 'Ya hacés pie y querés ir más rápido.',
    incluye: ['Todo lo de Inicial', 'Compras y proveedores', 'Actualización masiva de precios', 'Integraciones', 'Soporte técnico por WhatsApp', 'Webinars exclusivos para clientes']
  }
];

// La contratación mínima es de tres meses: no hay período mensual
export const DUCK_PERIODOS = [
  { key: 'trimestral', label: 'Trimestral', meses: 3, descuento: 0 },
  { key: 'semestral', label: 'Semestral', meses: 6, descuento: 5 },
  { key: 'anual', label: 'Anual', meses: 12, descuento: 15 }
];

export const calcularDuck = (plan, periodo) => {
  const lista = plan.precioMensual * periodo.meses;
  const total = Math.round(lista * (100 - periodo.descuento) / 100);
  return { lista, total, ahorro: lista - total, porMes: total / periodo.meses };
};

export const fmtPesos = (n) => '$ ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(n || 0);

// Un presupuesto es de Duck si su cotización está marcada como tal; los anteriores son de Boxer
export const productoDe = (presupuesto) =>
  presupuesto?.cotizaciones?.[0]?.producto === 'duck' ? 'duck' : 'boxer';
