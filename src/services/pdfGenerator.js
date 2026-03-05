/**
 * Generador de PDF para presupuestos — Diseño moderno minimalista
 * Left-aligned layout, each cotización as a separate detailed section
 */

import jsPDF from 'jspdf';

// ===== Helpers =====
const fmtUSD = (amount) => 'USD ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
const fmtARS = (amount, cotiz) => '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format((amount || 0) * (cotiz || 1));
const BLUE = [24, 24, 27];       // #18181b near-black
const ACCENT = [0, 102, 204];    // #0066CC
const GRAY = [120, 120, 120];
const LIGHT = [200, 200, 200];
const WHITE = [255, 255, 255];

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

// ===== Draw helpers =====
const drawLine = (doc, x1, y, x2, color = LIGHT) => {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.3);
  doc.line(x1, y, x2, y);
};

const checkPage = (doc, y, needed = 50) => {
  if (y > doc.internal.pageSize.getHeight() - needed) {
    doc.addPage();
    return 20;
  }
  return y;
};

// ===== Render one cotización section =====
const renderCotizacion = (doc, cot, idx, margin, contentW, pageWidth, cotiz, y) => {
  const rightX = pageWidth - margin;
  const periodos = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
  const periodoLabel = periodos[cot.periodo] || cot.periodo || '';
  const planNombre = cot.plan?.nombre || 'Plan';
  const modulos = cot.modulos || [];
  const metodos = cot.metodosPago || [];
  const total = cot.total || 0;
  const descuento = cot.descuento || null;

  y = checkPage(doc, y, 80);

  // --- Section header: "OPCIÓN N" ---
  doc.setFillColor(...ACCENT);
  doc.roundedRect(margin, y, contentW, 8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text(`OPCI\u00d3N ${idx + 1}`, margin + 4, y + 5.5);
  doc.text(`${planNombre}  \u2014  ${periodoLabel}`, rightX - 4, y + 5.5, { align: 'right' });
  y += 13;

  // --- Módulos incluidos ---
  if (modulos.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('M\u00d3DULOS INCLUIDOS', margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BLUE);
    const modText = modulos.map(m => m.nombre).join('  \u00b7  ');
    const modLines = doc.splitTextToSize(modText, contentW);
    doc.text(modLines, margin, y);
    y += modLines.length * 3.5 + 3;
  }

  // --- Descuento ---
  if (descuento && descuento.porcentaje > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(34, 139, 34);
    doc.text(`Descuento: ${descuento.nombre} (-${descuento.porcentaje}%)`, margin, y);
    y += 5;
  }

  // --- Formas de pago table ---
  if (metodos.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('FORMAS DE INVERSI\u00d3N', margin, y);
    y += 5;

    // Table header
    drawLine(doc, margin, y, rightX, LIGHT);
    y += 1;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('Forma de Pago', margin, y + 3);
    doc.text('Total', margin + contentW * 0.48, y + 3);
    doc.text('Cuota', margin + contentW * 0.70, y + 3);
    doc.text('Recargo', rightX, y + 3, { align: 'right' });
    y += 5;
    drawLine(doc, margin, y, rightX, LIGHT);
    y += 2;

    metodos.forEach((mp) => {
      y = checkPage(doc, y, 15);
      const totalConPago = mp.total || total;
      const pct = mp.porcentaje || 0;
      const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
      const numCuotas = cuotasMatch ? parseInt(cuotasMatch[1]) : 0;
      const valorCuota = numCuotas > 0 ? totalConPago / numCuotas : 0;

      // Row
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...BLUE);
      doc.text(mp.nombre, margin, y + 3);

      // Total ARS
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(fmtARS(totalConPago, cotiz), margin + contentW * 0.48, y + 3);

      // Cuota
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...GRAY);
      if (numCuotas > 0) {
        doc.text(`${numCuotas}x ${fmtARS(valorCuota, cotiz)}`, margin + contentW * 0.70, y + 3);
      } else {
        doc.text('\u2014', margin + contentW * 0.70, y + 3);
      }

      // Recargo/Descuento
      if (pct !== 0) {
        const pctColor = pct < 0 ? [34, 139, 34] : [200, 80, 0];
        doc.setTextColor(...pctColor);
        doc.setFontSize(7.5);
        doc.text(`${pct > 0 ? '+' : ''}${pct}%`, rightX, y + 3, { align: 'right' });
      } else {
        doc.setTextColor(...GRAY);
        doc.setFontSize(7.5);
        doc.text('\u2014', rightX, y + 3, { align: 'right' });
      }

      // USD subtitle
      doc.setFontSize(6.5);
      doc.setTextColor(...GRAY);
      doc.text(fmtUSD(totalConPago), margin + contentW * 0.48, y + 7);
      if (numCuotas > 0) {
        doc.text(fmtUSD(valorCuota), margin + contentW * 0.70, y + 7);
      }

      y += 10;
      drawLine(doc, margin, y, rightX, [230, 230, 230]);
      y += 2;
    });
  } else {
    // No payment methods — just show total
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...ACCENT);
    doc.text(`Total: ${fmtARS(total, cotiz)}`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(fmtUSD(total), margin + 60, y);
    y += 7;
  }

  y += 3;
  return y;
};

