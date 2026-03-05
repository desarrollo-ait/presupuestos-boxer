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

const buildPDF = async ({ plan, periodo, adicionales, descuento, cliente, calculos, empresa, numero, cotizacionDolar }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const cotiz = cotizacionDolar || 1200;
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  let y = 0;

  // Header con imagen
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

  // Título "Presupuesto" y fecha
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

  // Datos empresa y cliente lado a lado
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
  y += 8;

  // Tabla de módulos
  const planNombre = plan?.nombre || 'Plan';
  const periodos = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
  const periodoLabel = periodos[periodo] || periodo;

  const tableBody = [];
  if (adicionales && adicionales.length > 0) {
    adicionales.forEach(a => {
      tableBody.push([
        a.nombre,
        fmtUSD(a.precio),
        fmtARS(a.precio, cotiz)
      ]);
    });
  }

  autoTable(doc, {
    startY: y,
    head: [[`${planNombre} — ${periodoLabel}`, 'USD', 'ARS']],
    body: tableBody,
    theme: 'grid',
    headStyles: { fillColor: [55, 81, 207], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 10 },
    bodyStyles: { fontSize: 9, textColor: [33, 33, 33] },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 35, halign: 'right' },
      2: { cellWidth: 45, halign: 'right', textColor: [120, 120, 120] }
    },
    margin: { left: 20, right: 20 }
  });

  y = doc.lastAutoTable.finalY + 8;
  const totalsX = pageWidth - 20;

  // Subtotal
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text('Subtotal:', totalsX - 80, y);
  doc.text(fmtUSD(calculos?.subtotal || 0), totalsX - 45, y, { align: 'right' });
  doc.setTextColor(120, 120, 120);
  doc.text(fmtARS(calculos?.subtotal || 0, cotiz), totalsX, y, { align: 'right' });

  // Descuento
  if (descuento && calculos?.descuento > 0) {
    y += 6;
    doc.setTextColor(220, 50, 50);
    doc.text(`Desc. ${descuento.nombre} (-${descuento.porcentaje}%):`, totalsX - 80, y);
    doc.text(`-${fmtUSD(calculos.descuento)}`, totalsX - 45, y, { align: 'right' });
    doc.text(`-${fmtARS(calculos.descuento, cotiz)}`, totalsX, y, { align: 'right' });
  }

  y += 8;
  doc.setDrawColor(200, 200, 200);
  doc.line(pageWidth - 130, y, pageWidth - 20, y);
  y += 8;

  // Total
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 102, 204);
  doc.text('TOTAL:', totalsX - 80, y);
  doc.text(fmtUSD(calculos?.total || 0), totalsX - 45, y, { align: 'right' });
  doc.setFontSize(11);
  doc.setTextColor(100, 100, 100);
  doc.text(fmtARS(calculos?.total || 0, cotiz), totalsX, y, { align: 'right' });

  // Cotización
  y += 8;
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text(`Cotización dólar: $${cotiz} ARS/USD`, totalsX, y, { align: 'right' });

  // Notas
  if (cliente?.notas) {
    y += 15;
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Notas:', 20, y);
    doc.setFont('helvetica', 'normal');
    y += 5;
    const lines = doc.splitTextToSize(cliente.notas, pageWidth - 40);
    doc.text(lines, 20, y);
  }

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(200, 200, 200);
  doc.line(20, pageHeight - 25, pageWidth - 20, pageHeight - 25);
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Presupuesto generado por Boxer Gestión', 20, pageHeight - 18);
  doc.text(`Válido por 30 días — ${fecha}`, 20, pageHeight - 13);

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
