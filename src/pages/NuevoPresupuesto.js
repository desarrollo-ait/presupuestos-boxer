/**
 * Página para crear un nuevo presupuesto
 * Flujo: Módulos y Pago (all plans stacked) → Cliente → Resumen
 * Each plan shown as independent cockpit with its own state
 */

import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, TextField, Grid,
  Chip, Checkbox,
  Divider, Alert, IconButton, MenuItem, Select, FormControl,
  InputLabel, Stepper, Step, StepButton, useMediaQuery, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  InputAdornment,
  Badge,
  Slider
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
import LinkIcon from '@mui/icons-material/Link';
import { useAuth } from '../contexts/AuthContext';
import { getConfig, savePresupuesto, formatARS, formatUSD, saveCotizacion, esMetodoUSD, metodoTieneIva } from '../services/storage';
import { generarPDF, compartirPDFs } from '../services/pdfGenerator';
import LinkPDFDialog from '../components/LinkPDFDialog';

const PERIODOS = [
  { key: 'mensual', label: 'Mensual', short: 'Mens.' },
  { key: 'trimestral', label: 'Trimestral', short: 'Trim.' },
  { key: 'semestral', label: 'Semestral', short: 'Sem.' },
  { key: 'anual', label: 'Anual', short: 'Anual' }
];

