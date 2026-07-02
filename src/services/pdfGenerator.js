/**
 * Generador de PDF para presupuestos — Diseño moderno minimalista
 * Left-aligned layout, each cotización as a separate detailed section
 * One PDF per plan, description shown once per PDF
 */

import jsPDF from 'jspdf';

// ===== Helpers =====
const fmtARS = (amount, cotiz) => '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format((amount || 0) * (cotiz || 1));
const fmtUSD = (amount) => 'USD ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
const BLUE = [24, 24, 27];       // #18181b near-black
const ACCENT = [0, 102, 204];    // #0066CC
const GRAY = [120, 120, 120];
const LIGHT = [200, 200, 200];
const WHITE = [255, 255, 255];

// ===== Plan descriptions =====
const PLAN_DESCRIPTIONS = {
  'común': [
    { bold: 'Servicio Básico de Soporte Técnico por Whatsapp e Implementación' },
    { text: 'La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones de 30 min por semana durante el primer mes.' }
  ],
  'super': [
    { bold: 'Servicios Super' },
    { bold: 'Servicio Avanzado de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico por Whatsapp' },
    { text: 'La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y capacitaciones (de 4 a 6 capacitaciones) de 1 hora por semana durante los primeros 2 meses.' },
    { bold: 'Funcionalidad Artículo Padre / Agrupación de Artículos' },
    { text: 'Con esta nueva funcionalidad el sistema te permite vincular artículos y asociarles códigos de tus listas de precios que te faciliten tanto la venta como la comparativa de precios.' },
    { bullet: 'Prioridad MEDIA para Sugerencias' },
    { bullet: 'Servidores en EEUU' },
    { bullet: 'Cantidad de proveedores con imágenes de forma ILIMITADA' },
    { text: 'Cromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors' },
    { bullet: 'Actualizaciones de funcionalidades de forma semanal' },
    { bullet: 'Posibilidad de tener diferentes márgenes de descuento y de recargo para Listas de Precios' }
  ],
  'premium': [
    { bold: 'Servicios Premium' },
    { bold: 'Servicio Premium de Implementación (Capacitaciones y puesta a punto del sistema) y Soporte técnico' },
    { text: 'La implementación incluye puesta a punto del sistema, migraciones, videos explicativos y 10 capacitaciones de hasta 1 hora de duración por semana durante el primer mes sumado a 2 meses de seguimiento con reuniones más cortas para dudas puntuales.' },
    { text: 'Primero se hará una reunión de "Kick Off" con el implementador para planificar en conjunto cómo será la incorporación del sistema al local y al equipo de trabajo.' },
    { bullet: 'Prioridad ALTA para Sugerencias' },
    { bullet: 'Actualizaciones de funcionalidades de forma semanal' },
    { bullet: 'Acceso a la Comunidad Boxer y sus capacitaciones' },
    { bullet: 'Cantidad de proveedores con imágenes de forma ILIMITADA' },
    { text: 'Cromosol, Expoyer, BBA, A B C, DM Compras, Taranto, Autocor, Zerbini, Dercli, Arcore, Autopartes Juniors' },
    { bold: 'Funcionalidad Artículo Padre / Agrupación de Artículos' }
  ]
};

const GARANTIA_EXITO = {
  titulo: 'Garantía de Éxito',
  texto: 'El cliente puede pedir la total devolución de dinero dentro de los primeros 60 días de uso con la condición de que el mismo asista a las primeras 4 capacitaciones dentro de ese período de tiempo.'
};

// Render rich description blocks
const renderDescriptionBlocks = (doc, blocks, margin, contentW, y) => {
  blocks.forEach(block => {
    y = checkPage(doc, y, 16);
    if (block.bold) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...ACCENT);
      const lines = doc.splitTextToSize(block.bold, contentW);
      doc.text(lines, margin, y);
      y += lines.length * 4.5 + 2;
    } else if (block.bullet) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...BLUE);
      const lines = doc.splitTextToSize('•  ' + block.bullet, contentW - 5);
      doc.text(lines, margin + 3, y);
      y += lines.length * 4 + 1.5;
    } else if (block.text) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      const lines = doc.splitTextToSize(block.text, contentW);
      doc.text(lines, margin, y);
      y += lines.length * 4 + 2.5;
    }
  });
  return y;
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

