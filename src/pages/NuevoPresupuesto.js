/**
 * Página para crear un nuevo presupuesto
 * Flujo: Plan y Período → Módulos y Pago → Cliente → Resumen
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
  { key: 'mensual', label: 'Mensual' },
  { key: 'trimestral', label: 'Trimestral' },
  { key: 'semestral', label: 'Semestral' },
  { key: 'anual', label: 'Anual' }
];

const steps = ['Plan y Período', 'Módulos y Pago', 'Cliente', 'Resumen'];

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

  // Módulos con Proveedores dinámico según tier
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
    if (activeStep === 0 && !periodo) { setError('Seleccioná un período'); return; }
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

  const handleDescargarPDF = async () => {
    if (!planActual || !config) return;
    await generarPDF(getPDFData());
  };

  const handleEnviarWhatsApp = async () => {
    if (!planActual || !config) return;
    const totalARS = formatARS(calculos.total, cotizacion);
    const msg = `Hola ${clienteData.nombre}, te envío el presupuesto de *${planActual?.nombre}* (${periodoLabel}):\n\nTotal: *${formatCurrency(calculos.total)}* (${totalARS})\n\nForma de pago: ${metodoPagoActual?.nombre || 'A definir'}\n\nSaludos, ${user?.nombre || 'Boxer Gestión'}`;

    // Intentar Web Share API nativa (permite adjuntar PDF en WhatsApp desktop/mobile)
    if (navigator.share && navigator.canShare) {
      try {
        const { blob, fileName } = await generarPDFBlob(getPDFData());
        const file = new File([blob], fileName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: `Presupuesto ${planActual?.nombre}`, text: msg, files: [file] });
          return;
        }
      } catch (e) { /* user cancelled or not supported, fall through */ }
    }
    // Fallback: abrir wa.me con texto
    const tel = (clienteData.telefono || '').replace(/\D/g, '');
    const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const handleEnviarEmail = async () => {
    if (!planActual || !config) return;
    const totalARS = formatARS(calculos.total, cotizacion);
    const subject = `Presupuesto ${planActual?.nombre} - Boxer Gestión`;
    const body = `Hola ${clienteData.nombre},\n\nTe envío el presupuesto de ${planActual?.nombre} (${periodoLabel}):\n\nTotal: ${formatCurrency(calculos.total)} (${totalARS})\nForma de pago: ${metodoPagoActual?.nombre || 'A definir'}\n\nSaludos,\n${user?.nombre || 'Boxer Gestión'}`;

    // Intentar Web Share API con PDF adjunto
    if (navigator.share && navigator.canShare) {
      try {
        const { blob, fileName } = await generarPDFBlob(getPDFData());
        const file = new File([blob], fileName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: subject, text: body, files: [file] });
          return;
        }
      } catch (e) { /* fall through */ }
    }
    // Fallback: mailto
    window.open(`mailto:${clienteData.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  if (!config) return null;
  const planesActivos = config.planes.filter(p => p.activo);
  const periodoLabel = PERIODOS.find(p => p.key === periodo)?.label || periodo;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}><MenuIcon /></IconButton>}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem', fontWeight: 500 }}>PRESUPUESTOS</Typography>
            <Typography variant="h4" component="h1" sx={{ color: '#212121', fontWeight: 700, mt: 0.5, fontSize: { xs: '1.5rem', md: '1.875rem' } }}>Nuevo Presupuesto</Typography>
          </Box>
        </Box>

        {guardado && <Alert severity="success" sx={{ mb: 3 }} icon={<CheckCircleIcon />}>Presupuesto guardado exitosamente. Redirigiendo...</Alert>}
        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        <Paper sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
          <Stepper activeStep={activeStep} alternativeLabel={isMobile} nonLinear>
            {steps.map((label, index) => (
              <Step key={label} completed={!!completedSteps[index]}>
                <StepButton onClick={() => handleStepClick(index)} sx={{ cursor: canGoToStep(index) ? 'pointer' : 'default' }}>{label}</StepButton>
              </Step>
            ))}
          </Stepper>
        </Paper>

        {/* STEP 0: Plan y Período */}
        {activeStep === 0 && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
              <Paper sx={{ display: 'inline-flex', p: 0.5, bgcolor: '#f4f4f5' }}>
                {PERIODOS.map(p => (
                  <Button key={p.key} variant={periodo === p.key ? 'contained' : 'text'}
                    onClick={() => { setPeriodo(p.key); setMetodoPagoId(null); }}
                    sx={{ borderRadius: 1, px: { xs: 1.5, sm: 3 }, fontSize: { xs: '0.75rem', sm: '0.875rem' },
                      ...(periodo === p.key ? { bgcolor: '#18181b', color: 'white', '&:hover': { bgcolor: '#27272a' } } : { color: '#71717a' }) }}>
                    {p.label}
                  </Button>
                ))}
              </Paper>
            </Box>
            <Grid container spacing={3}>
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
                        transition: 'all 0.2s', '&:hover': { boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)', transform: 'translateY(-2px)' } }}>
                      <CardContent sx={{ flexGrow: 1, p: 3 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                          <Typography variant="h6" sx={{ fontWeight: 700, color: plan.color }}>{plan.nombre}</Typography>
                          {isSelected && <CheckCircleIcon sx={{ color: plan.color }} />}
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{plan.descripcion}</Typography>
                        <Typography variant="caption" color="text.secondary">Precio de lista:</Typography>
                        <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
                          {formatCurrency(plan.precioLista)}
                          <Typography component="span" variant="caption" color="text.secondary"> /mes</Typography>
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatARS(plan.precioLista, cotizacion)} /mes</Typography>
                        <Chip label={`${periodoLabel}: ${formatCurrency(precioTotal)}`} size="small"
                          sx={{ bgcolor: plan.color + '15', color: plan.color, fontWeight: 600, mt: 1, mb: 1, display: 'flex', width: 'fit-content' }} />
                        {plan.proveedoresOpciones && (
                          <Chip label={`Listas: ${plan.proveedoresOpciones.map(o => o.listas).join(', ')}`} size="small" variant="outlined"
                            sx={{ mb: 2, display: 'flex', width: 'fit-content', fontSize: '0.7rem' }} />
                        )}
                        <Divider sx={{ my: 1.5 }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Módulos incluidos ({modulosVenta.length})
                        </Typography>
                        <Box sx={{ mt: 1 }}>
                          {plan.modulos.map((mod, idx) => (
                            <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.3 }}>
                              <CheckCircleIcon sx={{ fontSize: 14, color: mod.habilitadoVenta ? plan.color : '#e0e0e0' }} />
                              <Typography variant="body2" sx={{ fontSize: '0.8rem', color: mod.habilitadoVenta ? 'text.primary' : '#bdbdbd', textDecoration: mod.habilitadoVenta ? 'none' : 'line-through' }}>
                                {mod.nombre}
                                {mod.habilitadoVenta && <span style={{ color: '#757575' }}> — {formatCurrency(mod[periodo])}</span>}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                      </CardContent>
                      <CardActions sx={{ p: 3, pt: 0 }}>
                        <Button fullWidth variant={isSelected ? 'contained' : 'outlined'}
                          sx={isSelected ? { bgcolor: plan.color, '&:hover': { bgcolor: plan.color, filter: 'brightness(0.9)' } }
                            : { borderColor: plan.color, color: plan.color, '&:hover': { borderColor: plan.color, bgcolor: plan.color + '10' } }}>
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

        {/* STEP 1: Módulos y Forma de Pago (combinado) */}
        {activeStep === 1 && planActual && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={8}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Módulos del {planActual.nombre}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Activá o desactivá módulos y elegí la cantidad de listas de proveedores. El precio se actualiza en tiempo real.
              </Typography>

              {planActual.proveedoresOpciones && planActual.proveedoresOpciones.length > 1 && (
                <Paper sx={{ p: 2, mb: 2, bgcolor: '#E3F2FD', border: '1px solid #BBDEFB' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Listas de Proveedores</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {planActual.proveedoresOpciones.map((opt, idx) => (
                      <Chip key={idx} label={`${opt.listas} listas — ${formatCurrency(opt[periodo])}`}
                        onClick={() => setProveedorTierIdx(idx)}
                        sx={{ fontWeight: 600, cursor: 'pointer',
                          bgcolor: proveedorTierIdx === idx ? '#0066CC' : '#fff',
                          color: proveedorTierIdx === idx ? '#fff' : '#0066CC',
                          border: '1px solid #0066CC',
                          '&:hover': { bgcolor: proveedorTierIdx === idx ? '#004C99' : '#E3F2FD' } }} />
                    ))}
                  </Box>
                </Paper>
              )}

              <TableContainer component={Paper}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell padding="checkbox" />
                      <TableCell sx={{ fontWeight: 600 }}>Módulo</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">{periodoLabel}</TableCell>
                      {!isMobile && <TableCell sx={{ fontWeight: 600 }} align="right">ARS</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {modulosConProveedor.map((mod, idx) => {
                      const isSelected = !!modulosSeleccionados[idx];
                      const isVenta = mod.habilitadoVenta;
                      return (
                        <TableRow key={idx} hover sx={{ opacity: isVenta ? 1 : 0.5, bgcolor: isSelected && isVenta ? planActual.color + '08' : 'inherit' }}>
                          <TableCell padding="checkbox">
                            <Checkbox checked={isSelected} disabled={!isVenta}
                              onChange={() => { setModulosSeleccionados(prev => { const n = { ...prev }; if (n[idx]) delete n[idx]; else n[idx] = true; return n; }); }}
                              sx={{ '&.Mui-checked': { color: planActual.color } }} />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: isSelected ? 600 : 400 }}>{mod.nombre}</Typography>
                            {!isVenta && <Chip label="No disponible" size="small" sx={{ ml: 1, fontSize: '0.65rem', height: 18 }} />}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: isSelected ? 700 : 400, color: isSelected ? planActual.color : 'inherit' }}>
                            {mod[periodo] > 0 ? formatCurrency(mod[periodo]) : '—'}
                          </TableCell>
                          {!isMobile && <TableCell align="right" sx={{ color: '#9e9e9e', fontSize: '0.8rem' }}>
                            {mod[periodo] > 0 ? formatARS(mod[periodo], cotizacion) : '—'}
                          </TableCell>}
                        </TableRow>
                      );
                    })}
                    <TableRow>
                      <TableCell colSpan={2} sx={{ fontWeight: 700 }}>Subtotal módulos</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, fontSize: '1rem', color: planActual.color }}>
                        {formatCurrency(subtotalModulos)}
                      </TableCell>
                      {!isMobile && <TableCell align="right" sx={{ color: '#9e9e9e', fontWeight: 600 }}>{formatARS(subtotalModulos, cotizacion)}</TableCell>}
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Forma de Pago</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 3 }}>
                {metodosPagoDisponibles.map(mp => {
                  const pct = mp.periodos[periodo]?.porcentaje || 0;
                  const isSelected = metodoPagoId === mp.id;
                  const ajuste = subtotalModulos * (pct / 100);
                  const totalConPago = subtotalModulos + ajuste;
                  return (
                    <Paper key={mp.id} onClick={() => setMetodoPagoId(mp.id)}
                      sx={{ p: 2, cursor: 'pointer', border: isSelected ? '2px solid #0066CC' : '1px solid #e4e4e7', transition: 'all 0.2s', '&:hover': { boxShadow: 2 } }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{mp.nombre}</Typography>
                          {pct !== 0 && <Chip label={`${pct > 0 ? '+' : ''}${pct}%`} size="small"
                            sx={{ bgcolor: pct < 0 ? '#E8F5E9' : '#FFF3E0', color: pct < 0 ? '#2E7D32' : '#E65100', fontWeight: 600, mt: 0.5, height: 20 }} />}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="body1" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatCurrency(totalConPago)}</Typography>
                            <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatARS(totalConPago, cotizacion)}</Typography>
                          </Box>
                          <Radio checked={isSelected} sx={{ '&.Mui-checked': { color: '#0066CC' } }} />
                        </Box>
                      </Box>
                    </Paper>
                  );
                })}
                {metodosPagoDisponibles.length === 0 && (
                  <Paper sx={{ p: 3, textAlign: 'center' }}><Typography color="text.secondary">No hay métodos de pago para {periodoLabel}</Typography></Paper>
                )}
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Descuento (opcional)</Typography>
              <FormControl fullWidth size="small">
                <InputLabel>Descuento</InputLabel>
                <Select value={descuentoSeleccionado || ''} onChange={(e) => setDescuentoSeleccionado(e.target.value || null)} label="Descuento">
                  <MenuItem value="">Sin descuento</MenuItem>
                  {descuentosActivos.map(d => <MenuItem key={d.id} value={d.id}>{d.nombre} ({d.porcentaje}%)</MenuItem>)}
                </Select>
              </FormControl>

              {/* Total en vivo */}
              <Paper sx={{ p: 2, mt: 3, bgcolor: '#f8f9fa', border: '2px solid #0066CC' }}>
                <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', fontSize: '0.7rem', mb: 1 }}>Total estimado</Typography>
                {metodoPagoActual && calculos.porcentajePago !== 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" sx={{ color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100' }}>
                      {metodoPagoActual.nombre} ({calculos.porcentajePago > 0 ? '+' : ''}{calculos.porcentajePago}%)
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100' }}>
                      {formatCurrency(calculos.ajustePago)}
                    </Typography>
                  </Box>
                )}
                {descuentoSeleccionado && (() => {
                  const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                  return desc ? (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" color="error">{desc.nombre} (-{desc.porcentaje}%)</Typography>
                      <Typography variant="caption" color="error" sx={{ fontWeight: 600 }}>-{formatCurrency(calculos.descuentoMonto)}</Typography>
                    </Box>
                  ) : null;
                })()}
                <Divider sx={{ my: 1 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatCurrency(calculos.total)}</Typography>
                    <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatARS(calculos.total, cotizacion)}</Typography>
                  </Box>
                </Box>
              </Paper>
            </Grid>
          </Grid>
        )}

        {/* STEP 2: Cliente */}
        {activeStep === 2 && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Datos del Cliente</Typography>
            <Paper sx={{ p: 3 }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Nombre del cliente *" value={clienteData.nombre} required
                    error={!clienteData.nombre.trim() && !!error}
                    onChange={(e) => setClienteData({ ...clienteData, nombre: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Empresa *" value={clienteData.empresa} required
                    error={!clienteData.empresa.trim() && !!error}
                    onChange={(e) => setClienteData({ ...clienteData, empresa: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Email (opcional)" type="email" value={clienteData.email}
                    onChange={(e) => setClienteData({ ...clienteData, email: e.target.value })} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Teléfono (opcional)" value={clienteData.telefono}
                    helperText="Con código de país para WhatsApp, ej: 5491155551234"
                    onChange={(e) => setClienteData({ ...clienteData, telefono: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth label="Notas adicionales" multiline rows={3} value={clienteData.notas}
                    onChange={(e) => setClienteData({ ...clienteData, notas: e.target.value })} />
                </Grid>
              </Grid>
            </Paper>
          </Box>
        )}

        {/* STEP 3: Resumen */}
        {activeStep === 3 && planActual && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Resumen del Presupuesto</Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Paper sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>{planActual.nombre}</Typography>
                      <Chip label={periodoLabel} size="small" sx={{ mt: 0.5 }} />
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="caption" color="text.secondary">Precio lista: {formatCurrency(planActual.precioLista)}/mes</Typography>
                      <Typography variant="caption" sx={{ display: 'block', color: '#9e9e9e', fontSize: '0.65rem' }}>{formatARS(planActual.precioLista, cotizacion)}/mes</Typography>
                    </Box>
                  </Box>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Módulos seleccionados</Typography>
                  {Object.keys(modulosSeleccionados).map(idx => {
                    const mod = modulosConProveedor[parseInt(idx)];
                    if (!mod) return null;
                    return (
                      <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2">{mod.nombre}</Typography>
                        <PrecioConARS usd={mod[periodo]} cotizacion={cotizacion} />
                      </Box>
                    );
                  })}
                  <Divider sx={{ my: 2 }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>Subtotal</Typography>
                    <PrecioConARS usd={calculos.subtotal} cotizacion={cotizacion} fontWeight={600} />
                  </Box>
                  {metodoPagoActual && calculos.porcentajePago !== 0 && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2" sx={{ color: calculos.ajustePago < 0 ? '#2E7D32' : '#E65100' }}>
                        {metodoPagoActual.nombre} ({calculos.porcentajePago > 0 ? '+' : ''}{calculos.porcentajePago}%)
                      </Typography>
                      <PrecioConARS usd={calculos.ajustePago} cotizacion={cotizacion} color={calculos.ajustePago < 0 ? '#2E7D32' : '#E65100'} />
                    </Box>
                  )}
                  {descuentoSeleccionado && (() => {
                    const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                    return desc ? (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" color="error">Descuento: {desc.nombre} ({desc.porcentaje}%)</Typography>
                        <PrecioConARS usd={-calculos.descuentoMonto} cotizacion={cotizacion} color="#d32f2f" />
                      </Box>
                    ) : null;
                  })()}
                  <Divider sx={{ my: 2 }} />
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
                <Paper sx={{ p: 2, mb: 2, bgcolor: '#FFF8E1', border: '1px solid #FFE082' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Cotización Dólar</Typography>
                  <TextField fullWidth size="small" type="number" value={cotizacion}
                    onChange={(e) => setCotizacion(parseFloat(e.target.value) || 0)}
                    InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment>, endAdornment: <InputAdornment position="end">ARS/USD</InputAdornment> }} />
                </Paper>
                <Paper sx={{ p: 3, mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1.5 }}>Datos del Cliente</Typography>
                  {clienteData.nombre && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Nombre:</strong> {clienteData.nombre}</Typography>}
                  {clienteData.empresa && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Empresa:</strong> {clienteData.empresa}</Typography>}
                  {clienteData.email && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Email:</strong> {clienteData.email}</Typography>}
                  {clienteData.telefono && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Teléfono:</strong> {clienteData.telefono}</Typography>}
                  {clienteData.notas && <Typography variant="body2" sx={{ mb: 0.5, mt: 1 }}><strong>Notas:</strong> {clienteData.notas}</Typography>}
                </Paper>
                {metodoPagoActual && (
                  <Paper sx={{ p: 3, mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Forma de Pago</Typography>
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>{metodoPagoActual.nombre}</Typography>
                  </Paper>
                )}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Button fullWidth variant="contained" size="large" startIcon={<SaveIcon />} onClick={handleGuardar} sx={{ py: 1.5 }}>Guardar Presupuesto</Button>
                  <Button fullWidth variant="outlined" size="large" startIcon={<PictureAsPdfIcon />} onClick={handleDescargarPDF}>Descargar PDF</Button>
                  <Button fullWidth variant="outlined" size="large" startIcon={<WhatsAppIcon />} onClick={handleEnviarWhatsApp}
                    sx={{ borderColor: '#25D366', color: '#25D366', '&:hover': { borderColor: '#128C7E', bgcolor: '#25D36610' } }}>Enviar por WhatsApp</Button>
                  <Button fullWidth variant="outlined" size="large" startIcon={<EmailIcon />} onClick={handleEnviarEmail}
                    sx={{ borderColor: '#1976d2', color: '#1976d2' }}>Enviar por Email</Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* Navegación */}
        <Paper sx={{ p: 2, mt: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button onClick={handleBack} disabled={activeStep === 0} startIcon={<ArrowBackIcon />}>Anterior</Button>
          {planSeleccionado && (
            <Box sx={{ textAlign: 'center', display: { xs: 'none', sm: 'block' } }}>
              <Typography variant="body2" color="text.secondary">Total estimado</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatCurrency(calculos.total)}</Typography>
              <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatARS(calculos.total, cotizacion)}</Typography>
            </Box>
          )}
          {activeStep < steps.length - 1 ? (
            <Button variant="contained" onClick={handleNext} endIcon={<ArrowForwardIcon />}>Siguiente</Button>
          ) : (
            <Button variant="contained" onClick={handleGuardar} startIcon={<SaveIcon />}
              color="success" sx={{ bgcolor: '#00C853', '&:hover': { bgcolor: '#00A844' } }}>Guardar</Button>
          )}
        </Paper>
      </Container>
    </Box>
  );
};

export default NuevoPresupuesto;
