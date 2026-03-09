/**
 * Página para crear un nuevo presupuesto
 * Flujo: Módulos y Pagos → Cliente → Resumen
 * All 3 plans shown side-by-side with full module tables
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, TextField, Grid,
  Card, CardContent, Chip, Checkbox,
  Divider, Alert, IconButton, MenuItem, Select, FormControl,
  InputLabel, Stepper, Step, StepButton, useMediaQuery, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  InputAdornment,
  Badge
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MenuIcon from '@mui/icons-material/Menu';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useAuth } from '../contexts/AuthContext';
import { getConfig, savePresupuesto, formatARS, saveCotizacion } from '../services/storage';
import { generarPDF } from '../services/pdfGenerator';

const PERIODOS = [
  { key: 'mensual', label: 'Mensual', short: 'Mens.' },
  { key: 'trimestral', label: 'Trimestral', short: 'Trim.' },
  { key: 'semestral', label: 'Semestral', short: 'Sem.' },
  { key: 'anual', label: 'Anual', short: 'Anual' }
];

const steps = ['Módulos y Pagos', 'Cliente', 'Resumen'];

// Helper: format USD
const fmtUSD = (amount) => 'USD ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);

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
  // Per-plan state: { [planId]: { modulos: {idx: true}, proveedorTierIdx: 0, metodosPagoIds: [], descuentoId: null } }
  const [planStates, setPlanStates] = useState({});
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

  // Initialize per-plan states when config loads
  useEffect(() => {
    if (!config) return;
    const states = {};
    config.planes.filter(p => p.activo).forEach(plan => {
      const modulos = {};
      plan.modulos.forEach((m, i) => { if (m.habilitadoVenta) modulos[i] = true; });
      states[plan.id] = { modulos, proveedorTierIdx: 0, metodosPagoIds: [], descuentoId: null };
    });
    setPlanStates(states);
    // Default select first plan
    const first = config.planes.find(p => p.activo);
    if (first) setPlanSeleccionado(first.id);
  }, [config]);

  const updatePlanState = (planId, key, value) => {
    setPlanStates(prev => ({ ...prev, [planId]: { ...prev[planId], [key]: value } }));
  };

  const planActual = useMemo(() => {
    if (!config || !planSeleccionado) return null;
    return config.planes.find(p => p.id === planSeleccionado);
  }, [config, planSeleccionado]);

  // Get modules for a plan with proveedor tier applied
  const getModulosForPlan = (plan, tierIdx) => {
    if (!plan) return [];
    const opts = plan.proveedoresOpciones || [];
    const tier = opts[tierIdx] || opts[0];
    return plan.modulos.map(mod => {
      if (mod.esProveedor && tier) {
        return { ...mod, nombre: tier.nombre, mensual: tier.mensual, trimestral: tier.trimestral, semestral: tier.semestral, anual: tier.anual };
      }
      return mod;
    });
  };

  // Get subtotal for a plan in given period
  const getSubtotalForPlan = (plan, per) => {
    const ps = planStates[plan.id];
    if (!ps) return 0;
    const mods = getModulosForPlan(plan, ps.proveedorTierIdx);
    let total = 0;
    Object.keys(ps.modulos).forEach(idx => {
      const mod = mods[parseInt(idx)];
      if (mod) total += mod[per] || 0;
    });
    return total;
  };

  // Calculate total for a plan+method combo
  const calcTotalForPlanMethod = (plan, mp, per) => {
    const sub = getSubtotalForPlan(plan, per);
    const pct = mp.periodos[per]?.porcentaje || 0;
    let total = sub + sub * (pct / 100);
    const ps = planStates[plan.id];
    if (ps?.descuentoId && config) {
      const desc = config.descuentos.find(d => d.id === ps.descuentoId);
      if (desc) total -= total * (desc.porcentaje / 100);
    }
    return total;
  };

  // Calculos for the currently selected plan
  const calculos = useMemo(() => {
    if (!planActual || !planStates[planActual.id]) return { subtotal: 0, total: 0, descuentoMonto: 0 };
    const ps = planStates[planActual.id];
    const subtotal = getSubtotalForPlan(planActual, periodo);
    const firstMpId = ps.metodosPagoIds[0];
    const firstMp = firstMpId && config ? (config.metodosPago || []).find(m => m.id === firstMpId) : null;
    let ajustePago = 0;
    if (firstMp) {
      const pct = firstMp.periodos[periodo]?.porcentaje || 0;
      ajustePago = subtotal * (pct / 100);
    }
    const totalConPago = subtotal + ajustePago;
    let descuentoMonto = 0;
    if (ps.descuentoId && config) {
      const desc = config.descuentos.find(d => d.id === ps.descuentoId);
      if (desc) descuentoMonto = totalConPago * (desc.porcentaje / 100);
    }
    return { subtotal, total: totalConPago - descuentoMonto, descuentoMonto };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planActual, planStates, periodo, config]);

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
    if (activeStep === 1 && !clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (activeStep === 1 && !clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }
    setError(null);
    setCompletedSteps(prev => ({ ...prev, [activeStep]: true }));
    setActiveStep(prev => Math.min(prev + 1, steps.length - 1));
  };
  const handleBack = () => { setError(null); setActiveStep(prev => Math.max(prev - 1, 0)); };

  const getModulosDetalle = () => {
    if (!planActual || !planStates[planActual.id]) return [];
    const ps = planStates[planActual.id];
    const mods = getModulosForPlan(planActual, ps.proveedorTierIdx);
    const det = [];
    Object.keys(ps.modulos).forEach(idx => {
      const mod = mods[parseInt(idx)];
      if (mod) det.push({ nombre: mod.nombre, precio: mod[periodo] || 0 });
    });
    return det;
  };

  // Get ALL modules (selected + unselected) for PDF with selected flag
  const getAllModulosForPDF = () => {
    if (!planActual || !planStates[planActual.id]) return [];
    const ps = planStates[planActual.id];
    const mods = getModulosForPlan(planActual, ps.proveedorTierIdx);
    return mods.map((mod, idx) => ({
      nombre: mod.nombre, precio: mod[periodo] || 0,
      selected: !!ps.modulos[idx], habilitadoVenta: mod.habilitadoVenta
    }));
  };

  const getSelectedMetodosPago = () => {
    if (!config || !planActual || !planStates[planActual.id]) return [];
    const ps = planStates[planActual.id];
    return ps.metodosPagoIds.map(id => {
      const mp = (config.metodosPago || []).find(m => m.id === id);
      if (!mp) return null;
      const pct = mp.periodos[periodo]?.porcentaje || 0;
      const total = calcTotalForPlanMethod(planActual, mp, periodo);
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
      allModulos: getAllModulosForPDF(),
      metodosPago: getSelectedMetodosPago(),
      descuento: planStates[planActual.id]?.descuentoId ? config.descuentos.find(d => d.id === planStates[planActual.id].descuentoId) : null,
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
    const ps = planStates[planActual?.id];
    const descuento = ps?.descuentoId ? config.descuentos.find(d => d.id === ps.descuentoId) : null;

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
    if (result.success) {
      await saveCotizacion(cotizacion);
      await generarPDF(getPDFData());
      setGuardado(true);
      setTimeout(() => navigate('/guardados'), 2000);
    } else { setError('Error al guardar: ' + result.error); }
  };

  const getPDFData = () => ({
    plan: planActual ? { ...planActual, precio: calculos.subtotal } : cotizaciones[0]?.plan,
    periodo,
    adicionales: getModulosDetalle(),
    allModulos: getAllModulosForPDF(),
    descuento: planStates[planActual?.id]?.descuentoId ? config.descuentos.find(d => d.id === planStates[planActual.id].descuentoId) : null,
    metodosPago: getSelectedMetodosPago(),
    metodoPago: getSelectedMetodosPago()[0] || null,
    cliente: clienteData,
    calculos: { precioPlan: calculos.subtotal, subtotal: calculos.subtotal, descuento: calculos.descuentoMonto, total: calculos.total },
    empresa: config.empresa, cotizacionDolar: cotizacion,
    cotizaciones: cotizaciones.length > 0 ? cotizaciones : undefined,
    planes: config.planes.filter(p => p.activo)
  });

  const handleEnviarWhatsApp = async () => {
    if ((!planActual && cotizaciones.length === 0) || !config) return;
    const planNombre = planActual?.nombre || cotizaciones[0]?.plan?.nombre || 'Plan';
    const periodoLbl = PERIODOS.find(p => p.key === periodo)?.label || periodo;
    const totalARS = formatARS(calculos.total, cotizacion);
    const msg = `Hola ${clienteData.nombre}, te envío el presupuesto de *${planNombre}* (${periodoLbl}):\n\nTotal: *${totalARS}*\n\nSaludos, ${user?.nombre || 'Boxer Gestión'}`;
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
    const body = `Hola ${clienteData.nombre},\n\nTe envío el presupuesto de ${planNombre} (${periodoLbl}):\n\nTotal: ${totalARS}\n\nSaludos,\n${user?.nombre || 'Boxer Gestión'}`;
    await generarPDF(getPDFData());
    window.open(`mailto:${clienteData.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  if (!config) return null;
  const planesActivos = config.planes.filter(p => p.activo);
  const periodoLabel = PERIODOS.find(p => p.key === periodo)?.label || periodo;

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

        {/* ==================== STEP 0: MÓDULOS Y PAGOS (all plans side-by-side) ==================== */}
        {activeStep === 0 && (
          <Box>
            {/* Toolbar: Periodo selector + Guardar cotización */}
            <Paper sx={{ p: 1.5, mb: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {PERIODOS.map(p => (
                  <Chip key={p.key} label={isMobile ? p.short : p.label} size="small"
                    onClick={() => setPeriodo(p.key)}
                    sx={{ fontWeight: 600, cursor: 'pointer', height: 26,
                      bgcolor: periodo === p.key ? '#18181b' : '#f4f4f5',
                      color: periodo === p.key ? '#fff' : '#71717a',
                      '&:hover': { bgcolor: periodo === p.key ? '#27272a' : '#e4e4e5' } }} />
                ))}
              </Box>
              <Divider orientation="vertical" flexItem />
              <Typography variant="caption" sx={{ color: '#888' }}>Cotización: ${cotizacion}</Typography>
              <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={handleGuardarCotizacion}
                sx={{ ml: 'auto', fontSize: '0.75rem', textTransform: 'none', whiteSpace: 'nowrap', height: 28 }}>
                Guardar cotización
              </Button>
            </Paper>

            {/* All 3 plans side by side */}
            <Grid container spacing={1.5}>
              {planesActivos.map((plan) => {
                const isSelected = planSeleccionado === plan.id;
                const ps = planStates[plan.id];
                if (!ps) return null;
                const mods = getModulosForPlan(plan, ps.proveedorTierIdx);
                const subtotal = getSubtotalForPlan(plan, periodo);
                const allMethods = (config.metodosPago || []).filter(m => m.activo);
                const metDisponibles = allMethods.filter(m => m.periodos[periodo]?.disponible);

                return (
                  <Grid item xs={12} lg={4} key={plan.id}>
                    <Card
                      onClick={() => setPlanSeleccionado(plan.id)}
                      sx={{
                        border: isSelected ? `2px solid ${plan.color}` : '1px solid #e4e4e7',
                        boxShadow: isSelected ? `0 0 0 1px ${plan.color}` : '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                        cursor: 'pointer', transition: 'all 0.15s',
                        '&:hover': { boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)' }
                      }}>
                      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                        {/* Plan header */}
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: plan.color, fontSize: '0.95rem' }}>{plan.nombre}</Typography>
                          {isSelected && <CheckCircleIcon sx={{ color: plan.color, fontSize: 18 }} />}
                        </Box>

                        {/* Proveedor tier selector */}
                        {plan.proveedoresOpciones && plan.proveedoresOpciones.length > 1 && (
                          <Box sx={{ display: 'flex', gap: 0.3, alignItems: 'center', mb: 0.5 }}>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#555', fontSize: '0.65rem' }}>Listas:</Typography>
                            {plan.proveedoresOpciones.map((opt, idx) => (
                              <Chip key={idx} label={`${opt.listas}`} size="small"
                                onClick={(e) => { e.stopPropagation(); updatePlanState(plan.id, 'proveedorTierIdx', idx); }}
                                sx={{ fontWeight: 600, cursor: 'pointer', height: 20, minWidth: 28, fontSize: '0.65rem',
                                  bgcolor: ps.proveedorTierIdx === idx ? plan.color : '#f0f0f0',
                                  color: ps.proveedorTierIdx === idx ? '#fff' : '#666',
                                  '&:hover': { opacity: 0.85 } }} />
                            ))}
                          </Box>
                        )}

                        {/* Modules table */}
                        <TableContainer sx={{ mb: 0.5 }}>
                          <Table size="small" sx={{ '& td, & th': { py: 0.1, px: 0.4, fontSize: '0.68rem' } }}>
                            <TableHead>
                              <TableRow>
                                <TableCell padding="checkbox" sx={{ bgcolor: '#fafafa', width: 24, py: 0.1 }} />
                                <TableCell sx={{ fontWeight: 700, bgcolor: '#fafafa', fontSize: '0.66rem', py: 0.2 }}>Módulo</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, bgcolor: plan.color + '15', color: plan.color, fontSize: '0.66rem', py: 0.2 }}>
                                  {periodoLabel}
                                </TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {mods.map((mod, idx) => {
                                const isSel = !!ps.modulos[idx];
                                const isVenta = mod.habilitadoVenta;
                                return (
                                  <TableRow key={idx}
                                    sx={{ opacity: isVenta ? 1 : 0.35, bgcolor: isSel && isVenta ? plan.color + '06' : 'inherit', cursor: isVenta ? 'pointer' : 'default' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (!isVenta) return;
                                      const newMods = { ...ps.modulos };
                                      if (newMods[idx]) delete newMods[idx]; else newMods[idx] = true;
                                      updatePlanState(plan.id, 'modulos', newMods);
                                    }}>
                                    <TableCell padding="checkbox" sx={{ py: 0.05 }}>
                                      <Checkbox checked={isSel} disabled={!isVenta} size="small"
                                        sx={{ p: 0.1, '&.Mui-checked': { color: plan.color }, '& .MuiSvgIcon-root': { fontSize: 14 } }} />
                                    </TableCell>
                                    <TableCell sx={{ py: 0.05 }}>
                                      <Typography variant="body2" sx={{ fontWeight: isSel ? 600 : 400, fontSize: '0.68rem', lineHeight: 1.1,
                                        textDecoration: !isVenta ? 'line-through' : 'none' }}>{mod.nombre}</Typography>
                                    </TableCell>
                                    <TableCell align="right" sx={{
                                      fontSize: '0.68rem', fontWeight: isSel ? 700 : 400,
                                      color: isSel ? plan.color : '#999'
                                    }}>
                                      {(mod[periodo] || 0) > 0 ? formatARS(mod[periodo], cotizacion) : '—'}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                              {/* Subtotal row */}
                              <TableRow sx={{ bgcolor: '#f8f9fa' }}>
                                <TableCell colSpan={2} sx={{ fontWeight: 700, fontSize: '0.7rem', borderTop: '2px solid #ddd', py: 0.2 }}>Subtotal</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem', color: plan.color, borderTop: '2px solid #ddd', py: 0.2 }}>
                                  {formatARS(subtotal, cotizacion)}
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </TableContainer>

                        {/* Descuento */}
                        <FormControl size="small" fullWidth sx={{ mb: 0.5 }}>
                          <InputLabel sx={{ fontSize: '0.72rem' }}>Descuento</InputLabel>
                          <Select value={ps.descuentoId || ''} label="Descuento" sx={{ fontSize: '0.75rem', height: 32 }}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => { e.stopPropagation(); updatePlanState(plan.id, 'descuentoId', e.target.value || null); }}>
                            <MenuItem value="">Sin descuento</MenuItem>
                            {descuentosActivos.map(d => <MenuItem key={d.id} value={d.id}>{d.nombre} ({d.porcentaje}%)</MenuItem>)}
                          </Select>
                        </FormControl>

                        {/* Payment methods table with cuota amounts and percentages */}
                        <Paper variant="outlined" sx={{ overflow: 'hidden', mb: 0.5 }}>
                          <Box sx={{ px: 0.8, py: 0.4, bgcolor: '#f8f9fa', borderBottom: '1px solid #e0e0e0' }}>
                            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.66rem', textTransform: 'uppercase', color: '#555' }}>
                              Formas de Pago — {periodoLabel}
                            </Typography>
                          </Box>
                          <Table size="small" sx={{ '& td, & th': { px: 0.4, py: 0.2, fontSize: '0.65rem' } }}>
                            <TableHead>
                              <TableRow sx={{ bgcolor: '#fafafa' }}>
                                <TableCell sx={{ width: 24 }} />
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.62rem' }}>Método</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.62rem' }}>%</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.62rem' }}>Total</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.62rem' }}>Cuota</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {metDisponibles.map(mp => {
                                const pct = mp.periodos[periodo]?.porcentaje || 0;
                                const totalMP = calcTotalForPlanMethod(plan, mp, periodo);
                                const isStripe = mp.nombre.toLowerCase().includes('stripe');
                                const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
                                const numCuotas = cuotasMatch ? parseInt(cuotasMatch[1]) : 0;
                                const cuotaVal = numCuotas > 0 ? totalMP / numCuotas : 0;
                                const isSel = ps.metodosPagoIds.includes(mp.id);

                                return (
                                  <TableRow key={mp.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const newIds = isSel ? ps.metodosPagoIds.filter(id => id !== mp.id) : [...ps.metodosPagoIds, mp.id];
                                      updatePlanState(plan.id, 'metodosPagoIds', newIds);
                                    }}
                                    sx={{ cursor: 'pointer', bgcolor: isSel ? '#E3F2FD' : 'inherit', '&:hover': { bgcolor: '#f0f7ff' } }}>
                                    <TableCell sx={{ py: 0.1 }}>
                                      <Checkbox checked={isSel} size="small" sx={{ p: 0.1, '&.Mui-checked': { color: '#0066CC' }, '& .MuiSvgIcon-root': { fontSize: 14 } }} />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 600, fontSize: '0.64rem', whiteSpace: 'nowrap' }}>{mp.nombre}</TableCell>
                                    <TableCell align="right" sx={{ color: pct < 0 ? '#2E7D32' : pct > 0 ? '#E65100' : '#999', fontWeight: 600, fontSize: '0.64rem' }}>
                                      {pct !== 0 ? `${pct > 0 ? '+' : ''}${pct}%` : '—'}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.66rem', color: '#0066CC' }}>
                                      {isStripe ? fmtUSD(totalMP) : formatARS(totalMP, cotizacion)}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontSize: '0.64rem', color: '#555' }}>
                                      {numCuotas > 0 ? `${numCuotas}x ${isStripe ? fmtUSD(cuotaVal) : formatARS(cuotaVal, cotizacion)}` : '—'}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                              {metDisponibles.length === 0 && (
                                <TableRow><TableCell colSpan={5} sx={{ textAlign: 'center', color: '#999', py: 0.5 }}>Sin métodos para {periodoLabel}</TableCell></TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </Paper>
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>

            {/* Saved cotizaciones */}
            {cotizaciones.length > 0 && (
              <Paper sx={{ p: 1, mt: 1.5, bgcolor: '#fafafa' }}>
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
        )}

        {/* ==================== STEP 1: Cliente ==================== */}
        {activeStep === 1 && (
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

        {/* ==================== STEP 2: Resumen ==================== */}
        {activeStep === 2 && (planActual || cotizaciones.length > 0) && (
          <Grid container spacing={2}>
            <Grid item xs={12} md={8}>
              {cotizaciones.map((c, idx) => (
                <Paper key={c.id} sx={{ p: 2, mb: 1.5, borderLeft: `4px solid #0066CC` }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cotización {idx + 1}: {c.plan.nombre}</Typography>
                      <Chip label={c.periodoLabel} size="small" sx={{ mt: 0.3 }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(c.total, cotizacion)}</Typography>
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
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Paper>
              ))}
              {cotizaciones.length === 0 && planActual && (
                <Paper sx={{ p: 2, mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>{planActual.nombre}</Typography>
                      <Chip label={periodoLabel} size="small" sx={{ mt: 0.5 }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(calculos.total, cotizacion)}</Typography>
                    </Box>
                  </Box>
                  <Divider sx={{ my: 1 }} />
                  <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem' }}>Módulos incluidos</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, mb: 1 }}>
                    {getModulosDetalle().map((mod, idx) => (
                      <Chip key={idx} label={mod.nombre} size="small" variant="outlined" sx={{ fontSize: '0.72rem' }} />
                    ))}
                  </Box>
                  {getSelectedMetodosPago().length > 0 && (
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
                <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={handleGuardar}>Guardar y crear PDF</Button>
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