// ===== Render one cotización section (sin descripción del plan) =====
const renderCotizacion = (doc, cot, idx, margin, contentW, pageWidth, cotiz, y) => {
  const rightX = pageWidth - margin;
  const periodos = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
  const periodoLabel = periodos[cot.periodo] || cot.periodo || '';
  const planNombre = cot.plan?.nombre || 'Plan';
  const modulos = cot.modulos || [];
  const allModulos = cot.allModulos || null;
  const metodos = cot.metodosPago || [];
  const total = cot.total || 0;
  const subtotal = cot.subtotal || total;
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

  // --- Módulos: multi-column layout showing included (bold) and not-included (gray strikethrough) ---
  const displayModules = allModulos || modulos.map(m => ({ ...m, incluido: true }));
  if (displayModules.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('M\u00d3DULOS', margin, y);
    y += 5;

    const cols = 3;
    const colW = contentW / cols;
    const lineH = 4.2;
    const rows = Math.ceil(displayModules.length / cols);
    const startY = y;

    displayModules.forEach((mod, mi) => {
      const col = Math.floor(mi / rows);
      const row = mi % rows;
      const xPos = margin + col * colW;
      const yPos = startY + row * lineH;

      if (yPos > doc.internal.pageSize.getHeight() - 30) return; // safety

      const isIncluded = mod.incluido !== undefined ? mod.incluido : true;
      if (isIncluded) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(...BLUE);
        doc.text('\u2713 ' + mod.nombre, xPos, yPos);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(180, 180, 180);
        doc.text('\u2717 ' + mod.nombre, xPos, yPos);
        // strikethrough line
        const textW = doc.getTextWidth('\u2717 ' + mod.nombre);
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.25);
        doc.line(xPos, yPos - 1, xPos + textW, yPos - 1);
      }
    });

    y = startY + rows * lineH + 3;
  }

  // --- Subtotal / Descuento / Total ---
  if (descuento && descuento.porcentaje > 0) {
    const descuentoMonto = subtotal - total;
    y = checkPage(doc, y, 28);

    // Subtotal (bruto)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text('Subtotal:', margin, y);
    doc.setFont('helvetica', 'bold');
    doc.text(fmtARS(subtotal, cotiz) + ' + IVA', margin + contentW * 0.48, y);
    y += 5;

    // Descuento
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(34, 139, 34);
    doc.text(`Descuento: ${descuento.nombre} (-${descuento.porcentaje}%)`, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.text(`-${fmtARS(descuentoMonto, cotiz)}`, margin + contentW * 0.48, y);
    y += 5;

    // Total neto
    drawLine(doc, margin, y, margin + contentW * 0.70, LIGHT);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...ACCENT);
    doc.text('Total:', margin, y);
    doc.text(fmtARS(total, cotiz) + ' + IVA', margin + contentW * 0.48, y);
    y += 7;
  }

  // --- Formas de pago table (with IVA) ---
  if (metodos.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('FORMAS DE INVERSI\u00d3N', margin, y);
    y += 5;

    // Check if any method has a percentage adjustment
    const hasAnyPct = metodos.some(mp => (mp.porcentaje || 0) !== 0);

    // Table header
    drawLine(doc, margin, y, rightX, LIGHT);
    y += 1;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('Forma de Pago', margin, y + 3);
    if (hasAnyPct) {
      doc.text('Precio Base', margin + contentW * 0.30, y + 3);
      doc.text('Dto / Rec', margin + contentW * 0.54, y + 3);
      doc.text('Total', margin + contentW * 0.72, y + 3);
    } else {
      doc.text('Total', margin + contentW * 0.48, y + 3);
      doc.text('Cuota', margin + contentW * 0.70, y + 3);
    }
    y += 5;
    drawLine(doc, margin, y, rightX, LIGHT);
    y += 2;

    metodos.forEach((mp) => {
      y = checkPage(doc, y, 20);
      const totalBase = mp.total || total;
      const isStripe = /stripe/i.test(mp.nombre);
      const pct = mp.porcentaje || 0;
      const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
      const numCuotas = cuotasMatch ? parseInt(cuotasMatch[1]) : 0;
      const valorCuota = numCuotas > 0 ? totalBase / numCuotas : 0;

      // Nombre
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...BLUE);
      doc.text(mp.nombre, margin, y + 3);

      if (hasAnyPct) {
        // Layout con desglose: Precio Base | Dto/Rec | Total
        // Precio base (antes del ajuste del método de pago)
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...GRAY);
        if (isStripe) {
          doc.text(fmtUSD(total), margin + contentW * 0.30, y + 3);
        } else {
          doc.text(fmtARS(total, cotiz) + ' + IVA', margin + contentW * 0.30, y + 3);
        }

        // Descuento/Recargo
        if (pct !== 0) {
          const montoAjuste = total * Math.abs(pct) / 100;
          const pctColor = pct < 0 ? [34, 139, 34] : [200, 80, 0];
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...pctColor);
          const signo = pct < 0 ? '-' : '+';
          doc.text(`${pct > 0 ? '+' : ''}${pct}% (${signo}${fmtARS(montoAjuste, cotiz)})`, margin + contentW * 0.54, y + 3);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...GRAY);
          doc.text('\u2014', margin + contentW * 0.54, y + 3);
        }

        // Total final
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...ACCENT);
        if (isStripe) {
          doc.text(fmtUSD(totalBase), margin + contentW * 0.72, y + 3);
        } else {
          doc.text(fmtARS(totalBase, cotiz) + ' + IVA', margin + contentW * 0.72, y + 3);
        }

        // Cuota debajo si aplica
        if (numCuotas > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(...GRAY);
          const cuotaStr = isStripe ? fmtUSD(valorCuota) : fmtARS(valorCuota, cotiz) + ' + IVA';
          doc.text(`${numCuotas} cuotas de ${cuotaStr}`, margin + contentW * 0.72, y + 8);
          y += 5;
        }
      } else {
        // Layout simple sin descuentos: Total | Cuota
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...ACCENT);
        if (isStripe) {
          doc.text(fmtUSD(totalBase), margin + contentW * 0.48, y + 3);
        } else {
          doc.text(fmtARS(totalBase, cotiz) + ' + IVA', margin + contentW * 0.48, y + 3);
        }

        // Cuota
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...GRAY);
        if (numCuotas > 0) {
          const cuotaStr = isStripe ? fmtUSD(valorCuota) : fmtARS(valorCuota, cotiz) + ' + IVA';
          doc.text(`${numCuotas}x ${cuotaStr}`, margin + contentW * 0.70, y + 3);
        } else {
          doc.text('\u2014', margin + contentW * 0.70, y + 3);
        }
      }

      y += 10;
      drawLine(doc, margin, y, rightX, [230, 230, 230]);
      y += 2;
    });
  } else {
    // No payment methods — just show total with IVA
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...ACCENT);
    doc.text(`Total: ${fmtARS(total, cotiz)} + IVA`, margin, y);
    y += 7;
  }

  y += 3;
  return y;
};

