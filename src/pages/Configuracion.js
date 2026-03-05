/**
 * Página de Configuración - Planes, Adicionales, Descuentos, Empresa
 */

import React, { useState, useEffect } from 'react';
import {
  Container, Paper, Typography, Box, TextField, Button, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  Tabs, Tab, Grid, Switch, FormControlLabel, Divider,
  useMediaQuery, useTheme
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CategoryIcon from '@mui/icons-material/Category';
import ExtensionIcon from '@mui/icons-material/Extension';
import DiscountIcon from '@mui/icons-material/LocalOffer';
import BusinessIcon from '@mui/icons-material/Business';
import MenuIcon from '@mui/icons-material/Menu';
import {
  getConfig, saveConfig, savePlan, deletePlan, saveAdicional, deleteAdicional,
  saveDescuento, deleteDescuento, saveEmpresa, formatCurrency
} from '../services/storage';
import { useAuth } from '../contexts/AuthContext';

const COLORES_PLAN = [
  '#42A5F5', '#66BB6A', '#FFA726', '#AB47BC', '#EF5350',
  '#26C6DA', '#5C6BC0', '#8D6E63', '#EC407A', '#78909C'
];

const Configuracion = ({ onMenuToggle }) => {
  const { isAdmin } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [tab, setTab] = useState(0);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);

  // Dialogs
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editandoPlan, setEditandoPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    nombre: '', descripcion: '', precioMensual: '', precioAnual: '',
    color: '#42A5F5', activo: true, caracteristicas: ['']
  });

  const [adicionalDialogOpen, setAdicionalDialogOpen] = useState(false);
  const [editandoAdicional, setEditandoAdicional] = useState(null);
  const [adicionalForm, setAdicionalForm] = useState({
    nombre: '', precio: '', tipo: 'fijo', activo: true
  });

  const [descuentoDialogOpen, setDescuentoDialogOpen] = useState(false);
  const [editandoDescuento, setEditandoDescuento] = useState(null);
  const [descuentoForm, setDescuentoForm] = useState({
    nombre: '', porcentaje: '', activo: true
  });

  const cargarDatos = async () => {
    const cfg = await getConfig();
    setConfig(cfg);
  };

  useEffect(() => { cargarDatos(); }, []);

  const showSuccess = () => { setGuardado(true); setTimeout(() => setGuardado(false), 3000); };

  // ========== PLANES ==========
  const handleGuardarPlan = async () => {
    if (!planForm.nombre.trim()) { setError('El nombre del plan es requerido'); return; }
    if (!planForm.precioMensual) { setError('El precio mensual es requerido'); return; }

    const planData = {
      ...planForm,
      precioMensual: parseFloat(planForm.precioMensual),
      precioAnual: parseFloat(planForm.precioAnual) || parseFloat(planForm.precioMensual) * 10,
      caracteristicas: planForm.caracteristicas.filter(c => c.trim() !== '')
    };

    if (editandoPlan) {
      planData.id = editandoPlan.id;
    }

    const result = await savePlan(planData);
    if (!result.success) { setError('Error al guardar plan: ' + result.error); return; }

    await cargarDatos();
    setPlanDialogOpen(false);
    setEditandoPlan(null);
    resetPlanForm();
    showSuccess();
  };

  const handleEliminarPlan = async (id) => {
    if (!window.confirm('¿Eliminar este plan?')) return;
    await deletePlan(id);
    await cargarDatos();
  };

  const handleEditarPlan = (plan) => {
    setEditandoPlan(plan);
    setPlanForm({
      nombre: plan.nombre,
      descripcion: plan.descripcion || '',
      precioMensual: String(plan.precioMensual),
      precioAnual: String(plan.precioAnual),
      color: plan.color,
      activo: plan.activo,
      caracteristicas: plan.caracteristicas?.length > 0 ? [...plan.caracteristicas] : ['']
    });
    setPlanDialogOpen(true);
  };

  const handleNuevoPlan = () => {
    setEditandoPlan(null);
    resetPlanForm();
    setPlanDialogOpen(true);
  };

  const resetPlanForm = () => {
    setPlanForm({
      nombre: '', descripcion: '', precioMensual: '', precioAnual: '',
      color: COLORES_PLAN[(config?.planes?.length || 0) % COLORES_PLAN.length],
      activo: true, caracteristicas: ['']
    });
  };

  const addCaracteristica = () => {
    setPlanForm({ ...planForm, caracteristicas: [...planForm.caracteristicas, ''] });
  };

  const updateCaracteristica = (index, value) => {
    const newCarac = [...planForm.caracteristicas];
    newCarac[index] = value;
    setPlanForm({ ...planForm, caracteristicas: newCarac });
  };

  const removeCaracteristica = (index) => {
    const newCarac = planForm.caracteristicas.filter((_, i) => i !== index);
    setPlanForm({ ...planForm, caracteristicas: newCarac.length > 0 ? newCarac : [''] });
  };

  // ========== ADICIONALES ==========
  const handleGuardarAdicional = async () => {
    if (!adicionalForm.nombre.trim()) { setError('El nombre es requerido'); return; }
    if (!adicionalForm.precio) { setError('El precio es requerido'); return; }

    const data = { ...adicionalForm, precio: parseFloat(adicionalForm.precio) };
    if (editandoAdicional) data.id = editandoAdicional.id;

    const result = await saveAdicional(data);
    if (!result.success) { setError('Error al guardar adicional: ' + result.error); return; }

    await cargarDatos();
    setAdicionalDialogOpen(false);
    setEditandoAdicional(null);
    setAdicionalForm({ nombre: '', precio: '', tipo: 'fijo', activo: true });
    showSuccess();
  };

  const handleEliminarAdicional = async (id) => {
    if (!window.confirm('¿Eliminar este adicional?')) return;
    await deleteAdicional(id);
    await cargarDatos();
  };

  const handleEditarAdicional = (adicional) => {
    setEditandoAdicional(adicional);
    setAdicionalForm({
      nombre: adicional.nombre,
      precio: String(adicional.precio),
      tipo: adicional.tipo,
      activo: adicional.activo
    });
    setAdicionalDialogOpen(true);
  };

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

  const handleEditarDescuento = (descuento) => {
    setEditandoDescuento(descuento);
    setDescuentoForm({
      nombre: descuento.nombre,
      porcentaje: String(descuento.porcentaje),
      activo: descuento.activo
    });
    setDescuentoDialogOpen(true);
  };

  // ========== EMPRESA ==========
  const handleGuardarEmpresa = async () => {
    await saveEmpresa(config.empresa);
    showSuccess();
  };

  if (!config) return null;

  const readOnly = !isAdmin;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && (
            <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}>
              <MenuIcon />
            </IconButton>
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

        {/* Tabs */}
        <Paper sx={{ mb: 3 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant={isMobile ? 'scrollable' : 'standard'}
            scrollButtons={isMobile ? 'auto' : false}
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab icon={<CategoryIcon />} iconPosition="start" label={`Planes (${config.planes.length})`} />
            <Tab icon={<ExtensionIcon />} iconPosition="start" label={`Adicionales (${config.adicionales.length})`} />
            <Tab icon={<DiscountIcon />} iconPosition="start" label={`Descuentos (${config.descuentos.length})`} />
            <Tab icon={<BusinessIcon />} iconPosition="start" label="Empresa" />
          </Tabs>
        </Paper>

        {/* ===== TAB 0: PLANES ===== */}
        {tab === 0 && (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Planes de Suscripción</Typography>
              {isAdmin && (
                <Button variant="contained" startIcon={<AddIcon />} onClick={handleNuevoPlan}>
                  Nuevo Plan
                </Button>
              )}
            </Box>

            <Grid container spacing={2}>
              {config.planes.map(plan => (
                <Grid item xs={12} sm={6} lg={3} key={plan.id}>
                  <Paper sx={{
                    p: 2.5, height: '100%', display: 'flex', flexDirection: 'column',
                    borderTop: `4px solid ${plan.color}`,
                    opacity: plan.activo ? 1 : 0.6,
                    transition: 'all 0.2s', '&:hover': { boxShadow: 3 }
                  }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: plan.color }}>{plan.nombre}</Typography>
                        {!plan.activo && <Chip label="Inactivo" size="small" color="default" sx={{ mt: 0.5 }} />}
                      </Box>
                      {isAdmin && (
                        <Box>
                          <IconButton size="small" onClick={() => handleEditarPlan(plan)}><EditIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error" onClick={() => handleEliminarPlan(plan.id)}><DeleteIcon fontSize="small" /></IconButton>
                        </Box>
                      )}
                    </Box>

                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.8rem' }}>
                      {plan.descripcion}
                    </Typography>

                    <Box sx={{ mb: 1.5 }}>
                      <Typography variant="body2" color="text.secondary">Mensual:</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>{formatCurrency(plan.precioMensual)}</Typography>
                    </Box>
                    <Box sx={{ mb: 1.5 }}>
                      <Typography variant="body2" color="text.secondary">Anual:</Typography>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>{formatCurrency(plan.precioAnual)}</Typography>
                    </Box>

                    <Divider sx={{ my: 1 }} />

                    <Box sx={{ flex: 1 }}>
                      {plan.caracteristicas?.map((c, i) => (
                        <Typography key={i} variant="body2" sx={{ fontSize: '0.8rem', mb: 0.3 }}>
                          • {c}
                        </Typography>
                      ))}
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </>
        )}

        {/* ===== TAB 1: ADICIONALES ===== */}
        {tab === 1 && (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Servicios Adicionales</Typography>
              {isAdmin && (
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => {
                  setEditandoAdicional(null);
                  setAdicionalForm({ nombre: '', precio: '', tipo: 'fijo', activo: true });
                  setAdicionalDialogOpen(true);
                }}>
                  Nuevo Adicional
                </Button>
              )}
            </Box>

            <TableContainer component={Paper}>
              <Table size={isMobile ? 'small' : 'medium'}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Nombre</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} align="right">Precio</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Tipo</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Estado</TableCell>
                    {isAdmin && <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {config.adicionales.map(a => (
                    <TableRow key={a.id} hover>
                      <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{a.nombre}</Typography></TableCell>
                      <TableCell align="right"><Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(a.precio)}</Typography></TableCell>
                      <TableCell>
                        <Chip label={a.tipo === 'por_unidad' ? 'Por unidad' : 'Fijo'} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip label={a.activo ? 'Activo' : 'Inactivo'} size="small"
                          sx={{ bgcolor: a.activo ? '#E8F5E9' : '#F5F5F5', color: a.activo ? '#2E7D32' : '#757575' }} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="center">
                          <IconButton size="small" onClick={() => handleEditarAdicional(a)}><EditIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error" onClick={() => handleEliminarAdicional(a.id)}><DeleteIcon fontSize="small" /></IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {config.adicionales.length === 0 && (
                    <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No hay adicionales configurados</Typography>
                    </TableCell></TableRow>
                  )}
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
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => {
                  setEditandoDescuento(null);
                  setDescuentoForm({ nombre: '', porcentaje: '', activo: true });
                  setDescuentoDialogOpen(true);
                }}>
                  Nuevo Descuento
                </Button>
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
                          <IconButton size="small" onClick={() => handleEditarDescuento(d)}><EditIcon fontSize="small" /></IconButton>
                          <IconButton size="small" color="error" onClick={() => handleEliminarDescuento(d.id)}><DeleteIcon fontSize="small" /></IconButton>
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
          </>
        )}

        {/* ===== TAB 3: EMPRESA ===== */}
        {tab === 3 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Datos de la Empresa</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Estos datos se incluirán en los PDFs generados
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Nombre de la empresa" value={config.empresa?.nombre || ''}
                  onChange={e => setConfig({ ...config, empresa: { ...config.empresa, nombre: e.target.value } })}
                  disabled={readOnly} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="CUIT" value={config.empresa?.cuit || ''}
                  onChange={e => setConfig({ ...config, empresa: { ...config.empresa, cuit: e.target.value } })}
                  disabled={readOnly} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Dirección" value={config.empresa?.direccion || ''}
                  onChange={e => setConfig({ ...config, empresa: { ...config.empresa, direccion: e.target.value } })}
                  disabled={readOnly} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Teléfono" value={config.empresa?.telefono || ''}
                  onChange={e => setConfig({ ...config, empresa: { ...config.empresa, telefono: e.target.value } })}
                  disabled={readOnly} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Email" value={config.empresa?.email || ''}
                  onChange={e => setConfig({ ...config, empresa: { ...config.empresa, email: e.target.value } })}
                  disabled={readOnly} />
              </Grid>
            </Grid>
            {isAdmin && (
              <Box sx={{ mt: 3 }}>
                <Button variant="contained" onClick={handleGuardarEmpresa}>
                  Guardar Datos
                </Button>
              </Box>
            )}
          </Paper>
        )}
      </Container>

      {/* ===== DIALOG: PLAN ===== */}
      <Dialog open={planDialogOpen} onClose={() => setPlanDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editandoPlan ? 'Editar Plan' : 'Nuevo Plan'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Nombre del plan" value={planForm.nombre}
                  onChange={e => setPlanForm({ ...planForm, nombre: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Descripción" value={planForm.descripcion}
                  onChange={e => setPlanForm({ ...planForm, descripcion: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Precio Mensual" type="number" value={planForm.precioMensual}
                  onChange={e => setPlanForm({ ...planForm, precioMensual: e.target.value })} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Precio Anual" type="number" value={planForm.precioAnual}
                  onChange={e => setPlanForm({ ...planForm, precioAnual: e.target.value })}
                  helperText="Si se deja vacío, se calcula como mensual x 10" />
              </Grid>
            </Grid>

            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>Color</Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {COLORES_PLAN.map(c => (
                  <Box key={c} onClick={() => setPlanForm({ ...planForm, color: c })}
                    sx={{
                      width: 32, height: 32, borderRadius: '50%', bgcolor: c, cursor: 'pointer',
                      border: planForm.color === c ? '3px solid #212121' : '2px solid transparent',
                      transition: 'all 0.15s', '&:hover': { transform: 'scale(1.2)' }
                    }} />
                ))}
              </Box>
            </Box>

            <FormControlLabel
              control={<Switch checked={planForm.activo} onChange={e => setPlanForm({ ...planForm, activo: e.target.checked })} />}
              label="Plan activo"
            />

            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Características</Typography>
                <Button size="small" startIcon={<AddIcon />} onClick={addCaracteristica}>Agregar</Button>
              </Box>
              {planForm.caracteristicas.map((c, i) => (
                <Box key={i} sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField fullWidth size="small" value={c}
                    onChange={e => updateCaracteristica(i, e.target.value)}
                    placeholder={`Característica ${i + 1}`} />
                  <IconButton size="small" onClick={() => removeCaracteristica(i)} disabled={planForm.caracteristicas.length <= 1}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleGuardarPlan}>Guardar</Button>
        </DialogActions>
      </Dialog>

      {/* ===== DIALOG: ADICIONAL ===== */}
      <Dialog open={adicionalDialogOpen} onClose={() => setAdicionalDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editandoAdicional ? 'Editar Adicional' : 'Nuevo Adicional'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField fullWidth label="Nombre" value={adicionalForm.nombre}
              onChange={e => setAdicionalForm({ ...adicionalForm, nombre: e.target.value })} />
            <TextField fullWidth label="Precio" type="number" value={adicionalForm.precio}
              onChange={e => setAdicionalForm({ ...adicionalForm, precio: e.target.value })} />
            <TextField fullWidth select label="Tipo" value={adicionalForm.tipo}
              onChange={e => setAdicionalForm({ ...adicionalForm, tipo: e.target.value })}
              SelectProps={{ native: true }}>
              <option value="fijo">Precio fijo mensual</option>
              <option value="por_unidad">Precio por unidad</option>
            </TextField>
            <FormControlLabel
              control={<Switch checked={adicionalForm.activo} onChange={e => setAdicionalForm({ ...adicionalForm, activo: e.target.checked })} />}
              label="Activo"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdicionalDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleGuardarAdicional}>Guardar</Button>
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
            <FormControlLabel
              control={<Switch checked={descuentoForm.activo} onChange={e => setDescuentoForm({ ...descuentoForm, activo: e.target.checked })} />}
              label="Activo"
            />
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
