/**
 * Página para crear un nuevo presupuesto
 * Flujo: Plan y Período → Módulos y Pago → Cliente → Resumen
 * Step 1: cockpit de ventas con multi-pago, matrix modal, multi-cotización
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, TextField, Grid,
  Card, CardContent, CardActions, Chip, Checkbox,
  Divider, Alert, IconButton, MenuItem, Select, FormControl,
  InputLabel, Stepper, Step, StepButton, useMediaQuery, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  InputAdornment, Dialog, DialogTitle, DialogContent, DialogActions,
  Badge
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MenuIcon from '@mui/icons-material/Menu';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import TableChartIcon from '@mui/icons-material/TableChart';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useAuth } from '../contexts/AuthContext';
import { getConfig, savePresupuesto, formatCurrency, formatARS, saveCotizacion } from '../services/storage';
import { generarPDF } from '../services/pdfGenerator';

const PERIODOS = [
  { key: 'mensual', label: 'Mensual', short: 'Mens.' },
  { key: 'trimestral', label: 'Trimestral', short: 'Trim.' },
  { key: 'semestral', label: 'Semestral', short: 'Sem.' },
  { key: 'anual', label: 'Anual', short: 'Anual' }
];

const steps = ['Plan', 'Módulos y Pago', 'Cliente', 'Resumen'];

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
  const [matrixOpen, setMatrixOpen] = useState(false);

  const [planSeleccionado, setPlanSeleccionado] = useState(null);
  const [periodo, setPeriodo] = useState('mensual');
  const [modulosSeleccionados, setModulosSeleccionados] = useState({});
  const [proveedorTierIdx, setProveedorTierIdx] = useState(0);
  const [metodosPagoIds, setMetodosPagoIds] = useState([]);
  const [descuentoSeleccionado, setDescuentoSeleccionado] = useState(null);
  const [clienteData, setClienteData] = useState({ nombre: '', empresa: '', email: '', telefono: '', notas: '' });

  // Multi-cotización: array de variantes guardadas
  const [cotizaciones, setCotizaciones] = useState([]);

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
    setMetodosPagoIds([]);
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

  // Subtotal for any period
  const getSubtotalForPeriod = (per) => {
    let total = 0;
    Object.keys(modulosSeleccionados).forEach(idx => {
      const mod = modulosConProveedor[parseInt(idx)];
      if (mod) total += mod[per] || 0;
    });
    return total;
  };

  const metodosPagoDisponibles = useMemo(() => {
    if (!config) return [];
    return (config.metodosPago || []).filter(m => m.activo && m.periodos[periodo]?.disponible);
  }, [config, periodo]);

  // Calculos for the primary (first) selected payment method
  const calculos = useMemo(() => {
    const subtotal = subtotalModulos;
    const firstMpId = metodosPagoIds[0];
    const firstMp = firstMpId && config ? (config.metodosPago || []).find(m => m.id === firstMpId) : null;
    let ajustePago = 0, porcentajePago = 0;
    if (firstMp) {
      porcentajePago = firstMp.periodos[periodo]?.porcentaje || 0;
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
  }, [subtotalModulos, metodosPagoIds, periodo, descuentoSeleccionado, config]);

  const calcularTotalParaMetodo = (mp) => {
    const pct = mp.periodos[periodo]?.porcentaje || 0;
    const ajuste = subtotalModulos * (pct / 100);
    let totalConPago = subtotalModulos + ajuste;
    if (descuentoSeleccionado && config) {
      const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
      if (desc) totalConPago -= totalConPago * (desc.porcentaje / 100);
    }
    return totalConPago;
  };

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

  const toggleMetodoPago = (mpId) => {
    setMetodosPagoIds(prev => prev.includes(mpId) ? prev.filter(id => id !== mpId) : [...prev, mpId]);
  };

  const getModulosDetalle = () => {
    const det = [];
    Object.keys(modulosSeleccionados).forEach(idx => {
      const mod = modulosConProveedor[parseInt(idx)];
      if (mod) det.push({ nombre: mod.nombre, precio: mod[periodo] || 0 });
    });
    return det;
  };

  const getSelectedMetodosPago = () => {
    if (!config) return [];
    return metodosPagoIds.map(id => {
      const mp = (config.metodosPago || []).find(m => m.id === id);
      if (!mp) return null;
      const pct = mp.periodos[periodo]?.porcentaje || 0;
      const total = calcularTotalParaMetodo(mp);
      return { id: mp.id, nombre: mp.nombre, porcentaje: pct, total };
    }).filter(Boolean);
  };

  // Save current selections as a cotización variant
  const handleGuardarCotizacion = () => {
    if (!planActual) return;
    const variante = {
      id: Date.now(),
      plan: { id: planActual.id, nombre: planActual.nombre, precioLista: planActual.precioLista },
      periodo,
      periodoLabel: PERIODOS.find(p => p.key === periodo)?.label || periodo,
      modulos: getModulosDetalle(),
      metodosPago: getSelectedMetodosPago(),
      descuento: descuentoSeleccionado ? config.descuentos.find(d => d.id === descuentoSeleccionado) : null,
      subtotal: calculos.subtotal,
      total: calculos.total
    };
    setCotizaciones(prev => [...prev, variante]);
  };

  const handleEliminarCotizacion = (id) => {
    setCotizaciones(prev => prev.filter(c => c.id !== id));
  };

  const handleGuardar = async () => {
    if (!planSeleccionado && cotizaciones.length === 0) { setError('Debés seleccionar un plan'); return; }
    if (!clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (!clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }

    const modulosDetalle = getModulosDetalle();
    const descuento = descuentoSeleccionado ? config.descuentos.find(d => d.id === descuentoSeleccionado) : null;

    const presupuesto = {
      plan: planActual ? { id: planActual.id, nombre: planActual.nombre, precioLista: planActual.precioLista, periodo } : cotizaciones[0]?.plan,
      modulos: modulosDetalle, adicionales: modulosDetalle,
      metodosPago: getSelectedMetodosPago(),
      metodoPago: getSelectedMetodosPago()[0] || null,
      descuento: descuento ? { id: descuento.id, nombre: descuento.nombre, porcentaje: descuento.porcentaje, monto: calculos.descuentoMonto } : null,
      cliente: clienteData, subtotal: calculos.subtotal, descuentoMonto: calculos.descuentoMonto, total: calculos.total,
      cotizacionDolar: cotizacion, totalARS: calculos.total * cotizacion,
      cotizaciones: cotizaciones.length > 0 ? cotizaciones : undefined,
      creadoPor: user?.nombre || 'Sistema', creadoPorId: user?.id || null, estado: 'borrador'
    };
    const result = await savePresupuesto(presupuesto);
    if (result.success) { await saveCotizacion(cotizacion); setGuardado(true); setTimeout(() => navigate('/guardados'), 1500); }
    else { setError('Error al guardar: ' + result.error); }
  };

  const getPDFData = () => ({
    plan: planActual ? { ...planActual, precio: calculos.subtotal } : cotizaciones[0]?.plan,
    periodo,
    adicionales: getModulosDetalle(),
    descuento: descuentoSeleccionado ? config.descuentos.find(d => d.id === descuentoSeleccionado) : null,
    metodosPago: getSelectedMetodosPago(),
    metodoPago: getSelectedMetodosPago()[0] || null,
    cliente: clienteData,
    calculos: { precioPlan: calculos.subtotal, subtotal: calculos.subtotal, descuento: calculos.descuentoMonto, total: calculos.total },
    empresa: config.empresa, cotizacionDolar: cotizacion,
    cotizaciones: cotizaciones.length > 0 ? cotizaciones : undefined
  });

  const handleDescargarPDF = async () => { if ((!planActual && cotizaciones.length === 0) || !config) return; await generarPDF(getPDFData()); };

  const handleEnviarWhatsApp = async () => {
    if ((!planActual && cotizaciones.length === 0) || !config) return;
    const planNombre = planActual?.nombre || cotizaciones[0]?.plan?.nombre || 'Plan';
    const periodoLbl = PERIODOS.find(p => p.key === periodo)?.label || periodo;
    const totalARS = formatARS(calculos.total, cotizacion);
    const msg = `Hola ${clienteData.nombre}, te envío el presupuesto de *${planNombre}* (${periodoLbl}):\n\nTotal: *${formatCurrency(calculos.total)}* (${totalARS})\n\nSaludos, ${user?.nombre || 'Boxer Gestión'}`;
    await generarPDF(getPDFData());
    let tel = (clienteData.telefono || '').replace(/\D/g, '');
    if (tel && !tel.startsWith('549')) tel = '549' + tel;
    window.open(tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleEnviarEmail = async () => {
    if ((!planActual && cotizaciones.length === 0) || !config) return;
    const planNombre = planActual?.nombre || cotizaciones[0]?.plan?.nombre || 'Plan';
    const periodoLbl = PERIODOS.find(p => p.key === periodo)?.label || periodo;
    const totalARS = formatARS(calculos.total, cotizacion);
    const subject = `Presupuesto ${planNombre} - Boxer Gestión`;
    const body = `Hola ${clienteData.nombre},\n\nTe envío el presupuesto de ${planNombre} (${periodoLbl}):\n\nTotal: ${formatCurrency(calculos.total)} (${totalARS})\n\nSaludos,\n${user?.nombre || 'Boxer Gestión'}`;
    await generarPDF(getPDFData());
    window.open(`mailto:${clienteData.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  if (!config) return null;
  const planesActivos = config.planes.filter(p => p.activo);
  const periodoLabel = PERIODOS.find(p => p.key === periodo)?.label || periodo;

  // ===== Payment Matrix Modal =====
  const PaymentMatrixModal = () => {
    if (!planActual || !config) return null;
    const allMethods = (config.metodosPago || []).filter(m => m.activo);
    return (
      <Dialog open={matrixOpen} onClose={() => setMatrixOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Tabla de Formas de Pago — {planActual.nombre}
          <Typography variant="body2" color="text.secondary">Cotización: ${cotizacion} ARS/USD</Typography>
        </DialogTitle>
        <DialogContent>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}></TableCell>
                  {PERIODOS.map(p => (
                    <TableCell key={p.key} align="center" sx={{ fontWeight: 700 }}>{p.label}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {allMethods.map(mp => {
                  return (
                    <React.Fragment key={mp.id}>
                      <TableRow sx={{ bgcolor: '#f8f8f8' }}>
                        <TableCell colSpan={5} sx={{ fontWeight: 700, textAlign: 'center', borderBottom: '1px solid #ccc', py: 0.5, fontSize: '0.85rem' }}>
                          {mp.nombre}
                        </TableCell>
                      </TableRow>
                      {/* Descuento/Recargo row */}
                      <TableRow>
                        <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#555' }}>Descuento/Recargo</TableCell>
                        {PERIODOS.map(p => {
                          const info = mp.periodos[p.key];
                          if (!info?.disponible) return <TableCell key={p.key} align="center"><Typography variant="caption" color="text.secondary">NO APLICA</Typography></TableCell>;
                          const pct = info.porcentaje || 0;
                          return (
                            <TableCell key={p.key} align="center">
                              <Typography variant="body2" sx={{ fontWeight: 600, color: pct < 0 ? '#2E7D32' : pct > 0 ? '#E65100' : '#555' }}>
                                {pct === 0 ? '0,00%' : `${pct > 0 ? '' : ''}${pct.toFixed(2).replace('.', ',')}%`}
                              </Typography>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                      {/* A cobrar row */}
                      <TableRow>
                        <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#555' }}>A cobrar</TableCell>
                        {PERIODOS.map(p => {
                          const info = mp.periodos[p.key];
                          if (!info?.disponible) return <TableCell key={p.key} align="center"><Typography variant="caption" color="text.secondary">NO APLICA</Typography></TableCell>;
                          const sub = getSubtotalForPeriod(p.key);
                          const pct = info.porcentaje || 0;
                          const total = sub + sub * (pct / 100);
                          let finalTotal = total;
                          if (descuentoSeleccionado) {
                            const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                            if (desc) finalTotal -= finalTotal * (desc.porcentaje / 100);
                          }
                          return (
                            <TableCell key={p.key} align="center">
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatARS(finalTotal, cotizacion)}</Typography>
                              <Typography variant="caption" sx={{ color: '#888' }}>{formatCurrency(finalTotal)}</Typography>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    </React.Fragment>
                  );
                })}
                {/* USD row at bottom */}
                <TableRow sx={{ bgcolor: '#e8f5e9' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Subtotal USD</TableCell>
                  {PERIODOS.map(p => (
                    <TableCell key={p.key} align="center" sx={{ fontWeight: 700, color: '#0066CC' }}>
                      {formatCurrency(getSubtotalForPeriod(p.key))}
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{ mt: 1, textAlign: 'right' }}>
            <Typography variant="caption" color="text.secondary">USD {formatCurrency(cotizacion).replace('USD', '').trim()} = Cotización</Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMatrixOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 1, md: 2 } }}>
        {/* Header */}
        <Box sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          {isMobile && <IconButton onClick={onMenuToggle} size="small"><MenuIcon /></IconButton>}
          <Typography variant="h5" component="h1" sx={{ color: '#212121', fontWeight: 700, fontSize: { xs: '1.2rem', md: '1.5rem' } }}>Nuevo Presupuesto</Typography>
          {cotizaciones.length > 0 && (
            <Badge badgeContent={cotizaciones.length} color="primary" sx={{ ml: 1 }}>
              <Chip label="Cotizaciones" size="small" variant="outlined" />
            </Badge>
          )}
        </Box>

        {guardado && <Alert severity="success" sx={{ mb: 1 }} icon={<CheckCircleIcon />}>Presupuesto guardado exitosamente. Redirigiendo...</Alert>}
        {error && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError(null)}>{error}</Alert>}

        {/* Stepper + nav */}
        <Paper sx={{ px: 2, py: 1, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1, position: 'sticky', top: 0, zIndex: 10, overflow: 'hidden' }}>
          <IconButton onClick={handleBack} disabled={activeStep === 0} size="small" sx={{ bgcolor: '#f5f5f5', width: 32, height: 32, flexShrink: 0 }}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Stepper activeStep={activeStep} alternativeLabel nonLinear
            sx={{ flex: 1, minWidth: 0,
              '& .MuiStepLabel-label': { fontSize: '0.72rem', mt: 0.5 },
              '& .MuiStepLabel-alternativeLabel': { mt: 0 },
              '& .MuiStepIcon-root': { fontSize: '1.3rem' },
              '& .MuiStepConnector-root': { top: 10 },
            }}>
            {steps.map((label, index) => (
              <Step key={label} completed={!!completedSteps[index]}>
                <StepButton onClick={() => handleStepClick(index)} sx={{ cursor: canGoToStep(index) ? 'pointer' : 'default', py: 0 }}>{label}</StepButton>
              </Step>
            ))}
          </Stepper>
          {activeStep < steps.length - 1 ? (
            <IconButton onClick={handleNext} size="small" sx={{ bgcolor: '#18181b', color: '#fff', width: 32, height: 32, flexShrink: 0, '&:hover': { bgcolor: '#333' } }}>
              <ArrowForwardIcon fontSize="small" />
            </IconButton>
          ) : (
            <IconButton onClick={handleGuardar} size="small" sx={{ bgcolor: '#00C853', color: '#fff', width: 32, height: 32, flexShrink: 0, '&:hover': { bgcolor: '#00A844' } }}>
              <SaveIcon fontSize="small" />
            </IconButton>
          )}
        </Paper>

        {/* ==================== STEP 0: Elegir Plan ==================== */}
        {activeStep === 0 && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <Paper sx={{ display: 'inline-flex', p: 0.5, bgcolor: '#f4f4f5' }}>
                {PERIODOS.map(p => (
                  <Button key={p.key} variant={periodo === p.key ? 'contained' : 'text'}
                    onClick={() => { setPeriodo(p.key); setMetodosPagoIds([]); }}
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
                      onDoubleClick={() => { setPlanSeleccionado(plan.id); setCompletedSteps(prev => ({ ...prev, 0: true })); setActiveStep(1); }}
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
                          <Typography variant="h5" sx={{ fontWeight: 700 }}>{formatARS(plan.precioLista, cotizacion)}</Typography>
                          <Typography variant="caption" color="text.secondary">/mes</Typography>
                        </Box>
                        <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.7rem' }}>{formatCurrency(plan.precioLista)}</Typography>
                        <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          <Chip label={`${periodoLabel}: ${formatARS(precioTotal, cotizacion)}`} size="small"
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
                                {mod.nombre}{mod.habilitadoVenta && <span style={{ color: '#999' }}> {formatARS(mod[periodo], cotizacion)}</span>}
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
            {/* Toolbar */}
            <Paper sx={{ p: 1.5, mb: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: planActual.color, whiteSpace: 'nowrap' }}>{planActual.nombre}</Typography>
              <Divider orientation="vertical" flexItem />
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {PERIODOS.map(p => (
                  <Chip key={p.key} label={isMobile ? p.short : p.label} size="small"
                    onClick={() => { setPeriodo(p.key); setMetodosPagoIds([]); }}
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
              <Box sx={{ ml: 'auto' }}>
                <Button size="small" variant="outlined" startIcon={<TableChartIcon />}
                  onClick={() => setMatrixOpen(true)}
                  sx={{ fontSize: '0.7rem', textTransform: 'none' }}>
                  Ver Tabla de Pagos
                </Button>
              </Box>
            </Paper>

            <Grid container spacing={1.5}>
              {/* LEFT: Modules table */}
              <Grid item xs={12} lg={8}>
                <TableContainer component={Paper}>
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
                          }} onClick={() => { setPeriodo(p.key); setMetodosPagoIds([]); }}>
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
                                  {val > 0 ? formatARS(val, cotizacion) : '—'}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        );
                      })}
                      <TableRow sx={{ bgcolor: '#f8f9fa' }}>
                        <TableCell colSpan={2} sx={{ fontWeight: 700, fontSize: '0.85rem', borderTop: '2px solid #ddd' }}>Subtotal</TableCell>
                        {PERIODOS.map(p => {
                          const sub = getSubtotalForPeriod(p.key);
                          const isActive = periodo === p.key;
                          return (
                            <TableCell key={p.key} align="right" sx={{
                              fontWeight: 700, fontSize: isActive ? '0.95rem' : '0.8rem',
                              color: isActive ? planActual.color : '#555', borderTop: '2px solid #ddd', px: 1
                            }}>
                              {formatARS(sub, cotizacion)}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>

              {/* RIGHT: Payment + Discount + Total + Guardar cotización */}
              <Grid item xs={12} lg={4}>
                <Box sx={{ position: { lg: 'sticky' }, top: { lg: 70 } }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, fontSize: '0.8rem', textTransform: 'uppercase', color: '#555' }}>
                    Formas de Pago ({periodoLabel}) — seleccioná una o más
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, mb: 1.5 }}>
                    {metodosPagoDisponibles.map(mp => {
                      const pct = mp.periodos[periodo]?.porcentaje || 0;
                      const isSel = metodosPagoIds.includes(mp.id);
                      const totalConPago = calcularTotalParaMetodo(mp);
                      return (
                        <Paper key={mp.id} onClick={() => toggleMetodoPago(mp.id)} elevation={0}
                          sx={{ p: 1.2, cursor: 'pointer',
                            border: isSel ? '2px solid #0066CC' : '1px solid #e4e4e7',
                            bgcolor: isSel ? '#F0F7FF' : '#fff',
                            transition: 'all 0.15s', '&:hover': { borderColor: '#0066CC' } }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                              <Checkbox checked={isSel} size="small" sx={{ p: 0.3, '&.Mui-checked': { color: '#0066CC' } }} />
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', lineHeight: 1.2 }}>{mp.nombre}</Typography>
                                {pct !== 0 && <Typography variant="caption" sx={{ color: pct < 0 ? '#2E7D32' : '#E65100', fontWeight: 600, fontSize: '0.68rem' }}>
                                  {pct > 0 ? '+' : ''}{pct}%
                                </Typography>}
                              </Box>
                            </Box>
                            <Box sx={{ textAlign: 'right' }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: '#0066CC', fontSize: '0.82rem' }}>{formatARS(totalConPago, cotizacion)}</Typography>
                              <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.62rem' }}>{formatCurrency(totalConPago)}</Typography>
                            </Box>
                          </Box>
                        </Paper>
                      );
                    })}
                    {metodosPagoDisponibles.length === 0 && (
                      <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 1 }}>Sin métodos para {periodoLabel}</Typography>
                    )}
                  </Box>

                  <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                    <InputLabel sx={{ fontSize: '0.8rem' }}>Descuento</InputLabel>
                    <Select value={descuentoSeleccionado || ''} onChange={(e) => setDescuentoSeleccionado(e.target.value || null)} label="Descuento" sx={{ fontSize: '0.85rem' }}>
                      <MenuItem value="">Sin descuento</MenuItem>
                      {descuentosActivos.map(d => <MenuItem key={d.id} value={d.id}>{d.nombre} ({d.porcentaje}%)</MenuItem>)}
                    </Select>
                  </FormControl>

                  {/* TOTAL */}
                  <Paper sx={{ p: 1.5, bgcolor: '#f0f4ff', border: '2px solid #0066CC', borderRadius: 2, mb: 1.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="h5" sx={{ fontWeight: 800, color: '#0066CC', lineHeight: 1.1 }}>{formatARS(calculos.total, cotizacion)}</Typography>
                        <Typography variant="caption" sx={{ color: '#777', fontSize: '0.7rem' }}>{formatCurrency(calculos.total)}</Typography>
                      </Box>
                    </Box>
                  </Paper>

                  {/* Guardar cotización button */}
                  <Button fullWidth variant="outlined" startIcon={<AddIcon />} onClick={handleGuardarCotizacion}
                    sx={{ mb: 1, fontSize: '0.8rem', textTransform: 'none' }}>
                    Guardar como cotización
                  </Button>

                  {/* Saved cotizaciones */}
                  {cotizaciones.length > 0 && (
                    <Paper sx={{ p: 1, mb: 1, bgcolor: '#fafafa' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#555', textTransform: 'uppercase', fontSize: '0.7rem' }}>
                        Cotizaciones guardadas ({cotizaciones.length})
                      </Typography>
                      {cotizaciones.map((c, idx) => (
                        <Box key={c.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.3, borderBottom: '1px solid #eee' }}>
                          <Box>
                            <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem' }}>
                              {idx + 1}. {c.plan.nombre} — {c.periodoLabel}
                            </Typography>
                            <Typography variant="caption" sx={{ display: 'block', color: '#0066CC', fontWeight: 600, fontSize: '0.7rem' }}>
                              {formatARS(c.total, cotizacion)}
                            </Typography>
                          </Box>
                          <IconButton size="small" onClick={() => handleEliminarCotizacion(c.id)} sx={{ p: 0.3 }}>
                            <DeleteIcon fontSize="small" sx={{ fontSize: 16, color: '#999' }} />
                          </IconButton>
                        </Box>
                      ))}
                    </Paper>
                  )}
                </Box>
              </Grid>
            </Grid>

            <PaymentMatrixModal />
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
                  helperText="Sin 0 ni 15. Ej: 1155551234 — se agrega 549 automáticamente"
                  InputProps={{ startAdornment: <InputAdornment position="start">+549</InputAdornment> }}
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
        {activeStep === 3 && (planActual || cotizaciones.length > 0) && (
          <Grid container spacing={2}>
            <Grid item xs={12} md={8}>
              {/* All cotizaciones (saved + current if not duplicated) */}
              {cotizaciones.map((c, idx) => (
                <Paper key={c.id} sx={{ p: 2, mb: 1.5, borderLeft: `4px solid #0066CC` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cotización {idx + 1}: {c.plan.nombre}</Typography>
                      <Chip label={c.periodoLabel} size="small" sx={{ mt: 0.3 }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(c.total, cotizacion)}</Typography>
                      <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatCurrency(c.total)}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                    {c.modulos.map((m, i) => <Chip key={i} label={m.nombre} size="small" variant="outlined" sx={{ fontSize: '0.7rem' }} />)}
                  </Box>
                  {c.metodosPago.length > 0 && (
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.68rem' }}>Formas de Pago</Typography>
                      {c.metodosPago.map(mp => (
                        <Box key={mp.id} sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.3 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                            {mp.nombre} {mp.porcentaje !== 0 && <span style={{ color: mp.porcentaje < 0 ? '#2E7D32' : '#E65100' }}>({mp.porcentaje > 0 ? '+' : ''}{mp.porcentaje}%)</span>}
                          </Typography>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, color: '#0066CC' }}>{formatARS(mp.total, cotizacion)}</Typography>
                            <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.6rem' }}>{formatCurrency(mp.total)}</Typography>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Paper>
              ))}
              {/* Current unsaved config — only show if no cotizaciones saved yet */}
              {cotizaciones.length === 0 && planActual && (
                <Paper sx={{ p: 2, mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>{planActual.nombre}</Typography>
                      <Chip label={periodoLabel} size="small" sx={{ mt: 0.5 }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(calculos.total, cotizacion)}</Typography>
                      <Typography variant="body2" sx={{ color: '#9e9e9e' }}>{formatCurrency(calculos.total)}</Typography>
                    </Box>
                  </Box>
                  <Divider sx={{ my: 1 }} />
                  <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Módulos incluidos</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, mb: 1 }}>
                    {Object.keys(modulosSeleccionados).map(idx => {
                      const mod = modulosConProveedor[parseInt(idx)];
                      if (!mod) return null;
                      return <Chip key={idx} label={mod.nombre} size="small" variant="outlined" sx={{ fontSize: '0.72rem' }} />;
                    })}
                  </Box>
                  {metodosPagoIds.length > 0 && (
                    <>
                      <Divider sx={{ my: 1 }} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Formas de Pago</Typography>
                      {getSelectedMetodosPago().map(mp => (
                        <Box key={mp.id} sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.85rem' }}>
                            {mp.nombre} {mp.porcentaje !== 0 && <span style={{ color: mp.porcentaje < 0 ? '#2E7D32' : '#E65100' }}>({mp.porcentaje > 0 ? '+' : ''}{mp.porcentaje}%)</span>}
                          </Typography>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(mp.total, cotizacion)}</Typography>
                            <Typography variant="caption" sx={{ color: '#9e9e9e', fontSize: '0.65rem' }}>{formatCurrency(mp.total)}</Typography>
                          </Box>
                        </Box>
                      ))}
                    </>
                  )}
                </Paper>
              )}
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