// ===== Build one PDF document for a single plan group =====
const buildDocForPlanGroup = (planNombre, groupCots, { cliente, numero, cotizacionDolar }, headerData) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageWidth - margin * 2;
  const rightX = pageWidth - margin;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fechaVencimiento = new Date(Date.now() + 30 * 86400000).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  let y = 0;

  // ===== HEADER IMAGE =====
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

  if (numero) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...ACCENT);
    doc.text(`N\u00b0 ${numero}`, rightX, y - 1, { align: 'right' });
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text(fecha, rightX, y + 4, { align: 'right' });
  y += 9;

  // ===== PLAN NAME (same size as title) =====
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...ACCENT);
  doc.text(planNombre, margin, y + 5);
  y += 12;

  // ===== PARA (client info, inline) =====
  if (cliente && (cliente.nombre || cliente.empresa)) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    const paraLabel = 'PARA:  ';
    doc.text(paraLabel, margin, y);
    const paraLabelW = doc.getTextWidth(paraLabel);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...BLUE);
    doc.text(cliente.nombre || '', margin + paraLabelW, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    const details = [cliente.empresa, cliente.telefono, cliente.email].filter(Boolean).join('  \u00b7  ');
    if (details) { doc.text(details, margin, y); y += 4; }
  }

  drawLine(doc, margin, y, rightX);
  y += 6;

  // ===== PLAN DESCRIPTION (una sola vez por PDF) =====
  const planKey = planNombre.toLowerCase().replace(/plan\s*/i, '').trim();
  const descBlocks = PLAN_DESCRIPTIONS[planKey];
  if (descBlocks) {
    y = renderDescriptionBlocks(doc, descBlocks, margin, contentW, y);
    y += 4;
    drawLine(doc, margin, y, rightX);
    y += 6;
  }

  // ===== RENDER EACH COTIZACIÓN =====
  groupCots.forEach((cot, idx) => {
    y = renderCotizacion(doc, cot, idx, margin, contentW, pageWidth, cotiz, y);
  });

  // ===== GARANTÍA DE ÉXITO =====
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  const garantiaLines = doc.splitTextToSize(GARANTIA_EXITO.texto, contentW - 8);
  const boxH = 10 + garantiaLines.length * 3.2 + 4;
  y = checkPage(doc, y, boxH + 5);
  doc.setFillColor(240, 249, 240);
  doc.roundedRect(margin, y, contentW, boxH, 1.5, 1.5, 'F');
  doc.setDrawColor(76, 175, 80);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentW, boxH, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(46, 125, 50);
  doc.text(GARANTIA_EXITO.titulo, margin + 4, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.text(garantiaLines, margin + 4, y + 10);
  y += boxH + 4;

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

  const sanitize = (s) => (s || '').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, '').trim().replace(/\s+/g, '_');
  const clientePart = [sanitize(cliente?.nombre), sanitize(cliente?.empresa)].filter(Boolean).join('_');
  const fileName = numero
    ? `Presupuesto_${numero}_${planNombre}${clientePart ? '_' + clientePart : ''}.pdf`
    : `Presupuesto_${planNombre}${clientePart ? '_' + clientePart : ''}_${fecha.replace(/\//g, '-')}.pdf`;

  return { doc, fileName, planNombre };
};

