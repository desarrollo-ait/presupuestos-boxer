/**
 * Generador de PDF para presupuestos
 */

import jsPDF from 'jspdf';
import 'jspdf-autotable';

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

export const generarPDF = ({ plan, periodo, adicionales, descuento, cliente, calculos, empresa, numero }) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header
  doc.setFillColor(0, 102, 204);
  doc.rect(0, 0, pageWidth, 45, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('BOXER', 20, 25);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Presupuesto', 20, 35);

  // Número y fecha
  if (numero) {
    doc.setFontSize(14);
    doc.text(`#${numero}`, pageWidth - 20, 25, { align: 'right' });
  }
  doc.setFontSize(10);
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  doc.text(`Fecha: ${fecha}`, pageWidth - 20, 35, { align: 'right' });

  y = 60;

  // Datos empresa
  doc.setTextColor(0, 0, 0);
  if (empresa && empresa.nombre) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('DE:', 20, y);
    doc.setFont('helvetica', 'normal');
    y += 6;
    doc.text(empresa.nombre, 20, y);
    if (empresa.cuit) { y += 5; doc.text(`CUIT: ${empresa.cuit}`, 20, y); }
    if (empresa.direccion) { y += 5; doc.text(empresa.direccion, 20, y); }
    if (empresa.telefono) { y += 5; doc.text(`Tel: ${empresa.telefono}`, 20, y); }
    if (empresa.email) { y += 5; doc.text(`Email: ${empresa.email}`, 20, y); }
  }

  // Datos cliente
  if (cliente && (cliente.nombre || cliente.empresa)) {
    const clienteY = 60;
    doc.setFont('helvetica', 'bold');
    doc.text('PARA:', pageWidth / 2 + 10, clienteY);
    doc.setFont('helvetica', 'normal');
    let cy = clienteY + 6;
    if (cliente.nombre) { doc.text(cliente.nombre, pageWidth / 2 + 10, cy); cy += 5; }
    if (cliente.empresa) { doc.text(cliente.empresa, pageWidth / 2 + 10, cy); cy += 5; }
    if (cliente.email) { doc.text(cliente.email, pageWidth / 2 + 10, cy); cy += 5; }
    if (cliente.telefono) { doc.text(`Tel: ${cliente.telefono}`, pageWidth / 2 + 10, cy); cy += 5; }
    y = Math.max(y, cy);
  }

  y += 15;

  // Línea separadora
  doc.setDrawColor(200, 200, 200);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // Tabla de items
  const tableBody = [];

  // Plan
  const planNombre = plan?.nombre || 'Plan';
  const planPrecio = calculos?.precioPlan || plan?.precio || 0;
  const periodoLabel = periodo === 'anual' ? 'Anual' : 'Mensual';
  tableBody.push([
    `Plan ${planNombre} (${periodoLabel})`,
    '1',
    formatCurrency(planPrecio),
    formatCurrency(planPrecio)
  ]);

  // Adicionales
  if (adicionales && adicionales.length > 0) {
    adicionales.forEach(a => {
      const cantidad = a.tipo === 'por_unidad' ? (a.cantidad || 1) : 1;
      const subtotal = a.subtotal || (a.precio * cantidad);
      tableBody.push([
        a.nombre,
        String(cantidad),
        formatCurrency(a.precio),
        formatCurrency(subtotal)
      ]);
    });
  }

  doc.autoTable({
    startY: y,
    head: [['Concepto', 'Cant.', 'Precio Unit.', 'Subtotal']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [24, 24, 27],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 10
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [33, 33, 33]
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 25, halign: 'center' },
      2: { cellWidth: 40, halign: 'right' },
      3: { cellWidth: 40, halign: 'right' }
    },
    margin: { left: 20, right: 20 }
  });

  y = doc.lastAutoTable.finalY + 10;

  // Totales
  const totalsX = pageWidth - 20;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', totalsX - 50, y);
  doc.text(formatCurrency(calculos?.subtotal || 0), totalsX, y, { align: 'right' });

  if (descuento && calculos?.descuento > 0) {
    y += 7;
    doc.setTextColor(220, 50, 50);
    doc.text(`Descuento (${descuento.nombre} - ${descuento.porcentaje}%):`, totalsX - 50, y);
    doc.text(`-${formatCurrency(calculos.descuento)}`, totalsX, y, { align: 'right' });
    doc.setTextColor(0, 0, 0);
  }

  y += 10;
  doc.setDrawColor(200, 200, 200);
  doc.line(pageWidth - 120, y, pageWidth - 20, y);
  y += 8;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 102, 204);
  doc.text('TOTAL:', totalsX - 50, y);
  doc.text(formatCurrency(calculos?.total || 0), totalsX, y, { align: 'right' });

  // Notas del cliente
  if (cliente?.notas) {
    y += 20;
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
  doc.text(`Válido por 30 días - ${fecha}`, 20, pageHeight - 13);

  // Descargar
  const fileName = numero
    ? `Presupuesto_${numero}_${planNombre}.pdf`
    : `Presupuesto_${planNombre}_${fecha.replace(/\//g, '-')}.pdf`;
  
  doc.save(fileName);
};
