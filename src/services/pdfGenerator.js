/**
 * Generador de PDF para presupuestos — Diseño moderno minimalista
 * Left-aligned layout, each cotización as a separate detailed section
 */

import jsPDF from 'jspdf';

// ===== Helpers =====
const fmtARS = (amount, cotiz) => '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format((amount || 0) * (cotiz || 1));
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

  // --- Plan description ---
  const planKey = planNombre.toLowerCase().replace(/plan\s*/i, '').trim();
  const descBlocks = PLAN_DESCRIPTIONS[planKey];
  if (descBlocks) {
    y = renderDescriptionBlocks(doc, descBlocks, margin, contentW, y);
    y += 2;
  }

  // --- Módulos (selected shown normal, unselected crossed out) ---
  const allMods = cot.allModulos || [];
  if (allMods.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text('M\u00d3DULOS', margin, y);
    y += 4;
    allMods.forEach(m => {
      y = checkPage(doc, y, 6);
      const isSelected = m.selected !== false;
      doc.setFont('helvetica', isSelected ? 'bold' : 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...(isSelected ? BLUE : [180, 180, 180]));
      doc.text(m.nombre, margin + 2, y);
      if (!isSelected) {
        const tw = doc.getTextWidth(m.nombre);
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.3);
        doc.line(margin + 2, y - 1.2, margin + 2 + tw, y - 1.2);
      }
      y += 3.8;
    });
    y += 2;
  } else if (modulos.length > 0) {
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
    y += 7;
  }

  y += 3;
  return y;
};

// ===== Main build =====
const buildPDF = async ({ plan, periodo, adicionales, allModulos, descuento, metodoPago, metodosPago, cliente, calculos, empresa, numero, cotizacionDolar, cotizaciones, planes }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageWidth - margin * 2;
  const rightX = pageWidth - margin;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  // Vigencia: viernes de esta semana
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 5=Fri
  const daysToFriday = dayOfWeek <= 5 ? 5 - dayOfWeek : 5 + 7 - dayOfWeek;
  const friday = new Date(now.getTime() + daysToFriday * 86400000);
  const fechaVencimiento = friday.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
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

  // ===== BUILD COTIZACIONES ARRAY =====
  // The main selection is always the first cotización, additional ones follow
  const allCotizaciones = [];

  // If cotizaciones exist, use them as the options (they already include everything)
  // Otherwise, use the main plan as the single option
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
  } else if (plan) {
    allCotizaciones.push({
      plan: { nombre: plan.nombre },
      periodo,
      modulos: adicionales || [],
      allModulos: allModulos || [],
      metodosPago: allMetodosPago,
      total: calculos?.total || 0,
      descuento: descuento || null
    });
  }

  // ===== RENDER EACH COTIZACIÓN =====
  allCotizaciones.forEach((cot, idx) => {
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

  // ===== COMPARACIÓN DE PLANES =====
  if (planes && planes.length > 1) {
    const PLAN_FEATURES = {
      'común': [
        'Prioridad básica para Soporte Técnico',
        '4 Capacitaciones de 30 min',
        'Servidor en Argentina'
      ],
      'super': [
        'Prioridad media para Soporte Técnico',
        '6 Capacitaciones / Asesoramiento de 1 hora',
        'Servidor en EEUU',
        'Prioridad Media para Sugerencias o Cambios al Sistema'
      ],
      'premium': [
        'Prioridad alta para Soporte Técnico',
        '10 Capacitaciones / Asesoramiento de 1 hora',
        'Servidor en Google',
        'Prioridad Alta para Sugerencias o Cambios al Sistema',
        'Acceso a Comunidad Premium'
      ]
    };
    const maxFeatures = Math.max(...Object.values(PLAN_FEATURES).map(f => f.length));
    const tableH = 8 + maxFeatures * 5 + 4;
    y = checkPage(doc, y, tableH + 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...ACCENT);
    doc.text('COMPARACI\u00d3N DE PLANES', margin, y);
    y += 5;
    const colW = contentW / planes.length;
    // Header row
    planes.forEach((p, i) => {
      doc.setFillColor(...ACCENT);
      doc.rect(margin + i * colW, y, colW, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...WHITE);
      doc.text(p.nombre, margin + i * colW + colW / 2, y + 5, { align: 'center' });
    });
    y += 8;
    // Feature rows
    for (let row = 0; row < maxFeatures; row++) {
      y = checkPage(doc, y, 6);
      planes.forEach((p, i) => {
        const key = p.nombre.toLowerCase().replace(/plan\s*/i, '').trim();
        const features = PLAN_FEATURES[key] || [];
        const feat = features[row];
        if (row % 2 === 0) {
          doc.setFillColor(248, 248, 248);
          doc.rect(margin + i * colW, y - 3, colW, 5, 'F');
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...(feat ? BLUE : [200, 200, 200]));
        doc.text(feat || '—', margin + i * colW + colW / 2, y, { align: 'center', maxWidth: colW - 4 });
      });
      y += 5;
    }
    y += 4;
  }

  // ===== ACUERDO DE TÉRMINOS Y SERVICIOS =====
  y = checkPage(doc, y, 20);
  doc.setFillColor(240, 245, 255);
  doc.roundedRect(margin, y, contentW, 12, 1.5, 1.5, 'F');
  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentW, 12, 1.5, 1.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...ACCENT);
  doc.text('Acuerdo de T\u00e9rminos y Servicios', margin + 4, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...GRAY);
  doc.text('Al aceptar este presupuesto, el cliente acepta los t\u00e9rminos y condiciones del servicio de Boxer Gesti\u00f3n.', margin + 4, y + 9.5);
  y += 16;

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