const steps = ['Módulos y Pago', 'Cliente', 'Resumen'];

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
  const [linkOpen, setLinkOpen] = useState(false);
  const [cotizacion, setCotizacion] = useState(user?.cotizacionDolar || 1200);

  const [periodo, setPeriodo] = useState('mensual');
  const [clienteData, setClienteData] = useState({ nombre: '', empresa: '', email: '', telefono: '', notas: '' });

  // Per-plan state: { [planId]: { modulos: {idx:true}, proveedorTierIdx, metodosPagoIds: [], descuentoId } }
  const [planStates, setPlanStates] = useState({});

  // Multi-cotización: array de variantes guardadas (each has plan info)
  const [cotizaciones, setCotizaciones] = useState([]);

  useEffect(() => {
    const loadConfig = async () => {
      const cfg = await getConfig();
      setConfig(cfg);
      const userCot = user?.cotizacionDolar;
      const globalCot = cfg.cotizacionDolar || 1200;
      const finalCot = userCot || globalCot;
      setCotizacion(finalCot);
      // Si el usuario no tiene cotización asignada, asignarle la global
      if (!userCot && user?.id != null) {
        saveCotizacion(finalCot, user.id, user.username);
      }
    };
    loadConfig();
  }, []);

  // Refs to always have latest cotizacion/user available in cleanup
  const cotizacionRef = useRef(cotizacion);
  const userRef = useRef(user);
  useEffect(() => { cotizacionRef.current = cotizacion; }, [cotizacion]);
  useEffect(() => { userRef.current = user; }, [user]);

  // Save on unmount - ensures navigation doesn't lose the last change
  useEffect(() => {
    return () => {
      const u = userRef.current;
      const cot = cotizacionRef.current;
      if (u?.id != null) {
        saveCotizacion(cot, u.id, u.username);
        try {
          const stored = JSON.parse(localStorage.getItem('boxer_presupuestos_auth') || '{}');
          if (stored.user) { stored.user.cotizacionDolar = cot; localStorage.setItem('boxer_presupuestos_auth', JSON.stringify(stored)); }
        } catch (e) { /* ignore */ }
      }
    };
  }, []);

  // Auto-save cotizacion per user when it changes (debounced)
  useEffect(() => {
    if (user?.id == null) return;
    const timer = setTimeout(() => {
      saveCotizacion(cotizacion, user.id, user.username);
      try {
        const stored = JSON.parse(localStorage.getItem('boxer_presupuestos_auth') || '{}');
        if (stored.user) {
          stored.user.cotizacionDolar = cotizacion;
          localStorage.setItem('boxer_presupuestos_auth', JSON.stringify(stored));
        }
      } catch (e) { /* ignore */ }
    }, 800);
    return () => clearTimeout(timer);
  }, [cotizacion, user?.id]);

  // Initialize per-plan states when config loads
  useEffect(() => {
    if (!config) return;
    const states = {};
    config.planes.filter(p => p.activo).forEach(plan => {
      const selected = {};
      plan.modulos.forEach((m, i) => { if (m.habilitadoVenta && m.tildadoInicial !== false) selected[i] = true; });
      states[plan.id] = { modulos: selected, proveedorTierIdx: 0, metodosPagoIds: [], descuentoId: null, metodosPagoOverrides: {} };
    });
    setPlanStates(states);
  }, [config]);

  // Al cambiar de período la altura de los planes cambia (formas de pago distintas) y la
  // pantalla saltaba a otro plan. Se guarda la posición del elemento tocado y se restaura.
  const anclaPeriodo = useRef(null);
  const cambiarPeriodo = (e, key) => {
    const el = e.currentTarget;
    anclaPeriodo.current = { el, top: el.getBoundingClientRect().top };
    setPeriodo(key);
  };
  useLayoutEffect(() => {
    const a = anclaPeriodo.current;
    anclaPeriodo.current = null;
    if (!a || !a.el.isConnected) return;
    const delta = a.el.getBoundingClientRect().top - a.top;
    if (!delta) return;
    let p = a.el.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight && /(auto|scroll)/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (p) p.scrollTop += delta; else window.scrollBy(0, delta);
  }, [periodo]);

  // Helper: update a single field in a plan's state
  const updatePlanState = (planId, field, value) => {
    setPlanStates(prev => ({ ...prev, [planId]: { ...prev[planId], [field]: value } }));
  };

  // Helper: get modules with proveedor tier applied for a given plan
  const getModulosForPlan = (plan, tierIdx) => {
    const opts = plan.proveedoresOpciones || [];
    const tier = opts[tierIdx] || opts[0];
    return plan.modulos.map(mod => {
      if (mod.esProveedor && tier) {
        return { ...mod, nombre: tier.nombre, mensual: tier.mensual, trimestral: tier.trimestral, semestral: tier.semestral, anual: tier.anual, ponderacionSimulada: tier.ponderacionSimulada || mod.ponderacionSimulada || 0 };
      }
      return mod;
    });
  };

  // Helper: subtotal for a plan in a given period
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

  // Helper: get plazo discount % for current period
  const getDescuentoPlazoPct = () => {
    if (!config || !config.descuentosPlazo) return 0;
    return config.descuentosPlazo[periodo] || 0;
  };

  // Helper: calculos for a plan (subtotal → plazo discount → commercial discount → total)
  const getCalculosForPlan = (plan) => {
    const ps = planStates[plan.id];
    if (!ps) return { subtotal: 0, total: 0, descuentoMonto: 0, descuentoPlazoPct: 0, descuentoPlazoMonto: 0 };
    const subtotal = getSubtotalForPlan(plan, periodo);
    // 1. Plazo discount
    const plazoPct = getDescuentoPlazoPct();
    const descuentoPlazoMonto = subtotal * (plazoPct / 100);
    const totalTrasPlazo = subtotal - descuentoPlazoMonto;
    // 2. Commercial discount (Referido, etc.)
    let descuentoMonto = 0;
    if (ps.descuentoId && config) {
      const desc = config.descuentos.find(d => d.id === ps.descuentoId);
      if (desc) descuentoMonto = totalTrasPlazo * (desc.porcentaje / 100);
    }
    const total = totalTrasPlazo - descuentoMonto;
    return { subtotal, total, descuentoMonto, descuentoPlazoPct: plazoPct, descuentoPlazoMonto };
  };

  // Helper: obtiene el porcentaje efectivo de un método de pago para un plan,
  // considerando el override del usuario (slider). Si no hay override, usa el valor configurado.
  const getOverriddenPct = (planId, mpId, configuredPct) => {
    const ps = planStates[planId];
    if (!ps || !ps.metodosPagoOverrides || ps.metodosPagoOverrides[mpId] == null) return 0;
    return ps.metodosPagoOverrides[mpId];
  };

  // Helper: total for a specific payment method on a plan (uses already-discounted total)
  const calcularTotalParaMetodoPlan = (plan, mp) => {
    const calc = getCalculosForPlan(plan);
    const base = esMetodoUSD(mp) ? calc.subtotal : calc.total;
    const configuredPct = mp.periodos[periodo]?.porcentaje || 0;
    const pct = getOverriddenPct(plan.id, mp.id, configuredPct);
    return base + base * (pct / 100);
  };

  // Helper: obtiene la cantidad de cuotas de un método de pago.
  // Prioriza el campo configurable `cuotas`, con fallback a parsear el nombre (ej. "3 cuotas tarjeta" => 3)
  // para métodos guardados antes de que existiera el campo explícito.
  const getCuotas = (mpOrNombre) => {
    if (mpOrNombre && typeof mpOrNombre === 'object') {
      if (mpOrNombre.cuotas != null && mpOrNombre.cuotas > 0) return mpOrNombre.cuotas;
      const configuredMp = (config?.metodosPago || []).find(m => m.nombre === mpOrNombre.nombre);
      if (configuredMp?.cuotas > 0) return configuredMp.cuotas;
      const match = (mpOrNombre.nombre || '').match(/(\d+)\s*cuota/i);
      return match ? parseInt(match[1]) : 0;
    }
    const nombre = mpOrNombre || '';
    const configuredMp = (config?.metodosPago || []).find(m => m.nombre === nombre);
    if (configuredMp?.cuotas > 0) return configuredMp.cuotas;
    const match = nombre.match(/(\d+)\s*cuota/i);
    return match ? parseInt(match[1]) : 0;
  };

  // Helper: get months divisor for contado-type periods
  const getMesesPeriodo = (per) => {
    const map = { trimestral: 3, semestral: 6, anual: 12 };
    return map[per] || 0;
  };

  // Helper: check if method is "contado" type (not cuotas, not stripe)
  const isContado = (nombre) => {
    return /contado/i.test(nombre);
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
    if (activeStep === 1 && !clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (activeStep === 1 && !clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }
    setError(null);
    setCompletedSteps(prev => ({ ...prev, [activeStep]: true }));
    setActiveStep(prev => Math.min(prev + 1, steps.length - 1));
  };
  const handleBack = () => { setError(null); setActiveStep(prev => Math.max(prev - 1, 0)); };

  // Get modules detail for a specific plan
  const getModulosDetallePlan = (plan) => {
    const ps = planStates[plan.id];
    if (!ps) return [];
    const mods = getModulosForPlan(plan, ps.proveedorTierIdx);
    const det = [];
    Object.keys(ps.modulos).forEach(idx => {
      const mod = mods[parseInt(idx)];
      if (mod) det.push({ nombre: mod.nombre, precio: mod[periodo] || 0, ponderacionSimulada: mod.ponderacionSimulada || 0 });
    });
    return det;
  };

  // Get selected payment methods for a specific plan
  const getSelectedMetodosPagoPlan = (plan) => {
    if (!config) return [];
    const ps = planStates[plan.id];
    if (!ps) return [];
    return ps.metodosPagoIds.map(id => {
      const mp = (config.metodosPago || []).find(m => m.id === id);
      if (!mp) return null;
      const configuredPct = mp.periodos[periodo]?.porcentaje || 0;
      const pct = getOverriddenPct(plan.id, mp.id, configuredPct);
      const total = calcularTotalParaMetodoPlan(plan, mp);
      return { id: mp.id, nombre: mp.nombre, porcentaje: pct, total, cuotas: mp.cuotas || 0, moneda: mp.moneda || 'ARS', conIva: mp.conIva !== false };
    }).filter(Boolean);
  };

  // Save current selections as a cotización variant for a specific plan
  const handleGuardarCotizacion = (plan) => {
    const ps = planStates[plan.id];
    if (!ps) return;
    const calc = getCalculosForPlan(plan);
    const mods = getModulosForPlan(plan, ps.proveedorTierIdx);
    const allModulos = mods.filter(m => m.habilitadoVenta).map(m => ({
      nombre: m.nombre, precio: m[periodo] || 0, ponderacionSimulada: m.ponderacionSimulada || 0,
      incluido: !!ps.modulos[mods.indexOf(m)]
    }));
    const variante = {
      id: Date.now(),
      plan: { id: plan.id, nombre: plan.nombre, precioLista: plan.precioLista },
      periodo,
      periodoLabel: PERIODOS.find(p => p.key === periodo)?.label || periodo,
      modulos: getModulosDetallePlan(plan),
      allModulos,
      metodosPago: getSelectedMetodosPagoPlan(plan),
      descuento: ps.descuentoId ? config.descuentos.find(d => d.id === ps.descuentoId) : null,
      descuentoPlazoPct: calc.descuentoPlazoPct || 0,
      subtotal: calc.subtotal,
      total: calc.total
    };
    setCotizaciones(prev => [...prev, variante]);
  };

  const handleEliminarCotizacion = (id) => {
    setCotizaciones(prev => prev.filter(c => c.id !== id));
  };

  const handleGuardar = async () => {
    if (cotizaciones.length === 0) { setError('Guardá al menos una cotización antes de continuar'); return; }
    if (!clienteData.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return; }
    if (!clienteData.empresa.trim()) { setError('La empresa es obligatoria'); return; }

    const firstCot = cotizaciones[0];
    const presupuesto = {
      plan: firstCot.plan,
      modulos: firstCot.modulos, adicionales: firstCot.modulos,
      metodosPago: firstCot.metodosPago,
      metodoPago: firstCot.metodosPago[0] || null,
      descuento: firstCot.descuento ? { id: firstCot.descuento.id, nombre: firstCot.descuento.nombre, porcentaje: firstCot.descuento.porcentaje, monto: 0 } : null,
      cliente: clienteData, subtotal: firstCot.subtotal, descuentoMonto: 0, total: firstCot.total,
      cotizacionDolar: cotizacion, totalARS: firstCot.total * cotizacion,
      cotizaciones: cotizaciones,
      creadoPor: user?.nombre || 'Sistema', creadoPorId: user?.id || null, estado: 'borrador'
    };
    const result = await savePresupuesto(presupuesto);
    if (result.success) {
      await saveCotizacion(cotizacion, user?.id, user?.username);
      const savedNumero = result.presupuesto?.numero || presupuesto.numero;
      await generarPDF(getPDFData(savedNumero));
      setGuardado(true);
      setTimeout(() => navigate('/guardados'), 2500);
    } else { setError('Error al guardar: ' + result.error); }
  };

  const getPDFData = (numero) => ({
    plan: cotizaciones[0]?.plan,
    periodo,
    adicionales: cotizaciones[0]?.modulos || [],
    descuento: cotizaciones[0]?.descuento || null,
    metodosPago: cotizaciones[0]?.metodosPago || [],
    metodoPago: cotizaciones[0]?.metodosPago?.[0] || null,
    cliente: clienteData,
    calculos: { precioPlan: cotizaciones[0]?.subtotal || 0, subtotal: cotizaciones[0]?.subtotal || 0, descuento: 0, total: cotizaciones[0]?.total || 0 },
    empresa: config.empresa, cotizacionDolar: cotizacion,
    numero: numero || null,
    cotizaciones: cotizaciones,
    garantia: config.garantia, validezDias: config.validezDias, planesConfig: config.planes
  });

  const handleEnviarWhatsApp = async () => {
    if (cotizaciones.length === 0 || !config) return;
    const planNombre = cotizaciones[0]?.plan?.nombre || 'Plan';
    const periodoLbl = PERIODOS.find(p => p.key === periodo)?.label || periodo;
    const totalARS = formatARS(cotizaciones[0]?.total || 0, cotizacion);
    const msg = `Hola ${clienteData.nombre}, te envío el presupuesto de *${planNombre}* (${periodoLbl}):\n\nTotal: *${totalARS}*\n\nSaludos, ${user?.nombre || 'Boxer Gestión'}`;
    const { shared } = await compartirPDFs(getPDFData(), { mensajeTexto: msg, tituloShare: `Presupuesto ${planNombre}` });
    if (!shared) {
      let tel = (clienteData.telefono || '').replace(/\D/g, '');
      if (tel && !tel.startsWith('549')) tel = '549' + tel;
      window.open(tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const handleEnviarEmail = async () => {
    if (cotizaciones.length === 0 || !config) return;
    const planNombre = cotizaciones[0]?.plan?.nombre || 'Plan';
    const periodoLbl = PERIODOS.find(p => p.key === periodo)?.label || periodo;
    const totalARS = formatARS(cotizaciones[0]?.total || 0, cotizacion);
    const subject = `Presupuesto ${planNombre} - Boxer Gestión`;
    const body = `Hola ${clienteData.nombre},\n\nTe envío el presupuesto de ${planNombre} (${periodoLbl}):\n\nTotal: ${totalARS}\n\nSaludos,\n${user?.nombre || 'Boxer Gestión'}`;
    const { shared } = await compartirPDFs(getPDFData(), { mensajeTexto: body, tituloShare: subject });
    if (!shared) {
      window.open(`mailto:${clienteData.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    }
  };

  if (!config) return null;
  const planesActivos = config.planes.filter(p => p.activo);
  const periodoLabel = PERIODOS.find(p => p.key === periodo)?.label || periodo;

  // ===== Payment Matrix (inline) for a specific plan =====
  const PaymentMatrixInline = ({ plan }) => {
    if (!plan || !config) return null;
    const ps = planStates[plan.id];
    if (!ps) return null;
    const allMethods = (config.metodosPago || []).filter(m => m.activo);
    return (
      <Paper sx={{ mb: 1.5, overflow: 'hidden' }} elevation={0} variant="outlined">
        <Box sx={{ px: 1.2, py: 0.8, bgcolor: '#f8f9fa', borderBottom: '1px solid #e0e0e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase', color: '#555' }}>
            Tabla de Pagos
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
            Cotización ${cotizacion}
          </Typography>
        </Box>
        <Table size="small" sx={{ '& td, & th': { px: 0.6, py: 0.35, fontSize: '0.7rem' } }}>
          <TableHead>
            <TableRow sx={{ bgcolor: '#fafafa' }}>
              <TableCell sx={{ fontWeight: 700, fontSize: '0.68rem' }}>Forma de Pago</TableCell>
              {PERIODOS.map(p => (
                <TableCell key={p.key} align="center" sx={{ fontWeight: 700, fontSize: '0.68rem', color: periodo === p.key ? '#0066CC' : '#888', borderBottom: periodo === p.key ? '2px solid #0066CC' : undefined }}>
                  {p.short || p.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {allMethods.map(mp => (
              <TableRow key={mp.id} sx={{ '&:nth-of-type(even)': { bgcolor: '#fafafa' } }}>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.68rem', whiteSpace: 'nowrap' }}>{mp.nombre}</TableCell>
                {PERIODOS.map(p => {
                  const info = mp.periodos[p.key];
                  if (!info?.disponible) return <TableCell key={p.key} align="center" sx={{ color: '#ddd', fontSize: '0.68rem' }}>—</TableCell>;
                  const sub = getSubtotalForPlan(plan, p.key);
                  const plazoPct = (config.descuentosPlazo || {})[p.key] || 0;
                  const isStripeMP = esMetodoUSD(mp);
                  const base = isStripeMP ? sub : sub - sub * (plazoPct / 100);
                  const configuredPct = info.porcentaje || 0;
                  const pct = p.key === periodo ? getOverriddenPct(plan.id, mp.id, configuredPct) : configuredPct;
                  let finalVal = base + base * (pct / 100);
                  if (ps.descuentoId) {
                    const desc = config.descuentos.find(d => d.id === ps.descuentoId);
                    if (desc) finalVal -= finalVal * (desc.porcentaje / 100);
                  }
                  const isActive = periodo === p.key;
                  return (
                    <TableCell key={p.key} align="center" sx={{ bgcolor: isActive ? '#e3f2fd' : 'inherit' }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.72rem', lineHeight: 1.1 }}>
                        {formatARS(finalVal, cotizacion)}
                      </Typography>
                      {pct !== 0 && (
                        <Typography sx={{ fontSize: '0.55rem', color: pct < 0 ? '#2E7D32' : '#E65100', lineHeight: 1 }}>
                          {pct > 0 ? '+' : ''}{pct}%
                        </Typography>
                      )}
                      {getCuotas(mp.nombre) > 0 && (
                        <Typography sx={{ fontSize: '0.52rem', color: '#555', lineHeight: 1, mt: 0.2 }}>
                          {getCuotas(mp.nombre)} cuotas de {isStripeMP ? formatUSD(finalVal / getCuotas(mp.nombre)) : formatARS(finalVal / getCuotas(mp.nombre), cotizacion)}
                        </Typography>
                      )}
                      {isContado(mp.nombre) && getMesesPeriodo(p.key) > 0 && (
                        <Typography sx={{ fontSize: '0.52rem', color: '#0066CC', lineHeight: 1, mt: 0.2, fontWeight: 600 }}>
                          {isStripeMP ? formatUSD(finalVal / getMesesPeriodo(p.key)) : formatARS(finalVal / getMesesPeriodo(p.key), cotizacion)}/mes
                        </Typography>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    );
  };

  // ===== Render one plan cockpit section =====
  const renderPlanCockpit = (plan) => {
    const ps = planStates[plan.id];
    if (!ps) return null;
    const modulosConProv = getModulosForPlan(plan, ps.proveedorTierIdx);
    const calc = getCalculosForPlan(plan);
    const metDisponibles = (config.metodosPago || []).filter(m => m.activo && m.periodos[periodo]?.disponible);
    const planCotizaciones = cotizaciones.filter(c => c.plan.id === plan.id);

    return (
      <Paper key={plan.id} sx={{ mb: 2, border: `2px solid ${plan.color}`, borderRadius: 2, overflow: 'hidden' }}>
        {/* Toolbar */}
        <Paper sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', borderRadius: 0, borderBottom: `1px solid ${plan.color}30` }} elevation={0}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: plan.color, whiteSpace: 'nowrap' }}>{plan.nombre}</Typography>
          <Divider orientation="vertical" flexItem />
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {PERIODOS.map(p => (
              <Chip key={p.key} label={isMobile ? p.short : p.label} size="small"
                onClick={e => cambiarPeriodo(e, p.key)}
                sx={{ fontWeight: 600, cursor: 'pointer', height: 26,
                  bgcolor: periodo === p.key ? '#18181b' : '#f4f4f5',
                  color: periodo === p.key ? '#fff' : '#71717a',
                  '&:hover': { bgcolor: periodo === p.key ? '#27272a' : '#e4e4e5' } }} />
            ))}
          </Box>
          {plan.proveedoresOpciones && plan.proveedoresOpciones.length > 1 && (
            <>
              <Divider orientation="vertical" flexItem />
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 600, color: '#555', whiteSpace: 'nowrap' }}>Listas:</Typography>
                {plan.proveedoresOpciones.map((opt, idx) => (
                  <Chip key={idx} label={`${opt.listas}`} size="small"
                    onClick={() => updatePlanState(plan.id, 'proveedorTierIdx', idx)}
                    sx={{ fontWeight: 600, cursor: 'pointer', height: 24, minWidth: 32,
                      bgcolor: ps.proveedorTierIdx === idx ? '#0066CC' : '#E3F2FD',
                      color: ps.proveedorTierIdx === idx ? '#fff' : '#0066CC',
                      '&:hover': { bgcolor: ps.proveedorTierIdx === idx ? '#004C99' : '#BBDEFB' } }} />
                ))}
              </Box>
            </>
          )}
          <Divider orientation="vertical" flexItem />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: '#555', whiteSpace: 'nowrap' }}>USD:</Typography>
            <TextField
              size="small" type="number" value={cotizacion}
              onChange={e => setCotizacion(parseFloat(e.target.value) || 0)}
              sx={{ width: 90, '& .MuiInputBase-input': { py: 0.4, px: 0.8, fontSize: '0.78rem', fontWeight: 700 } }}
              InputProps={{ startAdornment: <InputAdornment position="start"><Typography sx={{ fontSize: '0.72rem', color: '#555' }}>$</Typography></InputAdornment> }}
            />
          </Box>
          <Divider orientation="vertical" flexItem />
          <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => handleGuardarCotizacion(plan)}
            sx={{ ml: 'auto', fontSize: '0.75rem', textTransform: 'none', whiteSpace: 'nowrap', height: 28, borderColor: plan.color, color: plan.color }}>
            Guardar cotización
          </Button>
        </Paper>

        <Box sx={{ p: 1.5 }}>
          <Grid container spacing={1}>
            {/* LEFT: Modules table */}
            <Grid item xs={12} lg={7}>
              <TableContainer component={Paper} elevation={0}>
                <Table size="small" stickyHeader sx={{ '& td, & th': { py: 0.15, px: 0.6 } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell padding="checkbox" sx={{ bgcolor: '#fafafa', width: 28, py: 0.2 }} />
                      <TableCell sx={{ fontWeight: 700, bgcolor: '#fafafa', fontSize: '0.7rem', py: 0.3 }}>Módulo</TableCell>
                      {PERIODOS.map(p => (
                        <TableCell key={p.key} align="right" sx={{
                          fontWeight: 700, bgcolor: periodo === p.key ? plan.color + '15' : '#fafafa',
                          color: periodo === p.key ? plan.color : 'inherit', fontSize: '0.7rem', cursor: 'pointer',
                          borderBottom: periodo === p.key ? `2px solid ${plan.color}` : undefined,
                          whiteSpace: 'nowrap', py: 0.3
                        }} onClick={e => cambiarPeriodo(e, p.key)}>
                          {isMobile ? p.short : p.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {modulosConProv.map((mod, idx) => {
                      const isSel = !!ps.modulos[idx];
                      const isVenta = mod.habilitadoVenta;
                      return (
                        <TableRow key={idx} hover
                          sx={{ opacity: isVenta ? 1 : 0.4, bgcolor: isSel && isVenta ? plan.color + '06' : 'inherit', cursor: isVenta ? 'pointer' : 'default' }}
                          onClick={() => { if (isVenta) { const n = { ...ps.modulos }; if (n[idx]) delete n[idx]; else n[idx] = true; updatePlanState(plan.id, 'modulos', n); } }}>
                          <TableCell padding="checkbox" sx={{ py: 0.1 }}>
                            <Checkbox checked={isSel} disabled={!isVenta} size="small"
                              sx={{ p: 0.2, '&.Mui-checked': { color: plan.color }, '& .MuiSvgIcon-root': { fontSize: 16 } }} />
                          </TableCell>
                          <TableCell sx={{ py: 0.1 }}>
                            <Typography variant="body2" sx={{ fontWeight: isSel ? 600 : 400, fontSize: '0.72rem', lineHeight: 1.1 }}>{mod.nombre}</Typography>
                          </TableCell>
                          {PERIODOS.map(p => {
                            const val = mod[p.key] || 0;
                            const isActive = periodo === p.key;
                            return (
                              <TableCell key={p.key} align="right" sx={{
                                fontSize: '0.72rem',
                                fontWeight: isActive && isSel ? 700 : 400,
                                color: isActive && isSel ? plan.color : (isSel ? '#333' : '#999'),
                                bgcolor: isActive ? plan.color + '04' : 'inherit'
                              }}>
                                {val > 0 ? formatARS(val, cotizacion) : '—'}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                    {/* Subtotal row */}
                    <TableRow sx={{ bgcolor: '#f8f9fa' }}>
                      <TableCell colSpan={2} sx={{ fontWeight: 700, fontSize: '0.75rem', borderTop: '2px solid #ddd', py: 0.3 }}>Subtotal</TableCell>
                      {PERIODOS.map(p => {
                        const sub = getSubtotalForPlan(plan, p.key);
                        const isActive = periodo === p.key;
                        return (
                          <TableCell key={p.key} align="right" sx={{
                            fontWeight: 700, fontSize: isActive ? '0.82rem' : '0.72rem',
                            color: isActive ? plan.color : '#555', borderTop: '2px solid #ddd', py: 0.3
                          }}>
                            {formatARS(sub, cotizacion)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                    {/* Dto x Plazo row */}
                    {config.descuentosPlazo && Object.values(config.descuentosPlazo).some(v => v > 0) && (
                      <TableRow sx={{ bgcolor: '#f0faf0' }}>
                        <TableCell colSpan={2} sx={{ fontSize: '0.7rem', color: '#2E7D32', fontWeight: 600, py: 0.2 }}>Dto. x Plazo</TableCell>
                        {PERIODOS.map(p => {
                          const pct = (config.descuentosPlazo || {})[p.key] || 0;
                          const sub = getSubtotalForPlan(plan, p.key);
                          const isActive = periodo === p.key;
                          return (
                            <TableCell key={p.key} align="right" sx={{
                              fontSize: isActive ? '0.75rem' : '0.68rem', color: '#2E7D32', py: 0.2, fontWeight: isActive ? 700 : 400
                            }}>
                              {pct > 0 ? `-${pct}% (${formatARS(sub * pct / 100, cotizacion)})` : '—'}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    )}
                    {/* TOTAL row (after plazo discount) */}
                    <TableRow sx={{ bgcolor: plan.color + '12' }}>
                      <TableCell colSpan={2} sx={{ fontWeight: 800, fontSize: '0.8rem', py: 0.5, borderTop: '2px solid ' + plan.color }}>TOTAL</TableCell>
                      {PERIODOS.map(p => {
                        const sub = getSubtotalForPlan(plan, p.key);
                        const pct = (config.descuentosPlazo || {})[p.key] || 0;
                        const totalPlazo = sub - sub * (pct / 100);
                        const isActive = periodo === p.key;
                        return (
                          <TableCell key={p.key} align="right" sx={{
                            fontWeight: 800, fontSize: isActive ? '0.88rem' : '0.75rem',
                            color: isActive ? plan.color : '#333', py: 0.5, borderTop: '2px solid ' + plan.color
                          }}>
                            {formatARS(totalPlazo, cotizacion)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Descuento comercial selector */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1, flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                  <InputLabel sx={{ fontSize: '0.8rem' }}>Descuento comercial</InputLabel>
                  <Select value={ps.descuentoId || ''} onChange={(e) => updatePlanState(plan.id, 'descuentoId', e.target.value || null)} label="Descuento comercial" sx={{ fontSize: '0.85rem' }}>
                    <MenuItem value="">Sin descuento</MenuItem>
                    {descuentosActivos.map(d => <MenuItem key={d.id} value={d.id}>{d.nombre} ({d.porcentaje}%)</MenuItem>)}
                  </Select>
                </FormControl>
                {calc.descuentoMonto > 0 && (
                  <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#2E7D32', fontWeight: 600 }}>
                    -{formatARS(calc.descuentoMonto, cotizacion)} ({config.descuentos.find(d => d.id === ps.descuentoId)?.nombre})
                  </Typography>
                )}
              </Box>
            </Grid>

            {/* RIGHT: Payment methods + Saved cotizaciones for this plan */}
            <Grid item xs={12} lg={5}>
              <Box sx={{ position: { lg: 'sticky' }, top: { lg: 70 } }}>
                <PaymentMatrixInline plan={plan} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, fontSize: '0.8rem', textTransform: 'uppercase', color: '#555' }}>
                  Formas de Pago ({periodoLabel}) — seleccioná una o más
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mb: 1 }}>
                  {metDisponibles.map(mp => {
                    const configuredPct = mp.periodos[periodo]?.porcentaje || 0;
                    const effectivePct = getOverriddenPct(plan.id, mp.id, configuredPct);
                    const isSel = ps.metodosPagoIds.includes(mp.id);
                    const totalConPago = calcularTotalParaMetodoPlan(plan, mp);
                    const hasSlider = configuredPct !== 0;
                    return (
                      <Paper key={mp.id} elevation={0}
                        sx={{ p: 0.8,
                          border: isSel ? `2px solid ${plan.color}` : '1px solid #e4e4e7',
                          bgcolor: isSel ? plan.color + '08' : '#fff',
                          transition: 'all 0.15s', '&:hover': { borderColor: plan.color } }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                          onClick={() => {
                            const newIds = isSel ? ps.metodosPagoIds.filter(id => id !== mp.id) : [...ps.metodosPagoIds, mp.id];
                            updatePlanState(plan.id, 'metodosPagoIds', newIds);
                          }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                            <Checkbox checked={isSel} size="small" sx={{ p: 0.3, '&.Mui-checked': { color: plan.color } }} />
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', lineHeight: 1.2 }}>{mp.nombre}</Typography>
                              {effectivePct !== 0 && <Typography variant="caption" sx={{ color: effectivePct < 0 ? '#2E7D32' : '#E65100', fontWeight: 600, fontSize: '0.68rem' }}>
                                {effectivePct > 0 ? '+' : ''}{effectivePct}%
                              </Typography>}
                              {effectivePct === 0 && configuredPct !== 0 && <Typography variant="caption" sx={{ color: '#999', fontWeight: 500, fontSize: '0.68rem' }}>
                                0% (máx {configuredPct > 0 ? '+' : ''}{configuredPct}%)
                              </Typography>}
                            </Box>
                          </Box>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: plan.color, fontSize: '0.82rem' }}>{esMetodoUSD(mp) ? formatUSD(totalConPago) : formatARS(totalConPago, cotizacion) + (metodoTieneIva(mp) ? ' + IVA' : '')}</Typography>
                            {getCuotas(mp.nombre) > 0 && (
                              <Typography variant="caption" sx={{ color: '#555', fontSize: '0.68rem', fontWeight: 500 }}>
                                ({getCuotas(mp.nombre)} cuotas de {esMetodoUSD(mp) ? formatUSD(totalConPago / getCuotas(mp.nombre)) : formatARS(totalConPago / getCuotas(mp.nombre), cotizacion)})
                              </Typography>
                            )}
                            {isContado(mp.nombre) && getMesesPeriodo(periodo) > 0 && (
                              <Typography variant="caption" sx={{ color: '#0066CC', fontSize: '0.68rem', fontWeight: 600 }}>
                                ({esMetodoUSD(mp) ? formatUSD(totalConPago / getMesesPeriodo(periodo)) : formatARS(totalConPago / getMesesPeriodo(periodo), cotizacion)}/mes)
                              </Typography>
                            )}
                          </Box>
                        </Box>
                        {hasSlider && (
                          <Box sx={{ px: 1.5, pb: 0.5, pt: 0.3 }} onClick={e => e.stopPropagation()}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <Typography variant="caption" sx={{ fontSize: '0.62rem', color: '#999', whiteSpace: 'nowrap', minWidth: 12 }}>0%</Typography>
                              <Slider
                                size="small"
                                value={configuredPct < 0 ? Math.abs(effectivePct) : effectivePct}
                                min={0}
                                max={Math.abs(configuredPct)}
                                step={0.5}
                                onChange={(e, val) => {
                                  const newPct = configuredPct < 0 ? -val : val;
                                  setPlanStates(prev => ({
                                    ...prev,
                                    [plan.id]: {
                                      ...prev[plan.id],
                                      metodosPagoOverrides: { ...(prev[plan.id]?.metodosPagoOverrides || {}), [mp.id]: newPct }
                                    }
                                  }));
                                }}
                                sx={{
                                  color: configuredPct < 0 ? '#2E7D32' : '#E65100',
                                  '& .MuiSlider-thumb': { width: 14, height: 14 },
                                  '& .MuiSlider-track': { height: 3 },
                                  '& .MuiSlider-rail': { height: 3 }
                                }}
                              />
                              <Typography variant="caption" sx={{ fontSize: '0.62rem', color: configuredPct < 0 ? '#2E7D32' : '#E65100', whiteSpace: 'nowrap', minWidth: 30, fontWeight: 600 }}>
                                {configuredPct > 0 ? '+' : ''}{configuredPct}%
                              </Typography>
                            </Box>
                          </Box>
                        )}
                      </Paper>
                    );
                  })}
                  {metDisponibles.length === 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 1 }}>Sin métodos para {periodoLabel}</Typography>
                  )}
                </Box>

                {/* Saved cotizaciones for this plan */}
                {planCotizaciones.length > 0 && (
                  <Paper sx={{ p: 1, mb: 1, bgcolor: plan.color + '08' }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: plan.color, textTransform: 'uppercase', fontSize: '0.7rem' }}>
                      Cotizaciones guardadas ({planCotizaciones.length})
                    </Typography>
                    {planCotizaciones.map((c, idx) => (
                      <Box key={c.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.3, borderBottom: '1px solid #eee' }}>
                        <Box>
                          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem' }}>
                            {idx + 1}. {c.periodoLabel}
                          </Typography>
                          <Typography variant="caption" sx={{ display: 'block', color: plan.color, fontWeight: 600, fontSize: '0.7rem' }}>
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
        </Box>
      </Paper>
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

        {/* ==================== STEP 0: MÓDULOS Y PAGO (all plans stacked) ==================== */}
        {activeStep === 0 && (
          <Box>
            {planesActivos.map(plan => renderPlanCockpit(plan))}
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
        {activeStep === 2 && cotizaciones.length > 0 && (
          <Grid container spacing={2}>
            <Grid item xs={12} md={8}>
              {/* All cotizaciones */}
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
                            <Typography variant="body2" sx={{ fontWeight: 600, color: '#0066CC' }}>{esMetodoUSD(mp) ? formatUSD(mp.total) : formatARS(mp.total, cotizacion) + (metodoTieneIva(mp) ? ' + IVA' : '')}</Typography>
                            {getCuotas(mp.nombre) > 0 && (
                              <Typography variant="caption" sx={{ color: '#555', fontSize: '0.7rem' }}>
                                ({getCuotas(mp.nombre)} cuotas de {esMetodoUSD(mp) ? formatUSD(mp.total / getCuotas(mp.nombre)) : formatARS(mp.total / getCuotas(mp.nombre), cotizacion)})
                              </Typography>
                            )}
                            {isContado(mp.nombre) && getMesesPeriodo(c.periodo) > 0 && (
                              <Typography variant="caption" sx={{ color: '#0066CC', fontSize: '0.7rem', fontWeight: 600 }}>
                                ({esMetodoUSD(mp) ? formatUSD(mp.total / getMesesPeriodo(c.periodo)) : formatARS(mp.total / getMesesPeriodo(c.periodo), cotizacion)}/mes)
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Paper>
              ))}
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
                <Button fullWidth variant="outlined" startIcon={<LinkIcon />} onClick={() => setLinkOpen(true)}
                  sx={{ borderColor: '#18181b', color: '#18181b' }}>Link para ver</Button>
              </Box>
            </Grid>
          </Grid>
        )}
        {activeStep === 2 && cotizaciones.length === 0 && (
          <Alert severity="info">No hay cotizaciones guardadas. Volvé al paso 1 y guardá al menos una cotización.</Alert>
        )}
      </Container>
      <LinkPDFDialog open={linkOpen} getData={async () => getPDFData()} onClose={() => setLinkOpen(false)} />
    </Box>
  );
};

export default NuevoPresupuesto;
