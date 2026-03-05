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

const buildPDF = async ({ plan, periodo, adicionales, descuento, metodoPago, metodosPago, cliente, calculos, empresa, numero, cotizacionDolar, cotizaciones }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const centerX = pageWidth / 2;
  const margin = 20;
  const contentW = pageWidth - margin * 2;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fechaVencimiento = new Date(Date.now() + 30 * 86400000).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  // Combine metodosPago array with legacy metodoPago
  const allMetodosPago = metodosPago && metodosPago.length > 0 ? metodosPago : (metodoPago ? [metodoPago] : []);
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
  const colLeft = margin;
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

  y = Math.max(yLeft, yRight) + 5;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // ===== Plan y modulos =====
  const planNombre = plan?.nombre || 'Plan';
  const periodos = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
  const periodoLabel = periodos[periodo] || periodo;

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(55, 81, 207);
  doc.text(planNombre, centerX, y, { align: 'center' });
  y += 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(`Servicio ${periodoLabel.toUpperCase()}`, centerX, y, { align: 'center' });
  y += 7;

  // Modules as inline list
  if (adicionales && adicionales.length > 0) {
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.setFont('helvetica', 'bold');
    doc.text('Incluye:', margin, y);
    doc.setFont('helvetica', 'normal');
    const modText = adicionales.map(a => a.nombre).join('  \u00b7  ');
    const lines = doc.splitTextToSize(modText, contentW - 20);
    doc.text(lines, margin + 18, y);
    y += lines.length * 4 + 4;
  }

  // ===== TOTAL box =====
  const boxH = 24;
  doc.setDrawColor(55, 81, 207);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentW, boxH, 3, 3, 'S');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text(`INVERSI\u00d3N ${periodoLabel.toUpperCase()}:`, centerX, y + 8, { align: 'center' });

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(55, 81, 207);
  doc.text(fmtUSD(calculos?.total || 0), centerX, y + 17, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(130, 130, 130);
  doc.text(fmtARS(calculos?.total || 0, cotiz), centerX, y + 22, { align: 'center' });

  y += boxH + 5;

  // Descuento
  if (descuento && calculos?.descuento > 0) {
    doc.setFontSize(8);
    doc.setTextColor(34, 139, 34);
    doc.setFont('helvetica', 'normal');
    doc.text(`Descuento: ${descuento.nombre} (-${descuento.porcentaje}%) \u2014 Ahorro: ${fmtUSD(calculos.descuento)}`, centerX, y, { align: 'center' });
    y += 6;
  }

  // ===== FORMAS DE INVERSI\u00d3N (multiple payment methods) =====
  if (allMetodosPago.length > 0) {
    y += 3;
    doc.setFillColor(230, 126, 34);
    const bannerW = 90;
    doc.roundedRect(centerX - bannerW / 2, y - 4, bannerW, 9, 2, 2, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('FORMAS DE INVERSI\u00d3N', centerX, y + 2, { align: 'center' });
    y += 12;

    allMetodosPago.forEach((mp) => {
      const totalConPago = mp.total || calculos?.total || 0;
      const metodoNombre = mp.nombre.toUpperCase();

      // Separator line between methods
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.line(margin + 20, y - 2, pageWidth - margin - 20, y - 2);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(metodoNombre, centerX, y + 2, { align: 'center' });
      y += 8;

      doc.setFontSize(12);
      doc.setTextColor(55, 81, 207);
      doc.text(fmtARS(totalConPago, cotiz), centerX, y, { align: 'center' });
      y += 4;
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text(`(${fmtUSD(totalConPago)})`, centerX, y, { align: 'center' });
      y += 5;

      // Installments
      const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
      if (cuotasMatch) {
        const numCuotas = parseInt(cuotasMatch[1]);
        const valorCuota = totalConPago / numCuotas;
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        doc.text(`C/CUOTA: ${fmtUSD(valorCuota)}  (${fmtARS(valorCuota, cotiz)})`, centerX, y, { align: 'center' });
        y += 5;
      }

      if (mp.porcentaje && mp.porcentaje !== 0) {
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        const signo = mp.porcentaje > 0 ? '+' : '';
        doc.text(`${signo}${mp.porcentaje}% incluido`, centerX, y, { align: 'center' });
        y += 4;
      }

      y += 3;
    });
  }

  // ===== Cotizaci\u00f3n =====
  y += 2;
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text(`Cotizaci\u00f3n d\u00f3lar: $${cotiz} ARS/USD`, centerX, y, { align: 'center' });
  y += 5;

  // ===== Validez banner =====
  y += 2;
  doc.setFillColor(55, 81, 207);
  doc.roundedRect(margin, y, contentW, 9, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`COTIZACI\u00d3N V\u00c1LIDA HASTA EL ${fechaVencimiento}`, centerX, y + 6, { align: 'center' });
  y += 15;

  // ===== Cotizaciones adicionales (multi-cotizaci\u00f3n) =====
  if (cotizaciones && cotizaciones.length > 0) {
    // Check if we need a new page
    if (y > pageHeight - 80) { doc.addPage(); y = 20; }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(55, 81, 207);
    doc.text('OPCIONES ADICIONALES', centerX, y, { align: 'center' });
    y += 8;

    cotizaciones.forEach((cot, idx) => {
      if (y > pageHeight - 50) { doc.addPage(); y = 20; }

      doc.setDrawColor(55, 81, 207);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentW, 22, 2, 2, 'S');

      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(55, 81, 207);
      doc.text(`Opci\u00f3n ${idx + 1}: ${cot.plan.nombre} \u2014 ${cot.periodoLabel}`, margin + 4, y + 7);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      const mods = (cot.modulos || []).map(m => m.nombre).join(' \u00b7 ');
      const modLines = doc.splitTextToSize(mods, contentW - 60);
      doc.text(modLines, margin + 4, y + 13);

      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(55, 81, 207);
      doc.text(fmtUSD(cot.total), pageWidth - margin - 4, y + 10, { align: 'right' });
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text(fmtARS(cot.total, cotiz), pageWidth - margin - 4, y + 16, { align: 'right' });

      y += 27;
    });
  }

  // ===== Notas =====
  if (cliente?.notas) {
    if (y > pageHeight - 40) { doc.addPage(); y = 20; }
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('Notas:', margin, y);
    doc.setFont('helvetica', 'normal');
    y += 4;
    const lines = doc.splitTextToSize(cliente.notas, contentW);
    doc.text(lines, margin, y);
  }

  // ===== Footer =====
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, pageHeight - 18, pageWidth - margin, pageHeight - 18);
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('Presupuesto generado por Boxer Gesti\u00f3n', margin, pageHeight - 12);
  doc.text(`Fecha: ${fecha}`, pageWidth - margin, pageHeight - 12, { align: 'right' });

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
