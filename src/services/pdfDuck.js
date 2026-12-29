/**
 * PDF de presupuestos de Duck Gestión.
 */

import jsPDF from 'jspdf';
import { DUCK, DUCK_PLANES, DUCK_PERIODOS, fmtPesos } from '../config/productos';

const AMARILLO = [255, 220, 1];
const OSCURO = [43, 43, 47];
const GRIS = [241, 241, 245];
const TENUE = [110, 110, 118];

const cargarImagen = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
    resolve(canvas.toDataURL('image/png'));
  };
  img.onerror = () => resolve(null);
  img.src = process.env.PUBLIC_URL + src;
});

const fecha = (d) => d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const buildDuckPDF = async ({ cotizaciones, cliente, numero, createdAt }) => {
  const cot = cotizaciones[0];
  const plan = DUCK_PLANES.find(p => p.id === cot.plan?.id) || DUCK_PLANES[0];
  const periodo = DUCK_PERIODOS.find(p => p.key === cot.periodo) || DUCK_PERIODOS[0];
  const [logo, icono] = await Promise.all([cargarImagen('/duck-full.png'), cargarImagen(plan.imagen)]);

  const doc = new jsPDF();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 18;
  const CW = W - M * 2;
  const R = W - M;
  const emitido = createdAt ? new Date(createdAt) : new Date();
  const vence = new Date(emitido);
  vence.setDate(vence.getDate() + DUCK.validezDias);

  const txt = (t, x, y, { size = 10, bold = false, color = OSCURO, align = 'left' } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(t, x, y, { align });
  };
  // Salta de página si no entra el bloque
  const lugar = (y, alto) => {
    if (y + alto <= H - 20) return y;
    doc.addPage();
    return 20;
  };

  // Encabezado
  doc.setFillColor(...AMARILLO);
  doc.rect(0, 0, W, 42, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 8, 26, 26);
  txt('Duck Gestión', M + 32, 20, { size: 20, bold: true });
  txt('Tu negocio, en orden.', M + 32, 27.5, { size: 11 });
  txt('Presupuesto', R, 18, { size: 12, bold: true, align: 'right' });
  if (numero) txt(`N° ${numero}`, R, 24.5, { size: 10, align: 'right' });
  txt(fecha(emitido), R, 30.5, { size: 10, align: 'right' });
  let y = 53;

  // Cliente
  if (cliente?.nombre || cliente?.empresa) {
    const nombre = doc.setFont('helvetica', 'bold').setFontSize(13)
      .splitTextToSize([cliente.nombre, cliente.empresa].filter(Boolean).join(' - '), CW);
    txt(nombre, M, y, { size: 13, bold: true });
    y += nombre.length * 5.5;
    const contacto = [cliente.telefono, cliente.email].filter(Boolean).join('  ·  ');
    if (contacto) { txt(contacto, M, y, { size: 9.5, color: TENUE }); y += 5; }
    y += 4;
  }

  // Plan elegido
  const incluye = cot.incluye || plan.incluye;
  const filas = Math.ceil(incluye.length / 2);
  const altoPlan = 47 + filas * 7;
  doc.setFillColor(...(plan.id === 'full' ? AMARILLO : GRIS));
  doc.roundedRect(M, y, CW, altoPlan, 5, 5, 'F');
  if (icono) {
    doc.setFillColor(255, 255, 255);
    doc.circle(M + 17, y + 16, 10, 'F');
    doc.addImage(icono, 'PNG', M + 7, y + 6, 20, 20);
  }
  txt(`Plan ${plan.nombre}`, M + 32, y + 15, { size: 17, bold: true });
  txt(plan.bajada, M + 32, y + 21.5, { size: 10 });
  txt(fmtPesos(cot.total), M + 8, y + 38, { size: 22, bold: true });
  const anchoPrecio = doc.getTextWidth(fmtPesos(cot.total));
  txt('+ IVA', M + 11 + anchoPrecio, y + 38, { size: 11, bold: true });
  txt(periodo.label, R - 8, y + 32, { size: 12, bold: true, align: 'right' });
  txt(`${fmtPesos(cot.total / periodo.meses)} por mes + IVA`, R - 8, y + 38, { size: 9.5, align: 'right' });
  incluye.forEach((item, i) => {
    const x = M + 8 + (i % 2) * (CW / 2);
    const yi = y + 48 + Math.floor(i / 2) * 7;
    doc.setDrawColor(...OSCURO);
    doc.setLineWidth(0.6);
    doc.line(x, yi - 1.3, x + 1.2, yi);
    doc.line(x + 1.2, yi, x + 3.6, yi - 2.8);
    txt(item, x + 6, yi, { size: 9.5 });
  });
  y += altoPlan + 10;

  // Descuento por período
  if (cot.descuentoPlazoPct > 0) {
    txt('Precio de lista', M, y);
    txt(`${fmtPesos(cot.subtotal)} + IVA`, R, y, { align: 'right' });
    y += 6;
    txt(`Descuento ${periodo.label.toLowerCase()} (${cot.descuentoPlazoPct}%)`, M, y);
    txt(`-${fmtPesos(cot.subtotal - cot.total)}`, R, y, { align: 'right' });
    y += 6;
    txt('Total', M, y, { bold: true });
    txt(`${fmtPesos(cot.total)} + IVA`, R, y, { bold: true, align: 'right' });
    y += 11;
  }

  // Medio de pago
  txt('Medio de pago', M, y, { size: 13, bold: true });
  y += 6;
  txt(DUCK.medioPago, M, y);
  y += 11;

  if (cliente?.notas) {
    const lineas = doc.setFont('helvetica', 'normal').setFontSize(10).splitTextToSize(cliente.notas, CW);
    y = lugar(y, 12);
    txt('Notas', M, y, { size: 13, bold: true });
    y += 6;
    lineas.forEach(l => { y = lugar(y, 5); txt(l, M, y); y += 5; });
    y += 5;
  }

  // Pasos para empezar
  y = lugar(y, 40);
  txt('Empezar es fácil', M, y, { size: 13, bold: true });
  y += 5;
  const pasos = [
    ['Elegís tu plan', 'Si tenés dudas, te ayudamos.'],
    ['Nos pasás tus datos', 'Nombre, negocio, CUIT y mail.'],
    ['Te damos de alta', 'Entrás y cargás tus productos.']
  ];
  const ancho = (CW - 8) / 3;
  pasos.forEach(([titulo, detalle], i) => {
    const x = M + i * (ancho + 4);
    doc.setFillColor(...GRIS);
    doc.roundedRect(x, y, ancho, 25, 3, 3, 'F');
    doc.setFillColor(...OSCURO);
    doc.circle(x + 7, y + 7.5, 3.5, 'F');
    txt(String(i + 1), x + 7, y + 8.8, { size: 9, bold: true, color: [255, 255, 255], align: 'center' });
    txt(titulo, x + 13, y + 9, { size: 10, bold: true });
    txt(detalle, x + 4, y + 18, { size: 8.5 });
  });

  // Pie en todas las páginas
  const paginas = doc.internal.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    txt(`Válido hasta el ${fecha(vence)}. Precios en pesos + IVA.`, M, H - 10, { size: 8.5, color: TENUE });
    txt(DUCK.web, R, H - 10, { size: 9, bold: true, align: 'right' });
  }

  const limpio = (s) => (s || '').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, '').trim().replace(/\s+/g, '_');
  const partes = ['Presupuesto', numero, 'Duck', plan.nombre, limpio(cliente?.nombre), limpio(cliente?.empresa)];
  return [{ doc, fileName: `${partes.filter(Boolean).join('_')}.pdf`, planNombre: `Duck ${plan.nombre}` }];
};
