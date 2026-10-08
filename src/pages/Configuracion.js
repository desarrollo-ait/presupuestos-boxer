/**
 * Página de Configuración - Planes, Métodos de Pago, Descuentos, Empresa
 */

import React, { useState, useEffect } from 'react';
import {
  Container, Paper, Typography, Box, TextField, Button, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  Tabs, Tab, Grid, Divider, useMediaQuery, useTheme, InputAdornment, Switch,
  Select, MenuItem, FormControl, InputLabel
} from '@mui/material';
import CategoryIcon from '@mui/icons-material/Category';
import PaymentIcon from '@mui/icons-material/Payment';
import DiscountIcon from '@mui/icons-material/LocalOffer';
import MenuIcon from '@mui/icons-material/Menu';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import {
  getConfig, saveDescuento, deleteDescuento, savePlan, formatCurrency, saveMetodoPago, deleteMetodoPago, saveDescuentosPlazo, saveGarantiaYValidez
} from '../services/storage';
import { useAuth } from '../contexts/AuthContext';

const Configuracion = ({ onMenuToggle }) => {
  const { isAdmin } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [tab, setTab] = useState(0);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);
  const [planDetalle, setPlanDetalle] = useState(null);

  const [descuentoDialogOpen, setDescuentoDialogOpen] = useState(false);
  const [editandoDescuento, setEditandoDescuento] = useState(null);
  const [descuentoForm, setDescuentoForm] = useState({ nombre: '', porcentaje: '', activo: true });

  const [metodoDialogOpen, setMetodoDialogOpen] = useState(false);
  const [editandoMetodo, setEditandoMetodo] = useState(null);
  const [metodoForm, setMetodoForm] = useState({ nombre: '', activo: true, cuotas: 0, moneda: 'ARS', conIva: true, periodos: { mensual: { disponible: true, porcentaje: 0 }, trimestral: { disponible: true, porcentaje: 0 }, semestral: { disponible: true, porcentaje: 0 }, anual: { disponible: true, porcentaje: 0 } } });

  const defaultPeriodos = { mensual: { disponible: true, porcentaje: 0 }, trimestral: { disponible: true, porcentaje: 0 }, semestral: { disponible: true, porcentaje: 0 }, anual: { disponible: true, porcentaje: 0 } };

  const [garantiaForm, setGarantiaForm] = useState({ titulo: '', texto: '' });
  const [validezDiasForm, setValidezDiasForm] = useState(30);

  const cargarDatos = async () => {
    const cfg = await getConfig();
    setConfig(cfg);
    setGarantiaForm(cfg.garantia || { titulo: '', texto: '' });
    setValidezDiasForm(cfg.validezDias != null ? cfg.validezDias : 30);
  };

  useEffect(() => { cargarDatos(); }, []);

  const handleGuardarGarantia = async () => {
    const result = await saveGarantiaYValidez({ garantia: garantiaForm, validezDias: parseInt(validezDiasForm) || 30 });
    if (!result.success) { setError('Error al guardar: ' + result.error); return; }
    await cargarDatos();
    showSuccess();
  };

  const showSuccess = () => { setGuardado(true); setTimeout(() => setGuardado(false), 3000); };

  // ========== DESCUENTOS ==========
  const handleGuardarDescuento = async () => {
    if (!descuentoForm.nombre.trim()) { setError('El nombre es requerido'); return; }
    if (!descuentoForm.porcentaje) { setError('El porcentaje es requerido'); return; }
    const data = { ...descuentoForm, porcentaje: parseFloat(descuentoForm.porcentaje) };
    if (editandoDescuento) data.id = editandoDescuento.id;
    const result = await saveDescuento(data);
    if (!result.success) { setError('Error al guardar descuento: ' + result.error); return; }
    await cargarDatos();
    setDescuentoDialogOpen(false);
    setEditandoDescuento(null);
    setDescuentoForm({ nombre: '', porcentaje: '', activo: true });
    showSuccess();
  };

  const handleEliminarDescuento = async (id) => {
    if (!window.confirm('¿Eliminar este descuento?')) return;
    await deleteDescuento(id);
    await cargarDatos();
  };

  // ========== MÉTODOS DE PAGO ==========
  const handleGuardarMetodo = async () => {
    if (!metodoForm.nombre.trim()) { setError('El nombre es requerido'); return; }
    const data = { ...metodoForm };
    if (editandoMetodo) data.id = editandoMetodo.id;
    const result = await saveMetodoPago(data);
    if (!result.success) { setError('Error al guardar método: ' + result.error); return; }
    await cargarDatos();
    setMetodoDialogOpen(false);
    setEditandoMetodo(null);
    showSuccess();
  };

  const handleEliminarMetodo = async (id) => {
    if (!window.confirm('¿Eliminar este método de pago?')) return;
    await deleteMetodoPago(id);
    await cargarDatos();
  };

  const openEditMetodo = (mp) => {
    setEditandoMetodo(mp);
    setMetodoForm({ nombre: mp.nombre, activo: mp.activo, cuotas: mp.cuotas || 0, moneda: mp.moneda || 'ARS', conIva: mp.conIva !== false, periodos: { ...defaultPeriodos, ...mp.periodos } });
    setMetodoDialogOpen(true);
  };

  const openNewMetodo = () => {
    setEditandoMetodo(null);
    setMetodoForm({ nombre: '', activo: true, cuotas: 0, moneda: 'ARS', conIva: true, periodos: { ...defaultPeriodos } });
    setMetodoDialogOpen(true);
  };

  if (!config) return null;

  const readOnly = !isAdmin;
  const metodosPago = config.metodosPago || [];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && (
            <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}><MenuIcon /></IconButton>
          )}
          <Box>
            <Typography variant="caption" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem', fontWeight: 500 }}>
              CONFIGURACIÓN
            </Typography>
            <Typography variant="h4" component="h1" sx={{ color: '#212121', fontWeight: 700, mt: 0.5, fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
              Configuración del Sistema
            </Typography>
            {!isAdmin && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Solo lectura - Contactá al administrador para realizar cambios
              </Typography>
            )}
          </Box>
        </Box>

        {guardado && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setGuardado(false)}>Guardado exitosamente</Alert>}
        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        <Paper sx={{ mb: 3 }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)}
            variant={isMobile ? 'scrollable' : 'standard'}
            scrollButtons={isMobile ? 'auto' : false}
            sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tab icon={<CategoryIcon />} iconPosition="start" label={`Planes (${config.planes.length})`} />
            <Tab icon={<PaymentIcon />} iconPosition="start" label={`Métodos de Pago (${metodosPago.length})`} />
            <Tab icon={<DiscountIcon />} iconPosition="start" label={`Descuentos (${config.descuentos.length})`} />
            <Tab icon={<PictureAsPdfIcon />} iconPosition="start" label="PDF / Empresa" />
          </Tabs>
        </Paper>

        {/* ===== TAB 0: PLANES ===== */}
        {tab === 0 && (
          <>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Planes de Suscripción</Typography>
            <Grid container spacing={2}>
              {config.planes.map(plan => {
                const modulosVenta = plan.modulos?.filter(m => m.habilitadoVenta) || [];
                return (
                  <Grid item xs={12} sm={6} lg={4} key={plan.id}>
                    <Paper sx={{
                      p: 2.5, height: '100%', display: 'flex', flexDirection: 'column',
                      borderTop: `4px solid ${plan.color}`,
                      opacity: plan.activo ? 1 : 0.6,
                      cursor: 'pointer', transition: 'all 0.2s', '&:hover': { boxShadow: 3 }
                    }} onClick={() => setPlanDetalle(plan)}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <Box>
                          <Typography variant="h6" sx={{ fontWeight: 700, color: plan.color }}>{plan.nombre}</Typography>
                          {!plan.activo && <Chip label="Inactivo" size="small" color="default" sx={{ mt: 0.5 }} />}
                        </Box>
                      </Box>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.8rem' }}>
                        {plan.descripcion}
                      </Typography>
                      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
                        {formatCurrency(plan.precioLista)}
                        <Typography component="span" variant="caption" color="text.secondary"> /mes (lista)</Typography>
                      </Typography>
                      <Divider sx={{ my: 1.5 }} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#757575', textTransform: 'uppercase', mb: 0.5 }}>
                        Módulos ({modulosVenta.length} activos / {plan.modulos?.length || 0} total)
                      </Typography>
                      <Box sx={{ flex: 1 }}>
                        {(plan.modulos || []).slice(0, 6).map((mod, idx) => (
                          <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.2 }}>
                            {mod.habilitadoVenta
                              ? <CheckCircleIcon sx={{ fontSize: 12, color: plan.color }} />
                              : <CancelIcon sx={{ fontSize: 12, color: '#e0e0e0' }} />}
                            <Typography variant="body2" sx={{ fontSize: '0.75rem', color: mod.habilitadoVenta ? 'text.primary' : '#bdbdbd' }}>
                              {mod.nombre}
                            </Typography>
                          </Box>
                        ))}
                        {(plan.modulos || []).length > 6 && (
                          <Typography variant="caption" color="text.secondary">
                            +{plan.modulos.length - 6} más...
                          </Typography>
                        )}
                      </Box>
                      <Button size="small" sx={{ mt: 1, color: plan.color }} onClick={(e) => { e.stopPropagation(); setPlanDetalle(plan); }}>
                        Ver detalle completo
                      </Button>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          </>
        )}

        {/* ===== TAB 1: MÉTODOS DE PAGO ===== */}
        {tab === 1 && (
          <>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>Métodos de Pago</Typography>
                <Typography variant="body2" color="text.secondary">
                  Valores negativos = descuento, positivos = recargo.
                </Typography>
              </Box>
              {isAdmin && <Button variant="contained" startIcon={<AddIcon />} onClick={openNewMetodo}>Nuevo Método</Button>}
            </Box>
            <TableContainer component={Paper}>
              <Table size={isMobile ? 'small' : 'medium'}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Método</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Cuotas</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Moneda / IVA</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Mensual</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Trimestral</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Semestral</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="center">Anual</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Estado</TableCell>
                    {isAdmin && <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {metodosPago.map(mp => (
                    <TableRow key={mp.id} hover>
                      <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{mp.nombre}</Typography></TableCell>
                      <TableCell align="center">
                        <Chip label={mp.cuotas > 0 ? `${mp.cuotas}x` : 'Contado'} size="small" sx={{ fontSize: '0.7rem' }} />
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                          <Chip label={mp.moneda || 'ARS'} size="small" sx={{ fontSize: '0.7rem', bgcolor: mp.moneda === 'USD' ? '#E3F2FD' : '#F5F5F5', color: mp.moneda === 'USD' ? '#1565C0' : '#616161' }} />
                          <Chip label={mp.conIva !== false ? '+IVA' : 'Sin IVA'} size="small" sx={{ fontSize: '0.7rem', bgcolor: mp.conIva !== false ? '#FFF3E0' : '#F5F5F5', color: mp.conIva !== false ? '#E65100' : '#616161' }} />
                        </Box>
                      </TableCell>
                      {['mensual', 'trimestral', 'semestral', 'anual'].map(per => {
                        const info = mp.periodos[per];
                        if (!info?.disponible) return (
                          <TableCell key={per} align="center">
                            <Chip label="N/A" size="small" sx={{ bgcolor: '#F5F5F5', color: '#9E9E9E', fontSize: '0.7rem' }} />
                          </TableCell>
                        );
                        const pct = info.porcentaje || 0;
                        return (
                          <TableCell key={per} align="center">
                            <Chip
                              label={pct === 0 ? '0%' : `${pct > 0 ? '+' : ''}${pct}%`}
                              size="small"
                              sx={{
                                fontWeight: 600, fontSize: '0.75rem',
                                bgcolor: pct < 0 ? '#E8F5E9' : pct > 0 ? '#FFF3E0' : '#F5F5F5',
                                color: pct < 0 ? '#2E7D32' : pct > 0 ? '#E65100' : '#757575'
                              }}
                            />
                          </TableCell>
                        );
                      })}
                      <TableCell>
                        <Chip label={mp.activo ? 'Activo' : 'Inactivo'} size="small"
                          sx={{ bgcolor: mp.activo ? '#E8F5E9' : '#F5F5F5', color: mp.activo ? '#2E7D32' : '#757575' }} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="center">
                          <IconButton size="small" onClick={() => openEditMetodo(mp)} title="Editar"><PaymentIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error" onClick={() => handleEliminarMetodo(mp.id)} title="Eliminar"><DeleteIcon fontSize="small" /></IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}

        {/* ===== TAB 2: DESCUENTOS ===== */}
        {tab === 2 && (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Descuentos</Typography>
              {isAdmin && (
                <Button variant="contained" onClick={() => {
                  setEditandoDescuento(null);
                  setDescuentoForm({ nombre: '', porcentaje: '', activo: true });
                  setDescuentoDialogOpen(true);
                }}>Nuevo Descuento</Button>
              )}
            </Box>
            <TableContainer component={Paper}>
              <Table size={isMobile ? 'small' : 'medium'}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Nombre</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Porcentaje</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Estado</TableCell>
                    {isAdmin && <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {config.descuentos.map(d => (
                    <TableRow key={d.id} hover>
                      <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{d.nombre}</Typography></TableCell>
                      <TableCell align="right"><Typography variant="body2" sx={{ fontWeight: 700 }}>{d.porcentaje}%</Typography></TableCell>
                      <TableCell>
                        <Chip label={d.activo ? 'Activo' : 'Inactivo'} size="small"
                          sx={{ bgcolor: d.activo ? '#E8F5E9' : '#F5F5F5', color: d.activo ? '#2E7D32' : '#757575' }} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="center">
                          <IconButton size="small" onClick={() => {
                            setEditandoDescuento(d);
                            setDescuentoForm({ nombre: d.nombre, porcentaje: String(d.porcentaje), activo: d.activo });
                            setDescuentoDialogOpen(true);
                          }}><PaymentIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error" onClick={() => handleEliminarDescuento(d.id)}>
                            <CancelIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {config.descuentos.length === 0 && (
                    <TableRow><TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No hay descuentos configurados</Typography>
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            {/* --- Descuentos x Plazo Contratado --- */}
            <Box sx={{ mt: 4 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Descuentos x Plazo Contratado</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Descuento automático sobre el subtotal según el período de contratación seleccionado.
              </Typography>
              <TableContainer component={Paper}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                      <TableCell sx={{ fontWeight: 600 }}>Período</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Descuento %</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {['mensual', 'trimestral', 'semestral', 'anual'].map(per => {
                      const labels = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
                      const val = (config.descuentosPlazo || {})[per] || 0;
                      return (
                        <TableRow key={per}>
                          <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{labels[per]}</Typography></TableCell>
                          <TableCell align="right">
                            {isAdmin ? (
                              <TextField
                                size="small" type="number" variant="standard"
                                value={val}
                                onChange={async (e) => {
                                  const newVal = parseFloat(e.target.value) || 0;
                                  const updated = { ...(config.descuentosPlazo || {}), [per]: newVal };
                                  setConfig(prev => ({ ...prev, descuentosPlazo: updated }));
                                  await saveDescuentosPlazo(updated);
                                }}
                                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                                sx={{ width: 90 }}
                                inputProps={{ style: { textAlign: 'right' } }}
                              />
                            ) : (
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>{val}%</Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </>
        )}

        {/* ===== TAB 3: PDF / EMPRESA ===== */}
        {tab === 3 && (
          <>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Contenido de los PDF</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              El detalle de servicios de cada plan se edita desde "Ver detalle completo" en la pestaña Planes.
              Acá se configura la Garantía de Éxito y la validez de la cotización, que aparecen en todos los PDF.
            </Typography>

            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Garantía de Éxito</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth label="Título" value={garantiaForm.titulo}
                    onChange={e => setGarantiaForm({ ...garantiaForm, titulo: e.target.value })}
                    disabled={!isAdmin}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth multiline rows={3} label="Texto"
                    value={garantiaForm.texto}
                    onChange={e => setGarantiaForm({ ...garantiaForm, texto: e.target.value })}
                    disabled={!isAdmin}
                  />
                </Grid>
              </Grid>
            </Paper>

            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Validez de la Cotización</Typography>
              <TextField
                type="number" label="Días de validez" value={validezDiasForm}
                onChange={e => setValidezDiasForm(e.target.value)}
                disabled={!isAdmin}
                sx={{ width: 200 }}
                InputProps={{ endAdornment: <InputAdornment position="end">días</InputAdornment> }}
              />
            </Paper>

            {isAdmin && (
              <Button variant="contained" onClick={handleGuardarGarantia}>Guardar cambios</Button>
            )}
          </>
        )}

      </Container>

      {/* ===== DIALOG: DETALLE/EDITAR PLAN ===== */}
      <Dialog open={!!planDetalle} onClose={() => setPlanDetalle(null)} maxWidth="lg" fullWidth>
        {planDetalle && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: planDetalle.color }} />
              {planDetalle.nombre}
              <Chip label={`Lista: ${formatCurrency(planDetalle.precioLista)}/mes`} size="small" sx={{ ml: 1 }} />
              {isAdmin && <Chip label="Editable" size="small" color="primary" variant="outlined" sx={{ ml: 'auto' }} />}
            </DialogTitle>
            <DialogContent>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{planDetalle.descripcion}</Typography>

              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Contenido para el PDF</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  Se muestra al inicio del PDF de este plan. Usá **texto** para negrita y "- texto" para viñetas, una línea por bloque.
                </Typography>
                {isAdmin ? (
                  <TextField
                    fullWidth multiline rows={6} value={planDetalle.contenidoPdf || ''}
                    onChange={e => setPlanDetalle({ ...planDetalle, contenidoPdf: e.target.value })}
                    placeholder={'**Título en negrita**\nTexto normal de descripción.\n- Viñeta 1\n- Viñeta 2'}
                  />
                ) : (
                  <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#fafafa' }}>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-line', fontSize: '0.8rem' }}>
                      {planDetalle.contenidoPdf || 'Sin contenido configurado'}
                    </Typography>
                  </Paper>
                )}
              </Box>

              <Divider sx={{ mb: 2 }} />
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Módulo</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="center">Venta</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="center">Tildado al iniciar</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Mensual</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Trimestral</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Semestral</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Anual</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Pond. Simulada %</TableCell>
                      {isAdmin && <TableCell sx={{ fontWeight: 600 }} align="center"></TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(planDetalle.modulos || []).map((mod, idx) => (
                      <TableRow key={idx} sx={{ opacity: mod.habilitadoVenta ? 1 : 0.5 }}>
                        <TableCell>
                          {isAdmin ? (
                            <TextField size="small" value={mod.nombre} variant="standard"
                              onChange={e => { const m = [...planDetalle.modulos]; m[idx] = { ...m[idx], nombre: e.target.value }; setPlanDetalle({ ...planDetalle, modulos: m }); }}
                              sx={{ '& input': { fontSize: '0.85rem', fontWeight: mod.habilitadoVenta ? 600 : 400 } }} />
                          ) : (
                            <Typography variant="body2" sx={{ fontWeight: mod.habilitadoVenta ? 600 : 400 }}>{mod.nombre}</Typography>
                          )}
                        </TableCell>
                        <TableCell align="center">
                          {isAdmin ? (
                            <Switch checked={!!mod.habilitadoVenta} size="small"
                              onChange={e => { const m = [...planDetalle.modulos]; m[idx] = { ...m[idx], habilitadoVenta: e.target.checked }; setPlanDetalle({ ...planDetalle, modulos: m }); }} />
                          ) : (
                            mod.habilitadoVenta ? <CheckCircleIcon sx={{ fontSize: 18, color: '#2E7D32' }} /> : <CancelIcon sx={{ fontSize: 18, color: '#e0e0e0' }} />
                          )}
                        </TableCell>
                        <TableCell align="center">
                          {isAdmin ? (
                            <Switch checked={!!mod.habilitadoVenta && mod.tildadoInicial !== false} size="small" disabled={!mod.habilitadoVenta}
                              onChange={e => { const m = [...planDetalle.modulos]; m[idx] = { ...m[idx], tildadoInicial: e.target.checked }; setPlanDetalle({ ...planDetalle, modulos: m }); }} />
                          ) : (
                            mod.habilitadoVenta && mod.tildadoInicial !== false ? <CheckCircleIcon sx={{ fontSize: 18, color: '#2E7D32' }} /> : <CancelIcon sx={{ fontSize: 18, color: '#e0e0e0' }} />
                          )}
                        </TableCell>
                        {['mensual', 'trimestral', 'semestral', 'anual'].map(per => (
                          <TableCell key={per} align="right">
                            {isAdmin ? (
                              <TextField size="small" type="number" value={mod[per] || ''} variant="standard"
                                onChange={e => { const m = [...planDetalle.modulos]; m[idx] = { ...m[idx], [per]: parseFloat(e.target.value) || 0 }; setPlanDetalle({ ...planDetalle, modulos: m }); }}
                                sx={{ width: 70, '& input': { fontSize: '0.8rem', textAlign: 'right' } }} />
                            ) : (
                              mod[per] > 0 ? formatCurrency(mod[per]) : '—'
                            )}
                          </TableCell>
                        ))}
                        <TableCell align="right">
                          {isAdmin ? (
                            <TextField size="small" type="number" value={mod.ponderacionSimulada || ''} variant="standard"
                              onChange={e => { const m = [...planDetalle.modulos]; m[idx] = { ...m[idx], ponderacionSimulada: parseFloat(e.target.value) || 0 }; setPlanDetalle({ ...planDetalle, modulos: m }); }}
                              sx={{ width: 70, '& input': { fontSize: '0.8rem', textAlign: 'right' } }}
                              InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
                          ) : (
                            <Typography variant="body2">{mod.ponderacionSimulada ? `${mod.ponderacionSimulada}%` : '—'}</Typography>
                          )}
                        </TableCell>
                        {isAdmin && (
                          <TableCell align="center">
                            <IconButton size="small" color="error" onClick={() => {
                              const m = planDetalle.modulos.filter((_, i) => i !== idx);
                              setPlanDetalle({ ...planDetalle, modulos: m });
                            }}><DeleteIcon fontSize="small" /></IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={3} sx={{ fontWeight: 700 }}>Total (habilitados)</TableCell>
                      {['mensual', 'trimestral', 'semestral', 'anual'].map(per => (
                        <TableCell key={per} align="right" sx={{ fontWeight: 700, color: planDetalle.color }}>
                          {formatCurrency((planDetalle.modulos || []).filter(m => m.habilitadoVenta).reduce((s, m) => s + (m[per] || 0), 0))}
                        </TableCell>
                      ))}
                      <TableCell align="right" sx={{ fontWeight: 700, color: planDetalle.color }}>
                        {((planDetalle.modulos || []).filter(m => m.habilitadoVenta).reduce((s, m) => s + (m.ponderacionSimulada || 0), 0)).toFixed(1)}%
                      </TableCell>
                      {isAdmin && <TableCell />}
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
              {isAdmin && (
                <Button startIcon={<AddIcon />} sx={{ mt: 1 }} onClick={() => {
                  const newMod = { nombre: 'Nuevo módulo', ponderacion: 10, habilitadoVenta: true, tildadoInicial: true, mensual: 0, trimestral: 0, semestral: 0, anual: 0, ponderacionSimulada: 0 };
                  setPlanDetalle({ ...planDetalle, modulos: [...(planDetalle.modulos || []), newMod] });
                }}>Agregar módulo</Button>
              )}

              {/* ===== PROVEEDORES OPCIONES ===== */}
              {(planDetalle.proveedoresOpciones || []).length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Divider sx={{ mb: 2 }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Opciones de Proveedores (Listas)</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.8rem' }}>
                    Cada opción de listas tiene sus propios precios por período y ponderación simulada.
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Listas</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Nombre</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Mensual</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Trimestral</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Semestral</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Anual</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Pond. Simulada %</TableCell>
                          {isAdmin && <TableCell sx={{ fontWeight: 600 }} align="center"></TableCell>}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(planDetalle.proveedoresOpciones || []).map((opt, idx) => (
                          <TableRow key={idx}>
                            <TableCell>
                              {isAdmin ? (
                                <TextField size="small" type="number" value={opt.listas || ''} variant="standard"
                                  onChange={e => { const o = [...planDetalle.proveedoresOpciones]; o[idx] = { ...o[idx], listas: parseInt(e.target.value) || 0 }; setPlanDetalle({ ...planDetalle, proveedoresOpciones: o }); }}
                                  sx={{ width: 50, '& input': { fontSize: '0.85rem', fontWeight: 600 } }} />
                              ) : (
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{opt.listas}</Typography>
                              )}
                            </TableCell>
                            <TableCell>
                              {isAdmin ? (
                                <TextField size="small" value={opt.nombre || ''} variant="standard"
                                  onChange={e => { const o = [...planDetalle.proveedoresOpciones]; o[idx] = { ...o[idx], nombre: e.target.value }; setPlanDetalle({ ...planDetalle, proveedoresOpciones: o }); }}
                                  sx={{ '& input': { fontSize: '0.85rem' } }} />
                              ) : (
                                <Typography variant="body2">{opt.nombre}</Typography>
                              )}
                            </TableCell>
                            {['mensual', 'trimestral', 'semestral', 'anual'].map(per => (
                              <TableCell key={per} align="right">
                                {isAdmin ? (
                                  <TextField size="small" type="number" value={opt[per] || ''} variant="standard"
                                    onChange={e => { const o = [...planDetalle.proveedoresOpciones]; o[idx] = { ...o[idx], [per]: parseFloat(e.target.value) || 0 }; setPlanDetalle({ ...planDetalle, proveedoresOpciones: o }); }}
                                    sx={{ width: 70, '& input': { fontSize: '0.8rem', textAlign: 'right' } }} />
                                ) : (
                                  opt[per] > 0 ? formatCurrency(opt[per]) : '—'
                                )}
                              </TableCell>
                            ))}
                            <TableCell align="right">
                              {isAdmin ? (
                                <TextField size="small" type="number" value={opt.ponderacionSimulada || ''} variant="standard"
                                  onChange={e => { const o = [...planDetalle.proveedoresOpciones]; o[idx] = { ...o[idx], ponderacionSimulada: parseFloat(e.target.value) || 0 }; setPlanDetalle({ ...planDetalle, proveedoresOpciones: o }); }}
                                  sx={{ width: 70, '& input': { fontSize: '0.8rem', textAlign: 'right' } }}
                                  InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
                              ) : (
                                <Typography variant="body2">{opt.ponderacionSimulada ? `${opt.ponderacionSimulada}%` : '—'}</Typography>
                              )}
                            </TableCell>
                            {isAdmin && (
                              <TableCell align="center">
                                <IconButton size="small" color="error" onClick={() => {
                                  const o = planDetalle.proveedoresOpciones.filter((_, i) => i !== idx);
                                  setPlanDetalle({ ...planDetalle, proveedoresOpciones: o });
                                }}><DeleteIcon fontSize="small" /></IconButton>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  {isAdmin && (
                    <Button startIcon={<AddIcon />} sx={{ mt: 1 }} onClick={() => {
                      const newOpt = { listas: 10, nombre: 'Proveedores - 10 listas', mensual: 0, trimestral: 0, semestral: 0, anual: 0, ponderacionSimulada: 0 };
                      setPlanDetalle({ ...planDetalle, proveedoresOpciones: [...(planDetalle.proveedoresOpciones || []), newOpt] });
                    }}>Agregar opción de listas</Button>
                  )}
                </Box>
              )}
              {(!planDetalle.proveedoresOpciones || planDetalle.proveedoresOpciones.length === 0) && isAdmin && (
                <Box sx={{ mt: 3 }}>
                  <Divider sx={{ mb: 2 }} />
                  <Button startIcon={<AddIcon />} onClick={() => {
                    const newOpt = { listas: 10, nombre: 'Proveedores - 10 listas', mensual: 0, trimestral: 0, semestral: 0, anual: 0, ponderacionSimulada: 0 };
                    setPlanDetalle({ ...planDetalle, proveedoresOpciones: [newOpt] });
                  }}>Agregar opciones de proveedores</Button>
                </Box>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setPlanDetalle(null)}>Cerrar</Button>
              {isAdmin && (
                <Button variant="contained" onClick={async () => {
                  const result = await savePlan(planDetalle);
                  if (result.success) { await cargarDatos(); setPlanDetalle(null); showSuccess(); }
                  else { setError('Error al guardar plan: ' + result.error); }
                }}>Guardar cambios</Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* ===== DIALOG: MÉTODO DE PAGO ===== */}
      <Dialog open={metodoDialogOpen} onClose={() => setMetodoDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editandoMetodo ? 'Editar Método de Pago' : 'Nuevo Método de Pago'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField fullWidth label="Nombre" value={metodoForm.nombre}
              onChange={e => setMetodoForm({ ...metodoForm, nombre: e.target.value })} />
            <TextField
              type="number" label="Cantidad de cuotas" value={metodoForm.cuotas}
              onChange={e => setMetodoForm({ ...metodoForm, cuotas: parseInt(e.target.value) || 0 })}
              helperText="0 = pago único (contado). Se usa para dividir el precio neto y mostrar el valor de cada cuota."
              sx={{ width: 260 }}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
              <FormControl size="small" sx={{ width: 140 }}>
                <InputLabel>Moneda</InputLabel>
                <Select
                  label="Moneda" value={metodoForm.moneda}
                  onChange={e => setMetodoForm({ ...metodoForm, moneda: e.target.value })}
                >
                  <MenuItem value="ARS">ARS (Pesos)</MenuItem>
                  <MenuItem value="USD">USD (Dólares)</MenuItem>
                </Select>
              </FormControl>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch checked={metodoForm.conIva} onChange={e => setMetodoForm({ ...metodoForm, conIva: e.target.checked })} />
                <Typography variant="body2">{metodoForm.conIva ? 'Con IVA (+ IVA)' : 'Sin IVA'}</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Switch checked={metodoForm.activo} onChange={e => setMetodoForm({ ...metodoForm, activo: e.target.checked })} />
              <Typography variant="body2">{metodoForm.activo ? 'Activo' : 'Inactivo'}</Typography>
            </Box>
            <Divider />
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#555' }}>Porcentaje por período</Typography>
            <Typography variant="caption" color="text.secondary">Negativo = descuento, positivo = recargo. Desmarcar = no disponible.</Typography>
            {['mensual', 'trimestral', 'semestral', 'anual'].map(per => {
              const info = metodoForm.periodos[per] || { disponible: false, porcentaje: 0 };
              return (
                <Box key={per} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Switch checked={info.disponible} size="small"
                    onChange={e => setMetodoForm({ ...metodoForm, periodos: { ...metodoForm.periodos, [per]: { ...info, disponible: e.target.checked } } })} />
                  <Typography variant="body2" sx={{ width: 80, fontWeight: 600, textTransform: 'capitalize' }}>{per}</Typography>
                  <TextField size="small" type="number" value={info.porcentaje || ''} disabled={!info.disponible}
                    onChange={e => setMetodoForm({ ...metodoForm, periodos: { ...metodoForm.periodos, [per]: { ...info, porcentaje: parseFloat(e.target.value) || 0 } } })}
                    sx={{ width: 100 }}
                    InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
                </Box>
              );
            })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMetodoDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleGuardarMetodo}>Guardar</Button>
        </DialogActions>
      </Dialog>

      {/* ===== DIALOG: DESCUENTO ===== */}
      <Dialog open={descuentoDialogOpen} onClose={() => setDescuentoDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editandoDescuento ? 'Editar Descuento' : 'Nuevo Descuento'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField fullWidth label="Nombre" value={descuentoForm.nombre}
              onChange={e => setDescuentoForm({ ...descuentoForm, nombre: e.target.value })} />
            <TextField fullWidth label="Porcentaje" type="number" value={descuentoForm.porcentaje}
              onChange={e => setDescuentoForm({ ...descuentoForm, porcentaje: e.target.value })}
              InputProps={{ endAdornment: <Typography>%</Typography> }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDescuentoDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleGuardarDescuento}>Guardar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Configuracion;