// ===== Main build =====
const buildPDF = async ({ plan, periodo, adicionales, descuento, metodoPago, metodosPago, cliente, calculos, empresa, numero, cotizacionDolar, cotizaciones }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageWidth - margin * 2;
  const rightX = pageWidth - margin;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fechaVencimiento = new Date(Date.now() + 30 * 86400000).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const allMetodosPago = metodosPago && metodosPago.length > 0 ? metodosPago : (metodoPago ? [metodoPago] : []);
  let y = 0;

  // ===== HEADER IMAGE =====
  const headerData = await loadHeaderImage();
  if (headerData) {
    const imgW = pageWidth;
    const imgH = pageWidth * (200 / 1024);
    doc.addImage(headerData, 'JPEG', 0, 0, imgW, imgH);
    y = imgH + 4;
  } else {
    doc.setFillColor(...ACCENT);
    doc.rect(0, 0, pageWidth, 35, 'F');
    doc.setTextColor(...WHITE);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('BOXER', margin, 18);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('El Software para tu Casa de Repuestos', margin, 27);
    y = 40;
  }

  // ===== TITLE + DATE =====
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...BLUE);
  doc.text('Presupuesto', margin, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  if (numero) doc.text(`#${numero}`, rightX, y - 1, { align: 'right' });
  doc.text(fecha, rightX, y + 4, { align: 'right' });
  y += 10;

  // ===== DE / PARA — two columns =====
  const colRight = pageWidth / 2 + 5;
  let yL = y, yR = y;

  if (empresa && empresa.nombre) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('DE', margin, yL); yL += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...BLUE);
    doc.text(empresa.nombre, margin, yL); yL += 4;
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    if (empresa.cuit) { doc.text(`CUIT: ${empresa.cuit}`, margin, yL); yL += 3.5; }
    if (empresa.direccion) { doc.text(empresa.direccion, margin, yL); yL += 3.5; }
    if (empresa.telefono) { doc.text(empresa.telefono, margin, yL); yL += 3.5; }
    if (empresa.email) { doc.text(empresa.email, margin, yL); yL += 3.5; }
  }

  if (cliente && (cliente.nombre || cliente.empresa)) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('PARA', colRight, yR); yR += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...BLUE);
    if (cliente.nombre) { doc.text(cliente.nombre, colRight, yR); yR += 4; }
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    if (cliente.empresa) { doc.text(cliente.empresa, colRight, yR); yR += 3.5; }
    if (cliente.email) { doc.text(cliente.email, colRight, yR); yR += 3.5; }
    if (cliente.telefono) { doc.text(cliente.telefono, colRight, yR); yR += 3.5; }
  }

  y = Math.max(yL, yR) + 4;
  drawLine(doc, margin, y, rightX);
  y += 8;

  // ===== BUILD COTIZACIONES ARRAY =====
  // The main selection is always the first cotización, additional ones follow
  const allCotizaciones = [];

  // Main cotización (current selection)
  if (plan) {
    allCotizaciones.push({
      plan: { nombre: plan.nombre },
      periodo,
      modulos: adicionales || [],
      metodosPago: allMetodosPago,
      total: calculos?.total || 0,
      descuento: descuento || null
    });
  }

  // Additional cotizaciones
  if (cotizaciones && cotizaciones.length > 0) {
    cotizaciones.forEach(cot => {
      allCotizaciones.push({
        plan: cot.plan,
        periodo: cot.periodo,
        modulos: cot.modulos || [],
        metodosPago: cot.metodosPago || [],
        total: cot.total || 0,
        descuento: cot.descuento || null
      });
    });
  }

  // ===== RENDER EACH COTIZACIÓN =====
  allCotizaciones.forEach((cot, idx) => {
    y = renderCotizacion(doc, cot, idx, margin, contentW, pageWidth, cotiz, y);
  });

  // ===== COTIZACIÓN DÓLAR =====
  y = checkPage(doc, y, 25);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.text(`Cotizaci\u00f3n d\u00f3lar: $${cotiz} ARS/USD`, margin, y);
  y += 8;

  // ===== VALIDEZ =====
  y = checkPage(doc, y, 20);
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(margin, y, contentW, 8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...GRAY);
  doc.text(`Cotizaci\u00f3n v\u00e1lida hasta el ${fechaVencimiento}`, margin + contentW / 2, y + 5.5, { align: 'center' });
  y += 14;

  // ===== NOTAS =====
  if (cliente?.notas) {
    y = checkPage(doc, y, 30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('NOTAS', margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BLUE);
    const lines = doc.splitTextToSize(cliente.notas, contentW);
    doc.text(lines, margin, y);
  }

  // ===== FOOTER (every page) =====
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawLine(doc, margin, pageHeight - 15, rightX);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...GRAY);
    doc.text('Presupuesto generado por Boxer Gesti\u00f3n', margin, pageHeight - 10);
    doc.text(`${fecha}  \u00b7  P\u00e1g ${i}/${totalPages}`, rightX, pageHeight - 10, { align: 'right' });
  }

  const planNombre = plan?.nombre || allCotizaciones[0]?.plan?.nombre || 'Plan';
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
