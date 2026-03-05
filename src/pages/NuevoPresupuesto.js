/**
 * Página para crear un nuevo presupuesto
 * Flujo: Plan y Período → Módulos y Pago → Cliente → Resumen
 * Step 1 es un "cockpit de ventas": todo visible, todo interactivo, precio en tiempo real
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, TextField, Grid,
  Card, CardContent, CardActions, Chip, Checkbox,
  Divider, Alert, IconButton, MenuItem, Select, FormControl,
  InputLabel, Stepper, Step, StepButton, useMediaQuery, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Radio, InputAdornment
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MenuIcon from '@mui/icons-material/Menu';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import { useAuth } from '../contexts/AuthContext';
import { getConfig, savePresupuesto, formatCurrency, formatARS, saveCotizacion } from '../services/storage';
import { generarPDF, generarPDFBlob } from '../services/pdfGenerator';

const PERIODOS = [
  { key: 'mensual', label: 'Mensual', short: 'Mens.' },
  { key: 'trimestral', label: 'Trimestral', short: 'Trim.' },
  { key: 'semestral', label: 'Semestral', short: 'Sem.' },
  { key: 'anual', label: 'Anual', short: 'Anual' }
];

const steps = ['Plan', 'Módulos y Pago', 'Cliente', 'Resumen'];

const PrecioConARS = ({ usd, cotizacion, variant = 'body2', fontWeight = 500, color }) => (
  <Box sx={{ textAlign: 'right' }}>
    <Typography variant={variant} sx={{ fontWeight, color }}>{formatCurrency(usd)}</Typography>
    <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.7rem', display: 'block', lineHeight: 1.1 }}>
      {formatARS(usd, cotizacion)}
    </Typography>
  </Box>
);

const NuevoPresupuesto = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState({});
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);
  const [cotizacion, setCotizacion] = useState(1200);

  const [planSeleccionado, setPlanSeleccionado] = useState(null);
  const [periodo, setPeriodo] = useState('mensual');
  const [modulosSeleccionados, setModulosSeleccionados] = useState({});
  const [proveedorTierIdx, setProveedorTierIdx] = useState(0);
  const [metodoPagoId, setMetodoPagoId] = useState(null);
  const [descuentoSeleccionado, setDescuentoSeleccionado] = useState(null);
  const [clienteData, setClienteData] = useState({ nombre: '', empresa: '', email: '', telefono: '', notas: '' });

  useEffect(() => {
    const loadConfig = async () => {
      const cfg = await getConfig();
      setConfig(cfg);
      setCotizacion(cfg.cotizacionDolar || 1200);
    };
    loadConfig();
  }, []);

  useEffect(() => {
    if (!planSeleccionado || !config) return;
    const plan = config.planes.find(p => p.id === planSeleccionado);
    if (!plan) return;
    const selected = {};
    plan.modulos.forEach((m, i) => { if (m.habilitadoVenta) selected[i] = true; });
    setModulosSeleccionados(selected);
    setMetodoPagoId(null);
    setProveedorTierIdx(0);
  }, [planSeleccionado, config]);

  const planActual = useMemo(() => {
    if (!config || !planSeleccionado) return null;
    return config.planes.find(p => p.id === planSeleccionado);
  }, [config, planSeleccionado]);

  const modulosConProveedor = useMemo(() => {
    if (!planActual) return [];
    const opts = planActual.proveedoresOpciones || [];
    const tier = opts[proveedorTierIdx] || opts[0];
    return planActual.modulos.map(mod => {
      if (mod.esProveedor && tier) {
        return { ...mod, nombre: tier.nombre, mensual: tier.mensual, trimestral: tier.trimestral, semestral: tier.semestral, anual: tier.anual };
      }
      return mod;
    });
  }, [planActual, proveedorTierIdx]);

  const subtotalModulos = useMemo(() => {
    if (!modulosConProveedor.length) return 0;
    let total = 0;
    Object.keys(modulosSeleccionados).forEach(idx => {
      const mod = modulosConProveedor[parseInt(idx)];
      if (mod) total += mod[periodo] || 0;
    });
    return total;
  }, [modulosConProveedor, modulosSeleccionados, periodo]);

  const metodosPagoDisponibles = useMemo(() => {
    if (!config) return [];
    return (config.metodosPago || []).filter(m => m.activo && m.periodos[periodo]?.disponible);
  }, [config, periodo]);

  const metodoPagoActual = useMemo(() => {
    if (!config || !metodoPagoId) return null;
    return (config.metodosPago || []).find(m => m.id === metodoPagoId);
  }, [config, metodoPagoId]);

  const calculos = useMemo(() => {
    const subtotal = subtotalModulos;
    let ajustePago = 0, porcentajePago = 0;
    if (metodoPagoActual) {
      porcentajePago = metodoPagoActual.periodos[periodo]?.porcentaje || 0;
      ajustePago = subtotal * (porcentajePago / 100);
    }
    const totalConPago = subtotal + ajustePago;
    let descuentoMonto = 0, descuentoPorcentaje = 0;
    if (descuentoSeleccionado && config) {
      const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
      if (desc) { descuentoPorcentaje = desc.porcentaje; descuentoMonto = totalConPago * (desc.porcentaje / 100); }
    }
    const total = totalConPago - descuentoMonto;
    return { subtotal, porcentajePago, ajustePago, totalConPago, descuentoPorcentaje, descuentoMonto, total };
  }, [subtotalModulos, metodoPagoActual, periodo, descuentoSeleccionado, config]);

  const descuentosActivos = useMemo(() => {
    if (!config) return [];
    return (config.descuentos || []).filter(d => d.activo);
  }, [config]);

  const canGoToStep = (step) => {
    if (step <= activeStep) return true;
    for (let i = 0; i < step; i++) { if (!completedSteps[i] && i !== activeStep) return false; }
    return true;
  };
  const handleStepClick = (step) => { if (canGoToStep(step)) { setError(null); setActiveStep(step); } };

  const handleNext = () => {
    if (activeStep === 0 && !planSeleccionado) { setError('Seleccioná un plan para continuar'); return; }
    if (activeStep === 2 && !clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (activeStep === 2 && !clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }
    setError(null);
    setCompletedSteps(prev => ({ ...prev, [activeStep]: true }));
    setActiveStep(prev => Math.min(prev + 1, steps.length - 1));
  };
  const handleBack = () => { setError(null); setActiveStep(prev => Math.max(prev - 1, 0)); };

  const getModulosDetalle = () => {
    const det = [];
    Object.keys(modulosSeleccionados).forEach(idx => {
      const mod = modulosConProveedor[parseInt(idx)];
      if (mod) det.push({ nombre: mod.nombre, precio: mod[periodo] || 0 });
    });
    return det;
  };

  const handleGuardar = async () => {
    if (!planSeleccionado) { setError('Debés seleccionar un plan'); return; }
    if (!clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (!clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }
    const modulosDetalle = getModulosDetalle();
    const descuento = descuentoSeleccionado ? config.descuentos.find(d => d.id === descuentoSeleccionado) : null;
    const presupuesto = {
      plan: { id: planActual.id, nombre: planActual.nombre, precioLista: planActual.precioLista, periodo },
      modulos: modulosDetalle, adicionales: modulosDetalle,
      metodoPago: metodoPagoActual ? { id: metodoPagoActual.id, nombre: metodoPagoActual.nombre, porcentaje: calculos.porcentajePago } : null,
      descuento: descuento ? { id: descuento.id, nombre: descuento.nombre, porcentaje: descuento.porcentaje, monto: calculos.descuentoMonto } : null,
      cliente: clienteData, subtotal: calculos.subtotal, descuentoMonto: calculos.descuentoMonto, total: calculos.total,
      cotizacionDolar: cotizacion, totalARS: calculos.total * cotizacion,
      creadoPor: user?.nombre || 'Sistema', creadoPorId: user?.id || null, estado: 'borrador'
    };
    const result = await savePresupuesto(presupuesto);
    if (result.success) { await saveCotizacion(cotizacion); setGuardado(true); setTimeout(() => navigate('/guardados'), 1500); }
    else { setError('Error al guardar: ' + result.error); }
  };

  const getPDFData = () => ({
    plan: { ...planActual, precio: calculos.subtotal }, periodo, adicionales: getModulosDetalle(),
    descuento: descuentoSeleccionado ? config.descuentos.find(d => d.id === descuentoSeleccionado) : null,
    cliente: clienteData,
    calculos: { precioPlan: calculos.subtotal, subtotal: calculos.subtotal, descuento: calculos.descuentoMonto, total: calculos.total },
    empresa: config.empresa, cotizacionDolar: cotizacion
  });

  const handleDescargarPDF = async () => { if (!planActual || !config) return; await generarPDF(getPDFData()); };

  const handleEnviarWhatsApp = async () => {
    if (!planActual || !config) return;
    const totalARS = formatARS(calculos.total, cotizacion);
    const msg = `Hola ${clienteData.nombre}, te envío el presupuesto de *${planActual?.nombre}* (${periodoLabel}):\n\nTotal: *${formatCurrency(calculos.total)}* (${totalARS})\n\nForma de pago: ${metodoPagoActual?.nombre || 'A definir'}\n\nSaludos, ${user?.nombre || 'Boxer Gestión'}`;
    if (navigator.share && navigator.canShare) {
      try {
        const { blob, fileName } = await generarPDFBlob(getPDFData());
        const file = new File([blob], fileName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ title: `Presupuesto ${planActual?.nombre}`, text: msg, files: [file] }); return; }
      } catch (e) { /* fall through */ }
    }
    const tel = (clienteData.telefono || '').replace(/\D/g, '');
    window.open(tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleEnviarEmail = async () => {
    if (!planActual || !config) return;
    const totalARS = formatARS(calculos.total, cotizacion);
    const subject = `Presupuesto ${planActual?.nombre} - Boxer Gestión`;
    const body = `Hola ${clienteData.nombre},\n\nTe envío el presupuesto de ${planActual?.nombre} (${periodoLabel}):\n\nTotal: ${formatCurrency(calculos.total)} (${totalARS})\nForma de pago: ${metodoPagoActual?.nombre || 'A definir'}\n\nSaludos,\n${user?.nombre || 'Boxer Gestión'}`;
    if (navigator.share && navigator.canShare) {
      try {
        const { blob, fileName } = await generarPDFBlob(getPDFData());
        const file = new File([blob], fileName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ title: subject, text: body, files: [file] }); return; }
      } catch (e) { /* fall through */ }
    }
    window.open(`mailto:${clienteData.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  if (!config) return null;
  const planesActivos = config.planes.filter(p => p.activo);
  const periodoLabel = PERIODOS.find(p => p.key === periodo)?.label || periodo;

  // ===================== NAVIGATION BAR (arriba, siempre visible) =====================
  const NavBar = () => (
    <Paper sx={{ p: 1.5, mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10, borderRadius: 2 }}>
      <Button onClick={handleBack} disabled={activeStep === 0} startIcon={<ArrowBackIcon />} size="small">Anterior</Button>
      {planSeleccionado && (
        <Box sx={{ textAlign: 'center', flex: 1, mx: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1 }}>Total</Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC', lineHeight: 1.2, fontSize: { xs: '1rem', md: '1.25rem' } }}>{formatCurrency(calculos.total)}</Typography>
          <Typography variant="caption" sx={{ color: '#9e9e9e', lineHeight: 1, fontSize: '0.65rem' }}>{formatARS(calculos.total, cotizacion)}</Typography>
        </Box>
      )}
      {activeStep < steps.length - 1 ? (
        <Button variant="contained" onClick={handleNext} endIcon={<ArrowForwardIcon />} size="small">Siguiente</Button>
      ) : (
        <Button variant="contained" onClick={handleGuardar} startIcon={<SaveIcon />} size="small"
          color="success" sx={{ bgcolor: '#00C853', '&:hover': { bgcolor: '#00A844' } }}>Guardar</Button>
      )}
    </Paper>
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 } }}>
        {/* Header compacto */}
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          {isMobile && <IconButton onClick={onMenuToggle} size="small"><MenuIcon /></IconButton>}
          <Typography variant="h5" component="h1" sx={{ color: '#212121', fontWeight: 700, fontSize: { xs: '1.2rem', md: '1.5rem' } }}>Nuevo Presupuesto</Typography>
        </Box>

        {guardado && <Alert severity="success" sx={{ mb: 1 }} icon={<CheckCircleIcon />}>Presupuesto guardado exitosamente. Redirigiendo...</Alert>}
        {error && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError(null)}>{error}</Alert>}

        {/* Stepper compacto */}
        <Paper sx={{ p: 1, mb: 1 }}>
          <Stepper activeStep={activeStep} alternativeLabel nonLinear sx={{ '& .MuiStepLabel-label': { fontSize: '0.75rem' } }}>
            {steps.map((label, index) => (
              <Step key={label} completed={!!completedSteps[index]}>
                <StepButton onClick={() => handleStepClick(index)} sx={{ cursor: canGoToStep(index) ? 'pointer' : 'default', py: 0.5 }}>{label}</StepButton>
              </Step>
            ))}
          </Stepper>
        </Paper>

        {/* Navegación ARRIBA */}
        <NavBar />

        {/* ==================== STEP 0: Elegir Plan ==================== */}
        {activeStep === 0 && (
          <Box>
            {/* Período selector */}
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <Paper sx={{ display: 'inline-flex', p: 0.5, bgcolor: '#f4f4f5' }}>
                {PERIODOS.map(p => (
                  <Button key={p.key} variant={periodo === p.key ? 'contained' : 'text'}
                    onClick={() => { setPeriodo(p.key); setMetodoPagoId(null); }}
                    sx={{ borderRadius: 1, px: { xs: 1.5, sm: 3 }, fontSize: { xs: '0.7rem', sm: '0.85rem' }, minWidth: 0,
                      ...(periodo === p.key ? { bgcolor: '#18181b', color: 'white', '&:hover': { bgcolor: '#27272a' } } : { color: '#71717a' }) }}>
                    {isMobile ? p.short : p.label}
                  </Button>
                ))}
              </Paper>
            </Box>
            <Grid container spacing={2}>
              {planesActivos.map((plan) => {
                const isSelected = planSeleccionado === plan.id;
                const modulosVenta = plan.modulos.filter(m => m.habilitadoVenta);
                const precioTotal = modulosVenta.reduce((acc, m) => acc + (m[periodo] || 0), 0);
                return (
                  <Grid item xs={12} sm={6} lg={4} key={plan.id}>
                    <Card onClick={() => setPlanSeleccionado(plan.id)}
                      sx={{ cursor: 'pointer', height: '100%', display: 'flex', flexDirection: 'column',
                        border: isSelected ? `2px solid ${plan.color}` : '1px solid #e4e4e7',
                        boxShadow: isSelected ? `0 0 0 1px ${plan.color}` : '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                        transition: 'all 0.15s', '&:hover': { boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)', transform: 'translateY(-1px)' } }}>
                      <CardContent sx={{ flexGrow: 1, p: 2, pb: 1 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: plan.color }}>{plan.nombre}</Typography>
                          {isSelected && <CheckCircleIcon sx={{ color: plan.color, fontSize: 20 }} />}
                        </Box>
                        <Typography variant="caption" color="text.secondary">{plan.descripcion}</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, mt: 1 }}>
                          <Typography variant="h5" sx={{ fontWeight: 700 }}>{formatCurrency(plan.precioLista)}</Typography>
                          <Typography variant="caption" color="text.secondary">/mes</Typography>
                        </Box>
                        <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.7rem' }}>{formatARS(plan.precioLista, cotizacion)}</Typography>
                        <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          <Chip label={`${periodoLabel}: ${formatCurrency(precioTotal)}`} size="small"
                            sx={{ bgcolor: plan.color + '15', color: plan.color, fontWeight: 600, height: 22, fontSize: '0.7rem' }} />
                          {plan.proveedoresOpciones && (
                            <Chip label={`Listas: ${plan.proveedoresOpciones.map(o => o.listas).join('/')}`} size="small" variant="outlined" sx={{ height: 22, fontSize: '0.65rem' }} />
                          )}
                        </Box>
                        <Divider sx={{ my: 1 }} />
                        <Box>
                          {plan.modulos.map((mod, idx) => (
                            <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.2 }}>
                              <CheckCircleIcon sx={{ fontSize: 12, color: mod.habilitadoVenta ? plan.color : '#e0e0e0' }} />
                              <Typography variant="caption" sx={{ color: mod.habilitadoVenta ? 'text.primary' : '#bdbdbd', textDecoration: mod.habilitadoVenta ? 'none' : 'line-through', lineHeight: 1.3 }}>
                                {mod.nombre}{mod.habilitadoVenta && <span style={{ color: '#999' }}> {formatCurrency(mod[periodo])}</span>}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                      </CardContent>
                      <CardActions sx={{ p: 2, pt: 0 }}>
                        <Button fullWidth size="small" variant={isSelected ? 'contained' : 'outlined'}
                          sx={isSelected ? { bgcolor: plan.color, '&:hover': { bgcolor: plan.color, filter: 'brightness(0.9)' } }
                            : { borderColor: plan.color, color: plan.color }}>
                          {isSelected ? 'Seleccionado' : 'Seleccionar'}
                        </Button>
                      </CardActions>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        )}

        {/* ==================== STEP 1: COCKPIT DE VENTAS ==================== */}
        {activeStep === 1 && planActual && (
          <Box>
            {/* Barra superior: Plan + Período + Proveedores — todo en una línea */}
            <Paper sx={{ p: 1.5, mb: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: planActual.color, whiteSpace: 'nowrap' }}>{planActual.nombre}</Typography>
              <Divider orientation="vertical" flexItem />
              {/* Período */}
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {PERIODOS.map(p => (
                  <Chip key={p.key} label={isMobile ? p.short : p.label} size="small"
                    onClick={() => { setPeriodo(p.key); setMetodoPagoId(null); }}
                    sx={{ fontWeight: 600, cursor: 'pointer', height: 26,
                      bgcolor: periodo === p.key ? '#18181b' : '#f4f4f5',
                      color: periodo === p.key ? '#fff' : '#71717a',
                      '&:hover': { bgcolor: periodo === p.key ? '#27272a' : '#e4e4e5' } }} />
                ))}
              </Box>
              {planActual.proveedoresOpciones && planActual.proveedoresOpciones.length > 1 && (
                <>
                  <Divider orientation="vertical" flexItem />
                  <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#555', whiteSpace: 'nowrap' }}>Listas:</Typography>
                    {planActual.proveedoresOpciones.map((opt, idx) => (
                      <Chip key={idx} label={`${opt.listas}`} size="small"
                        onClick={() => setProveedorTierIdx(idx)}
                        sx={{ fontWeight: 600, cursor: 'pointer', height: 24, minWidth: 32,
                          bgcolor: proveedorTierIdx === idx ? '#0066CC' : '#E3F2FD',
                          color: proveedorTierIdx === idx ? '#fff' : '#0066CC',
                          '&:hover': { bgcolor: proveedorTierIdx === idx ? '#004C99' : '#BBDEFB' } }} />
                    ))}
                  </Box>
                </>
              )}
            </Paper>

            <Grid container spacing={1.5}>
              {/* COLUMNA IZQUIERDA: Tabla de módulos con los 4 períodos */}
              <Grid item xs={12} lg={8}>
                <TableContainer component={Paper} sx={{ maxHeight: 'calc(100vh - 280px)', overflow: 'auto' }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox" sx={{ bgcolor: '#fafafa', width: 36 }} />
                        <TableCell sx={{ fontWeight: 700, bgcolor: '#fafafa', fontSize: '0.75rem' }}>Módulo</TableCell>
                        {PERIODOS.map(p => (
                          <TableCell key={p.key} align="right" sx={{
                            fontWeight: 700, bgcolor: periodo === p.key ? planActual.color + '15' : '#fafafa',
                            color: periodo === p.key ? planActual.color : 'inherit', fontSize: '0.75rem', cursor: 'pointer',
                            borderBottom: periodo === p.key ? `2px solid ${planActual.color}` : undefined,
                            whiteSpace: 'nowrap', px: 1
                          }} onClick={() => { setPeriodo(p.key); setMetodoPagoId(null); }}>
                            {isMobile ? p.short : p.label}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {modulosConProveedor.map((mod, idx) => {
                        const isSel = !!modulosSeleccionados[idx];
                        const isVenta = mod.habilitadoVenta;
                        return (
                          <TableRow key={idx} hover
                            sx={{ opacity: isVenta ? 1 : 0.4, bgcolor: isSel && isVenta ? planActual.color + '06' : 'inherit', cursor: isVenta ? 'pointer' : 'default' }}
                            onClick={() => { if (isVenta) setModulosSeleccionados(prev => { const n = { ...prev }; if (n[idx]) delete n[idx]; else n[idx] = true; return n; }); }}>
                            <TableCell padding="checkbox" sx={{ py: 0.3 }}>
                              <Checkbox checked={isSel} disabled={!isVenta} size="small"
                                sx={{ p: 0.3, '&.Mui-checked': { color: planActual.color } }} />
                            </TableCell>
                            <TableCell sx={{ py: 0.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: isSel ? 600 : 400, fontSize: '0.8rem', lineHeight: 1.3 }}>{mod.nombre}</Typography>
                            </TableCell>
                            {PERIODOS.map(p => {
                              const val = mod[p.key] || 0;
                              const isActive = periodo === p.key;
                              return (
                                <TableCell key={p.key} align="right" sx={{
                                  py: 0.5, px: 1, fontSize: '0.78rem',
                                  fontWeight: isActive && isSel ? 700 : 400,
                                  color: isActive && isSel ? planActual.color : (isSel ? '#333' : '#999'),
                                  bgcolor: isActive ? planActual.color + '04' : 'inherit'
                                }}>
                                  {val > 0 ? formatCurrency(val) : '—'}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        );
                      })}
                      {/* Subtotal row */}
                      <TableRow sx={{ bgcolor: '#f8f9fa' }}>
                        <TableCell colSpan={2} sx={{ fontWeight: 700, fontSize: '0.85rem', borderTop: '2px solid #ddd' }}>
                          Subtotal
                        </TableCell>
                        {PERIODOS.map(p => {
                          let sub = 0;
                          Object.keys(modulosSeleccionados).forEach(i => {
                            const m = modulosConProveedor[parseInt(i)];
                            if (m) sub += m[p.key] || 0;
                          });
                          const isActive = periodo === p.key;
                          return (
                            <TableCell key={p.key} align="right" sx={{
                              fontWeight: 700, fontSize: isActive ? '0.95rem' : '0.8rem',
                              color: isActive ? planActual.color : '#555', borderTop: '2px solid #ddd', px: 1
                            }}>
                              {formatCurrency(sub)}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>

              {/* COLUMNA DERECHA: Pago + Descuento + Total */}
              <Grid item xs={12} lg={4}>
                <Box sx={{ position: { lg: 'sticky' }, top: { lg: 70 } }}>
                  {/* Forma de pago */}
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, fontSize: '0.8rem', textTransform: 'uppercase', color: '#555' }}>
                    Forma de Pago ({periodoLabel})
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 1.5 }}>
                    {metodosPagoDisponibles.map(mp => {
                      const pct = mp.periodos[periodo]?.porcentaje || 0;
                      const isSel = metodoPagoId === mp.id;
                      const ajuste = subtotalModulos * (pct / 100);
                      const totalConPago = subtotalModulos + ajuste;
                      return (
                        <Paper key={mp.id} onClick={() => setMetodoPagoId(mp.id)} elevation={0}
                          sx={{ p: 1.5, cursor: 'pointer',
                            border: isSel ? '2px solid #0066CC' : '1px solid #e4e4e7',
                            bgcolor: isSel ? '#F0F7FF' : '#fff',
                            transition: 'all 0.15s', '&:hover': { borderColor: '#0066CC' } }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Radio checked={isSel} size="small" sx={{ p: 0.3, '&.Mui-checked': { color: '#0066CC' } }} />
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', lineHeight: 1.2 }}>{mp.nombre}</Typography>
                                {pct !== 0 && <Typography variant="caption" sx={{ color: pct < 0 ? '#2E7D32' : '#E65100', fontWeight: 600, fontSize: '0.7rem' }}>
                                  {pct > 0 ? '+' : ''}{pct}%
                                </Typography>}
                              </Box>
                            </Box>
                            <Box sx={{ textAlign: 'right' }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: '#0066CC', fontSize: '0.85rem' }}>{formatCurrency(totalConPago)}</Typography>
                              <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.65rem' }}>{formatARS(totalConPago, cotizacion)}</Typography>
                            </Box>
                          </Box>
                        </Paper>
                      );
                    })}
                    {metodosPagoDisponibles.length === 0 && (
                      <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 1 }}>Sin métodos para {periodoLabel}</Typography>
                    )}
                  </Box>

                  {/* Descuento */}
                  <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                    <InputLabel sx={{ fontSize: '0.8rem' }}>Descuento</InputLabel>
                    <Select value={descuentoSeleccionado || ''} onChange={(e) => setDescuentoSeleccionado(e.target.value || null)} label="Descuento" sx={{ fontSize: '0.85rem' }}>
                      <MenuItem value="">Sin descuento</MenuItem>
                      {descuentosActivos.map(d => <MenuItem key={d.id} value={d.id}>{d.nombre} ({d.porcentaje}%)</MenuItem>)}
                    </Select>
                  </FormControl>

                  {/* TOTAL en vivo */}
                  <Paper sx={{ p: 1.5, bgcolor: '#f0f4ff', border: '2px solid #0066CC', borderRadius: 2 }}>
                    {calculos.porcentajePago !== 0 && metodoPagoActual && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
                        <Typography variant="caption" sx={{ color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100', fontSize: '0.7rem' }}>
                          {metodoPagoActual.nombre} ({calculos.porcentajePago > 0 ? '+' : ''}{calculos.porcentajePago}%)
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100', fontSize: '0.7rem' }}>
                          {formatCurrency(calculos.ajustePago)}
                        </Typography>
                      </Box>
                    )}
                    {descuentoSeleccionado && (() => {
                      const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                      return desc ? (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
                          <Typography variant="caption" color="error" sx={{ fontSize: '0.7rem' }}>{desc.nombre} (-{desc.porcentaje}%)</Typography>
                          <Typography variant="caption" color="error" sx={{ fontWeight: 600, fontSize: '0.7rem' }}>-{formatCurrency(calculos.descuentoMonto)}</Typography>
                        </Box>
                      ) : null;
                    })()}
                    <Divider sx={{ my: 0.5 }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="h5" sx={{ fontWeight: 800, color: '#0066CC', lineHeight: 1.1 }}>{formatCurrency(calculos.total)}</Typography>
                        <Typography variant="caption" sx={{ color: '#777', fontSize: '0.7rem' }}>{formatARS(calculos.total, cotizacion)}</Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Box>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* ==================== STEP 2: Cliente ==================== */}
        {activeStep === 2 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Datos del Cliente</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Nombre del cliente *" value={clienteData.nombre} required size="small"
                  error={!clienteData.nombre.trim() && !!error}
                  onChange={(e) => setClienteData({ ...clienteData, nombre: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Empresa *" value={clienteData.empresa} required size="small"
                  error={!clienteData.empresa.trim() && !!error}
                  onChange={(e) => setClienteData({ ...clienteData, empresa: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Email (opcional)" type="email" value={clienteData.email} size="small"
                  onChange={(e) => setClienteData({ ...clienteData, email: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Teléfono (opcional)" value={clienteData.telefono} size="small"
                  helperText="Con código de país para WhatsApp, ej: 5491155551234"
                  onChange={(e) => setClienteData({ ...clienteData, telefono: e.target.value })} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Notas adicionales" multiline rows={2} value={clienteData.notas} size="small"
                  onChange={(e) => setClienteData({ ...clienteData, notas: e.target.value })} />
              </Grid>
            </Grid>
          </Paper>
        )}

        {/* ==================== STEP 3: Resumen ==================== */}
        {activeStep === 3 && planActual && (
          <Grid container spacing={2}>
            <Grid item xs={12} md={8}>
              <Paper sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>{planActual.nombre}</Typography>
                    <Chip label={periodoLabel} size="small" sx={{ mt: 0.5 }} />
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="caption" color="text.secondary">Lista: {formatCurrency(planActual.precioLista)}/mes</Typography>
                    <Typography variant="caption" sx={{ display: 'block', color: '#9e9e9e', fontSize: '0.65rem' }}>{formatARS(planActual.precioLista, cotizacion)}</Typography>
                  </Box>
                </Box>
                <Divider sx={{ my: 1 }} />
                <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Módulos</Typography>
                {Object.keys(modulosSeleccionados).map(idx => {
                  const mod = modulosConProveedor[parseInt(idx)];
                  if (!mod) return null;
                  return (
                    <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.85rem' }}>{mod.nombre}</Typography>
                      <PrecioConARS usd={mod[periodo]} cotizacion={cotizacion} />
                    </Box>
                  );
                })}
                <Divider sx={{ my: 1 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Subtotal</Typography>
                  <PrecioConARS usd={calculos.subtotal} cotizacion={cotizacion} fontWeight={600} />
                </Box>
                {metodoPagoActual && calculos.porcentajePago !== 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.3 }}>
                    <Typography variant="body2" sx={{ color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100', fontSize: '0.85rem' }}>
                      {metodoPagoActual.nombre} ({calculos.porcentajePago > 0 ? '+' : ''}{calculos.porcentajePago}%)
                    </Typography>
                    <PrecioConARS usd={calculos.ajustePago} cotizacion={cotizacion} color={calculos.ajustePago < 0 ? '#2E7D32' : '#E65100'} />
                  </Box>
                )}
                {descuentoSeleccionado && (() => {
                  const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                  return desc ? (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.3 }}>
                      <Typography variant="body2" color="error" sx={{ fontSize: '0.85rem' }}>Desc: {desc.nombre} ({desc.porcentaje}%)</Typography>
                      <PrecioConARS usd={-calculos.descuentoMonto} cotizacion={cotizacion} color="#d32f2f" />
                    </Box>
                  ) : null;
                })()}
                <Divider sx={{ my: 1 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatCurrency(calculos.total)}</Typography>
                    <Typography variant="body2" sx={{ color: '#9e9e9e' }}>{formatARS(calculos.total, cotizacion)}</Typography>
                  </Box>
                </Box>
              </Paper>
            </Grid>
            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 1.5, mb: 1.5, bgcolor: '#FFF8E1', border: '1px solid #FFE082' }}>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Cotización Dólar</Typography>
                <TextField fullWidth size="small" type="number" value={cotizacion}
                  onChange={(e) => setCotizacion(parseFloat(e.target.value) || 0)}
                  InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment>, endAdornment: <InputAdornment position="end">ARS/USD</InputAdornment> }}
                  sx={{ mt: 0.5 }} />
              </Paper>
              <Paper sx={{ p: 2, mb: 1.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Cliente</Typography>
                {clienteData.nombre && <Typography variant="body2" sx={{ fontSize: '0.85rem' }}><strong>Nombre:</strong> {clienteData.nombre}</Typography>}
                {clienteData.empresa && <Typography variant="body2" sx={{ fontSize: '0.85rem' }}><strong>Empresa:</strong> {clienteData.empresa}</Typography>}
                {clienteData.email && <Typography variant="body2" sx={{ fontSize: '0.85rem' }}><strong>Email:</strong> {clienteData.email}</Typography>}
                {clienteData.telefono && <Typography variant="body2" sx={{ fontSize: '0.85rem' }}><strong>Tel:</strong> {clienteData.telefono}</Typography>}
              </Paper>
              {metodoPagoActual && (
                <Paper sx={{ p: 2, mb: 1.5 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Forma de Pago</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>{metodoPagoActual.nombre}</Typography>
                </Paper>
              )}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={handleGuardar}>Guardar</Button>
                <Button fullWidth variant="outlined" startIcon={<PictureAsPdfIcon />} onClick={handleDescargarPDF}>PDF</Button>
                <Button fullWidth variant="outlined" startIcon={<WhatsAppIcon />} onClick={handleEnviarWhatsApp}
                  sx={{ borderColor: '#25D366', color: '#25D366', '&:hover': { borderColor: '#128C7E', bgcolor: '#25D36610' } }}>WhatsApp</Button>
                <Button fullWidth variant="outlined" startIcon={<EmailIcon />} onClick={handleEnviarEmail}
                  sx={{ borderColor: '#1976d2', color: '#1976d2' }}>Email</Button>
              </Box>
            </Grid>
          </Grid>
        )}
      </Container>
    </Box>
  );
};

export default NuevoPresupuesto;