// ===== Main build: agrupa cotizaciones por plan y genera un PDF por grupo =====
export const buildPDF = async ({ plan, periodo, adicionales, descuento, metodoPago, metodosPago, cliente, calculos, empresa, numero, cotizacionDolar, cotizaciones }) => {
  const allMetodosPago = metodosPago && metodosPago.length > 0 ? metodosPago : (metodoPago ? [metodoPago] : []);

  // Build flat list of all cotizaciones
  const allCotizaciones = [];
  if (cotizaciones && cotizaciones.length > 0) {
    cotizaciones.forEach(cot => {
      allCotizaciones.push({
        plan: cot.plan,
        periodo: cot.periodo,
        modulos: cot.modulos || [],
        allModulos: cot.allModulos || null,
        metodosPago: cot.metodosPago || [],
        total: cot.total || 0,
        subtotal: cot.subtotal || cot.total || 0,
        descuento: cot.descuento || null
      });
    });
  } else if (plan) {
    allCotizaciones.push({
      plan: { nombre: plan.nombre },
      periodo,
      modulos: adicionales || [],
      metodosPago: allMetodosPago,
      total: calculos?.total || 0,
      subtotal: calculos?.subtotal || calculos?.total || 0,
      descuento: descuento || null
    });
  }

  // Group cotizaciones by plan name (preserving order of first appearance)
  const planOrder = [];
  const planGroups = new Map();
  allCotizaciones.forEach(cot => {
    const planNombre = cot.plan?.nombre || 'Plan';
    if (!planGroups.has(planNombre)) {
      planGroups.set(planNombre, []);
      planOrder.push(planNombre);
    }
    planGroups.get(planNombre).push(cot);
  });

  // Load header image once (shared across all PDFs)
  const headerData = await loadHeaderImage();

  // Build one PDF per plan group
  const sharedData = { cliente, numero, cotizacionDolar };
  const results = planOrder.map(planNombre =>
    buildDocForPlanGroup(planNombre, planGroups.get(planNombre), sharedData, headerData)
  );

  return results;
};

// Descargar PDF(s) — one per plan group, triggered via anchor click
export const generarPDF = async (data) => {
  const results = await buildPDF(data);
  results.forEach(({ doc, fileName }) => {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  });
};

// Obtener blob(s) del PDF para compartir via WhatsApp / Email
export const generarPDFBlob = async (data) => {
  const results = await buildPDF(data);
  return results.map(({ doc, fileName }) => ({ blob: doc.output('blob'), fileName }));
};
