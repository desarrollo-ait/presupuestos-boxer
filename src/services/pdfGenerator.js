/**
 * Generador de PDF para presupuestos — Diseño moderno minimalista
 * Left-aligned layout, each cotización as a separate detailed section
 * One PDF per plan, description shown once per PDF
 */

import jsPDF from 'jspdf';
import { esMetodoUSD, metodoTieneIva } from './storage';
import supabase, { isSupabaseConfigured } from './supabaseClient';
import { buildDuckPDF } from './pdfDuck';
import { productoDe } from '../config/productos';

// ===== Helpers =====
const fmtARS = (amount, cotiz) => '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format((amount || 0) * (cotiz || 1));
const fmtUSD = (amount) => 'USD ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
const BLUE = [24, 24, 27];       // #18181b near-black
const ACCENT = [0, 102, 204];    // #0066CC
const GRAY = [120, 120, 120];
const LIGHT = [200, 200, 200];
const WHITE = [255, 255, 255];

// ===== Parseo de contenido PDF configurable =====
// Sintaxis simple editable desde Configuración:
//   **texto**  -> bloque en negrita (color acento)
//   - texto    -> viñeta
//   texto      -> párrafo normal
const parseContenidoPdf = (text) => {
  if (!text) return [];
  return text.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const boldMatch = line.match(/^\*\*(.+)\*\*$/);
    if (boldMatch) return { bold: boldMatch[1] };
    if (line.startsWith('- ')) return { bullet: line.slice(2).trim() };
    return { text: line };
  });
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
      const isUSD = esMetodoUSD(mp);
      const tieneIva = metodoTieneIva(mp);
      const ivaSuffix = tieneIva ? ' + IVA' : '';
      const fmtMonto = (montoUSD) => isUSD ? fmtUSD(montoUSD) : fmtARS(montoUSD, cotiz) + ivaSuffix;
      const pct = mp.porcentaje || 0;
      const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
      const numCuotas = mp.cuotas != null && mp.cuotas > 0 ? mp.cuotas : (cuotasMatch ? parseInt(cuotasMatch[1]) : 0);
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
        doc.text(fmtMonto(total), margin + contentW * 0.30, y + 3);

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
        doc.text(fmtMonto(totalBase), margin + contentW * 0.72, y + 3);

        // Cuota debajo si aplica
        if (numCuotas > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(...GRAY);
          doc.text(`${numCuotas} cuotas de ${fmtMonto(valorCuota)}`, margin + contentW * 0.72, y + 8);
          y += 5;
        }
      } else {
        // Layout simple sin descuentos: Total | Cuota
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...ACCENT);
        doc.text(fmtMonto(totalBase), margin + contentW * 0.48, y + 3);

        // Cuota
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...GRAY);
        if (numCuotas > 0) {
          doc.text(`${numCuotas}x ${fmtMonto(valorCuota)}`, margin + contentW * 0.70, y + 3);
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
const buildDocForPlanGroup = (planNombre, groupCots, { cliente, numero, cotizacionDolar, garantia, validezDias, planesConfig }, headerData) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageWidth - margin * 2;
  const rightX = pageWidth - margin;
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const dias = validezDias != null ? validezDias : 30;
  const fechaVencimiento = new Date(Date.now() + dias * 86400000).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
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

  // ===== PLAN DESCRIPTION (una sola vez por PDF, configurable desde Configuración) =====
  const planConfigMatch = (planesConfig || []).find(p => p.nombre === planNombre);
  const contenidoPdf = groupCots[0]?.plan?.contenidoPdf || planConfigMatch?.contenidoPdf || '';
  const descBlocks = parseContenidoPdf(contenidoPdf);
  if (descBlocks.length > 0) {
    y = renderDescriptionBlocks(doc, descBlocks, margin, contentW, y);
    y += 4;
    drawLine(doc, margin, y, rightX);
    y += 6;
  }

  // ===== RENDER EACH COTIZACIÓN =====
  groupCots.forEach((cot, idx) => {
    y = renderCotizacion(doc, cot, idx, margin, contentW, pageWidth, cotiz, y);
  });

  // ===== GARANTÍA DE ÉXITO (configurable) =====
  const garantiaData = garantia || { titulo: 'Garantía de Éxito', texto: '' };
  if (garantiaData.texto) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    const garantiaLines = doc.splitTextToSize(garantiaData.texto, contentW - 8);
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
    doc.text(garantiaData.titulo || 'Garantía de Éxito', margin + 4, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text(garantiaLines, margin + 4, y + 10);
    y += boxH + 4;
  }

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
const buildBoxerPDF = async ({ plan, periodo, adicionales, descuento, metodoPago, metodosPago, cliente, calculos, empresa, numero, cotizacionDolar, cotizaciones, garantia, validezDias, planesConfig }) => {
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
  const sharedData = { cliente, numero, cotizacionDolar, garantia, validezDias, planesConfig };
  const results = planOrder.map(planNombre =>
    buildDocForPlanGroup(planNombre, planGroups.get(planNombre), sharedData, headerData)
  );

  return results;
};

// Cada presupuesto sale con el PDF de su producto
export const buildPDF = (data) => productoDe(data) === 'duck' ? buildDuckPDF(data) : buildBoxerPDF(data);

// Descarga secuencial de múltiples PDFs, espaciando los clicks para evitar que el
// navegador bloquee descargas múltiples disparadas sin interacción del usuario (típico en mobile).
const descargarPDFsSecuencial = async (results) => {
  for (const { doc, fileName } of results) {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    // eslint-disable-next-line no-await-in-loop
    await new Promise(resolve => setTimeout(resolve, 400));
  }
};

// Descargar PDF(s) — uno por grupo de plan, disparado vía anchor click
export const generarPDF = async (data) => {
  const results = await buildPDF(data);
  await descargarPDFsSecuencial(results);
};

// Obtener blob(s) del PDF para compartir via WhatsApp / Email
export const generarPDFBlob = async (data) => {
  const results = await buildPDF(data);
  return results.map(({ doc, fileName }) => ({ blob: doc.output('blob'), fileName }));
};

// Compartir PDF(s) usando la Web Share API (nativo en mobile) cuando esté disponible.
// Esto evita: 1) que solo se envíe 1 PDF cuando hay varias cotizaciones, y
//             2) que se muestre un link "blob:" interno al cliente en vez del archivo real.
// Si el navegador no soporta compartir archivos (ej. desktop), hace fallback a descarga + apertura de WhatsApp/mailto con el texto.
export const compartirPDFs = async (data, { mensajeTexto, tituloShare } = {}) => {
  const results = await buildPDF(data);

  if (typeof navigator !== 'undefined' && navigator.canShare) {
    try {
      const files = results.map(({ doc, fileName }) => new File([doc.output('blob')], fileName, { type: 'application/pdf' }));
      if (navigator.canShare({ files })) {
        await navigator.share({ files, title: tituloShare || 'Presupuesto', text: mensajeTexto || '' });
        return { shared: true };
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return { shared: false, cancelled: true };
      // Si falla el share nativo, caemos al fallback de descarga
    }
  }

  await descargarPDFsSecuencial(results);
  return { shared: false };
};

// ===== Links de visualización (Supabase Storage) =====
// Sube el/los PDF(s) a un bucket público y devuelve URLs que se abren en el
// visor del navegador en lugar de descargarse. Cada subida va a una carpeta
// con UUID aleatorio para que el link no sea adivinable.
const PDF_BUCKET = 'presupuestos-pdf';

const storageSafeName = (fileName) => fileName
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^A-Za-z0-9._-]/g, '_');

const randomId = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
  ? crypto.randomUUID()
  : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export const generarLinksPDF = async (data) => {
  if (!isSupabaseConfigured) {
    return { success: false, error: 'Los links requieren Supabase configurado' };
  }
  const results = await buildPDF(data);
  const folder = randomId();
  const links = [];
  for (const { doc, fileName, planNombre } of results) {
    const path = `${folder}/${storageSafeName(fileName)}`;
    // eslint-disable-next-line no-await-in-loop
    const { error } = await supabase.storage.from(PDF_BUCKET).upload(path, doc.output('blob'), {
      contentType: 'application/pdf',
      cacheControl: '3600',
      upsert: false
    });
    if (error) return { success: false, error: error.message };
    const { data: pub } = supabase.storage.from(PDF_BUCKET).getPublicUrl(path);
    links.push({ planNombre, fileName, url: pub.publicUrl });
  }
  return { success: true, links };
};
