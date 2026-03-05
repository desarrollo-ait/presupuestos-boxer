/**
 * Generador de PDF para presupuestos
 * Usa imagen de header y muestra precios en USD + ARS
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const fmtUSD = (amount) => {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
};

const fmtARS = (amount, cotiz) => {
  const ars = (amount || 0) * (cotiz || 1);
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(ars);
};

const loadHeaderImage = () => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(null);
    img.src = process.env.PUBLIC_URL + '/header-presupuesto.jpg';
  });
};

const buildPDF = async ({ plan, periodo, adicionales, descuento, metodoPago, cliente, calculos, empresa, numero, cotizacionDolar }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fechaVencimiento = new Date(Date.now() + 30 * 86400000).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  let y = 0;

  // ===== HEADER con imagen =====
  const headerData = await loadHeaderImage();
  if (headerData) {
    const imgW = pageWidth;
    const imgH = pageWidth * (200 / 1024);
    doc.addImage(headerData, 'JPEG', 0, 0, imgW, imgH);
    y = imgH + 5;
  } else {
    doc.setFillColor(55, 81, 207);
    doc.rect(0, 0, pageWidth, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('BOXER', 20, 20);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('El Software para tu Casa de Repuestos', 20, 30);
    y = 45;
  }

  // ===== Título "Presupuesto" y fecha =====
  doc.setTextColor(0, 102, 204);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Presupuesto', 20, y + 5);
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  if (numero) doc.text(`#${numero}`, pageWidth - 20, y, { align: 'right' });
  doc.text(`Fecha: ${fecha}`, pageWidth - 20, y + 5, { align: 'right' });
  y += 15;

  // ===== Datos empresa y cliente lado a lado =====
  const colLeft = 20;
  const colRight = pageWidth / 2 + 10;
  let yLeft = y, yRight = y;

  doc.setTextColor(0, 0, 0);
  if (empresa && empresa.nombre) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('DE:', colLeft, yLeft); yLeft += 5;
    doc.setFont('helvetica', 'normal');
    doc.text(empresa.nombre, colLeft, yLeft); yLeft += 4;
    if (empresa.cuit) { doc.text(`CUIT: ${empresa.cuit}`, colLeft, yLeft); yLeft += 4; }
    if (empresa.direccion) { doc.text(empresa.direccion, colLeft, yLeft); yLeft += 4; }
    if (empresa.telefono) { doc.text(`Tel: ${empresa.telefono}`, colLeft, yLeft); yLeft += 4; }
    if (empresa.email) { doc.text(empresa.email, colLeft, yLeft); yLeft += 4; }
  }

  if (cliente && (cliente.nombre || cliente.empresa)) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('PARA:', colRight, yRight); yRight += 5;
    doc.setFont('helvetica', 'normal');
    if (cliente.nombre) { doc.text(cliente.nombre, colRight, yRight); yRight += 4; }
    if (cliente.empresa) { doc.text(cliente.empresa, colRight, yRight); yRight += 4; }
    if (cliente.email) { doc.text(cliente.email, colRight, yRight); yRight += 4; }
    if (cliente.telefono) { doc.text(`Tel: ${cliente.telefono}`, colRight, yRight); yRight += 4; }
  }

  y = Math.max(yLeft, yRight) + 8;
  doc.setDrawColor(200, 200, 200);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // ===== Plan y módulos (SIN precios individuales) =====
  const planNombre = plan?.nombre || 'Plan';
  const periodos = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
  const periodoLabel = periodos[periodo] || periodo;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(55, 81, 207);
  doc.text(planNombre, centerX, y, { align: 'center' });
  y += 7;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(`Servicio ${periodoLabel.toUpperCase()}`, centerX, y, { align: 'center' });
  y += 8;

  // Lista de módulos incluidos (solo nombres, sin precios)
  if (adicionales && adicionales.length > 0) {
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.setFont('helvetica', 'bold');
    doc.text('Módulos incluidos:', 20, y);
    y += 5;
    doc.setFont('helvetica', 'normal');

    const modNames = adicionales.map(a => a.nombre);
    const modText = modNames.join('  ·  ');
    const lines = doc.splitTextToSize(modText, pageWidth - 40);
    doc.text(lines, 20, y);
    y += lines.length * 4.5 + 5;
  }

  // ===== TOTAL principal (centrado, grande) =====
  doc.setDrawColor(55, 81, 207);
  doc.setLineWidth(0.5);
  doc.roundedRect(25, y, pageWidth - 50, 30, 3, 3, 'S');

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text(`INVERSIÓN ${periodoLabel.toUpperCase()}:`, centerX, y + 9, { align: 'center' });

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(55, 81, 207);
  doc.text(fmtUSD(calculos?.total || 0), centerX, y + 20, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(130, 130, 130);
  doc.text(fmtARS(calculos?.total || 0, cotiz), centerX, y + 27, { align: 'center' });

  y += 38;

  // ===== Descuento (si aplica) =====
  if (descuento && calculos?.descuento > 0) {
    doc.setFontSize(9);
    doc.setTextColor(34, 139, 34);
    doc.setFont('helvetica', 'normal');
    doc.text(`Descuento aplicado: ${descuento.nombre} (-${descuento.porcentaje}%) — Ahorro: ${fmtUSD(calculos.descuento)}`, centerX, y, { align: 'center' });
    y += 8;
  }

  // ===== FORMAS DE INVERSIÓN (método de pago) =====
  if (metodoPago) {
    y += 5;
    // Título naranja estilo screenshot
    doc.setFillColor(230, 126, 34);
    doc.roundedRect(centerX - 45, y - 5, 90, 10, 2, 2, 'F');
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('FORMAS DE INVERSIÓN', centerX, y + 2, { align: 'center' });
    y += 14;

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    const metodoNombre = metodoPago.nombre.toUpperCase();
    const totalConPago = calculos?.total || 0;

    // Método de pago con total
    doc.text(`${metodoNombre}:`, centerX, y, { align: 'center' });
    y += 7;
    doc.setFontSize(13);
    doc.setTextColor(55, 81, 207);
    doc.text(fmtARS(totalConPago, cotiz), centerX, y, { align: 'center' });
    y += 5;
    doc.setFontSize(9);
    doc.setTextColor(130, 130, 130);
    doc.text(`(${fmtUSD(totalConPago)})`, centerX, y, { align: 'center' });
    y += 7;

    // Si tiene cuotas (detectar del nombre)
    const cuotasMatch = metodoPago.nombre.match(/(\d+)\s*cuota/i);
    if (cuotasMatch) {
      const numCuotas = parseInt(cuotasMatch[1]);
      const valorCuota = totalConPago / numCuotas;
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      doc.text(`C/CUOTA: ${fmtUSD(valorCuota)}  (${fmtARS(valorCuota, cotiz)})`, centerX, y, { align: 'center' });
      y += 8;
    }

    if (metodoPago.porcentaje && metodoPago.porcentaje !== 0) {
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      const signo = metodoPago.porcentaje > 0 ? '+' : '';
      doc.text(`Financiación: ${signo}${metodoPago.porcentaje}% incluido`, centerX, y, { align: 'center' });
      y += 6;
    }
  }

  // ===== Cotización =====
  y += 5;
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text(`Cotización dólar: $${cotiz} ARS/USD`, centerX, y, { align: 'center' });
  y += 6;

  // ===== Validez (banner) =====
  y += 3;
  doc.setFillColor(55, 81, 207);
  doc.roundedRect(25, y, pageWidth - 50, 10, 2, 2, 'F');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`COTIZACIÓN Y PROMOCIÓN VÁLIDA HASTA EL ${fechaVencimiento}`, centerX, y + 7, { align: 'center' });
  y += 18;

  // ===== Notas =====
  if (cliente?.notas) {
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Notas:', 20, y);
    doc.setFont('helvetica', 'normal');
    y += 5;
    const lines = doc.splitTextToSize(cliente.notas, pageWidth - 40);
    doc.text(lines, 20, y);
  }

  // ===== Footer =====
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(200, 200, 200);
  doc.line(20, pageHeight - 20, pageWidth - 20, pageHeight - 20);
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Presupuesto generado por Boxer Gestión', 20, pageHeight - 14);
  doc.text(`Fecha: ${fecha}`, pageWidth - 20, pageHeight - 14, { align: 'right' });

  const fileName = numero
    ? `Presupuesto_${numero}_${planNombre}.pdf`
    : `Presupuesto_${planNombre}_${fecha.replace(/\//g, '-')}.pdf`;

  return { doc, fileName };
};

// Descargar PDF
export const generarPDF = async (data) => {
  const { doc, fileName } = await buildPDF(data);
  doc.save(fileName);
};

// Obtener blob del PDF para compartir via WhatsApp / Email
export const generarPDFBlob = async (data) => {
  const { doc, fileName } = await buildPDF(data);
  const blob = doc.output('blob');
  return { blob, fileName };
};
