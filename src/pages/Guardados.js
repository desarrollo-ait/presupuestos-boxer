/**
 * Página de Presupuestos Guardados (Historial)
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, TextField,
  InputAdornment, IconButton, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, Grid, Divider, useMediaQuery, useTheme,
  Card, CardContent, CardActions, Collapse
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import AddIcon from '@mui/icons-material/Add';
import MenuIcon from '@mui/icons-material/Menu';
import FilterListIcon from '@mui/icons-material/FilterList';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import { getPresupuestos, deletePresupuesto, formatCurrency, formatARS, getConfig } from '../services/storage';
import { generarPDF } from '../services/pdfGenerator';
import { useAuth } from '../contexts/AuthContext';

const PERIODO_LABEL = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };

const Guardados = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [presupuestos, setPresupuestos] = useState([]);
  const [dialogDetalle, setDialogDetalle] = useState(null);
  const [error, setError] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [cotizacion, setCotizacion] = useState(1200);

  // Filtros
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [filtroTelefono, setFiltroTelefono] = useState('');
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('');

  const cargarDatos = async () => {
    const [data, cfg] = await Promise.all([getPresupuestos(), getConfig()]);
    data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    setCotizacion(cfg.cotizacionDolar || 1200);
    // Vendedores solo ven sus propios presupuestos
    if (!isAdmin && user) {
      setPresupuestos(data.filter(p => p.creadoPor === user.nombre || p.creadoPorId === user.id));
    } else {
      setPresupuestos(data);
    }
  };

  useEffect(() => {
    cargarDatos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar este presupuesto?')) return;
    const result = await deletePresupuesto(id);
    if (result.success) { cargarDatos(); } else { setError('Error al eliminar: ' + result.error); }
  };

  const getPDFDataFromPresupuesto = async (presupuesto) => {
    const cfg = await getConfig();
    return {
      plan: presupuesto.plan, periodo: presupuesto.plan?.periodo,
      adicionales: presupuesto.adicionales || presupuesto.modulos || [],
      descuento: presupuesto.descuento, cliente: presupuesto.cliente,
      metodosPago: presupuesto.metodosPago || (presupuesto.metodoPago ? [presupuesto.metodoPago] : []),
      metodoPago: presupuesto.metodoPago,
      calculos: { precioPlan: presupuesto.subtotal, subtotal: presupuesto.subtotal, descuento: presupuesto.descuentoMonto, total: presupuesto.total },
      empresa: cfg.empresa, numero: presupuesto.numero,
      cotizacionDolar: presupuesto.cotizacionDolar || cotizacion,
      cotizaciones: presupuesto.cotizaciones
    };
  };

  const handleDescargarPDF = async (presupuesto) => {
    const data = await getPDFDataFromPresupuesto(presupuesto);
    await generarPDF(data);
  };

  const handleWhatsApp = async (p) => {
    const totalARS = formatARS(p.total, p.cotizacionDolar || cotizacion);
    const msg = `Hola ${p.cliente?.nombre || ''}, te envío el presupuesto #${p.numero} de *${p.plan?.nombre}*:\n\nTotal: *${formatCurrency(p.total)}* (${totalARS})\n\nSaludos, Boxer Gestión`;
    // Descargar PDF primero
    const data = await getPDFDataFromPresupuesto(p);
    await generarPDF(data);
    // Abrir WhatsApp con mensaje
    let tel = (p.cliente?.telefono || '').replace(/\D/g, '');
    if (tel && !tel.startsWith('549')) tel = '549' + tel;
    const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const handleEmail = async (p) => {
    const totalARS = formatARS(p.total, p.cotizacionDolar || cotizacion);
    const subject = `Presupuesto #${p.numero} - ${p.plan?.nombre} - Boxer Gestión`;
    const body = `Hola ${p.cliente?.nombre || ''},\n\nTe envío el presupuesto #${p.numero} (${p.plan?.nombre}):\n\nTotal: ${formatCurrency(p.total)} (${totalARS})\n\nSaludos,\nBoxer Gestión`;
    // Descargar PDF primero
    const data = await getPDFDataFromPresupuesto(p);
    await generarPDF(data);
    // Abrir cliente de email
    window.open(`mailto:${p.cliente?.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  // Aplicar filtros
  const presupuestosFiltrados = presupuestos.filter(p => {
    if (filtroCliente && !p.cliente?.nombre?.toLowerCase().includes(filtroCliente.toLowerCase())) return false;
    if (filtroEmpresa && !p.cliente?.empresa?.toLowerCase().includes(filtroEmpresa.toLowerCase())) return false;
    if (filtroTelefono && !p.cliente?.telefono?.includes(filtroTelefono)) return false;
    if (filtroFechaDesde) {
      const d = new Date(p.createdAt);
      if (d < new Date(filtroFechaDesde)) return false;
    }
    if (filtroFechaHasta) {
      const d = new Date(p.createdAt);
      const hasta = new Date(filtroFechaHasta);
      hasta.setHours(23, 59, 59, 999);
      if (d > hasta) return false;
    }
    return true;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const limpiarFiltros = () => {
    setFiltroCliente(''); setFiltroEmpresa(''); setFiltroTelefono(''); setFiltroFechaDesde(''); setFiltroFechaHasta('');
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        {/* Header */}
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && (
            <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}><MenuIcon /></IconButton>
          )}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem', fontWeight: 500 }}>
              HISTORIAL
            </Typography>
            <Typography variant="h4" component="h1" sx={{ color: '#212121', fontWeight: 700, mt: 0.5, fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
              Presupuestos Guardados
            </Typography>
            {!isAdmin && user && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Mostrando solo tus presupuestos ({user.nombre})
              </Typography>
            )}
          </Box>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/')} sx={{ mt: { xs: 0.5, md: 1 } }}>
            {isMobile ? 'Nuevo' : 'Nuevo Presupuesto'}
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        {/* Filtros */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: showFilters ? 2 : 0 }}>
            <Button size="small" startIcon={<FilterListIcon />} onClick={() => setShowFilters(!showFilters)}
              sx={{ color: showFilters ? '#0066CC' : '#757575' }}>
              Filtros {showFilters ? '▲' : '▼'}
            </Button>
            {(filtroCliente || filtroEmpresa || filtroTelefono || filtroFechaDesde || filtroFechaHasta) && (
              <Button size="small" onClick={limpiarFiltros} sx={{ color: '#d32f2f' }}>Limpiar filtros</Button>
            )}
          </Box>
          <Collapse in={showFilters}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField fullWidth size="small" label="Cliente" value={filtroCliente}
                  onChange={e => setFiltroCliente(e.target.value)}
                  InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: '#9e9e9e' }} /></InputAdornment> }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField fullWidth size="small" label="Empresa" value={filtroEmpresa}
                  onChange={e => setFiltroEmpresa(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField fullWidth size="small" label="Teléfono" value={filtroTelefono}
                  onChange={e => setFiltroTelefono(e.target.value)} />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <TextField fullWidth size="small" label="Desde" type="date" value={filtroFechaDesde}
                  onChange={e => setFiltroFechaDesde(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <TextField fullWidth size="small" label="Hasta" type="date" value={filtroFechaHasta}
                  onChange={e => setFiltroFechaHasta(e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
            </Grid>
          </Collapse>
        </Paper>

        {/* Tabla / Cards */}
        {presupuestosFiltrados.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
              {presupuestos.length === 0 ? 'No hay presupuestos guardados' : 'No se encontraron resultados'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {presupuestos.length === 0 ? 'Creá tu primer presupuesto para comenzar' : 'Probá con otros filtros'}
            </Typography>
            {presupuestos.length === 0 && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/')}>Crear Presupuesto</Button>
            )}
          </Paper>
        ) : isMobile ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {presupuestosFiltrados.map((p) => (
              <Card key={p.id}>
                <CardContent sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Box>
                      <Typography variant="body2" color="text.secondary">#{p.numero} - {formatDate(p.createdAt)}</Typography>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>{p.cliente?.nombre || 'Sin cliente'}</Typography>
                      {p.cliente?.empresa && <Typography variant="caption" color="text.secondary">{p.cliente.empresa}</Typography>}
                    </Box>
                    <Chip label={p.plan?.nombre} size="small" sx={{ bgcolor: '#E3F2FD', color: '#0066CC', fontWeight: 500 }} />
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">{PERIODO_LABEL[p.plan?.periodo] || 'Mensual'}</Typography>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(p.total, p.cotizacionDolar || cotizacion)}</Typography>
                      <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatCurrency(p.total)}</Typography>
                    </Box>
                  </Box>
                </CardContent>
                <CardActions sx={{ pt: 0, flexWrap: 'wrap' }}>
                  <Button size="small" startIcon={<VisibilityIcon />} onClick={() => setDialogDetalle(p)}>Ver</Button>
                  <Button size="small" startIcon={<PictureAsPdfIcon />} onClick={() => handleDescargarPDF(p)}>PDF</Button>
                  <IconButton size="small" onClick={() => handleWhatsApp(p)} sx={{ color: '#25D366' }}><WhatsAppIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => handleEmail(p)} sx={{ color: '#1976d2' }}><EmailIcon fontSize="small" /></IconButton>
                  <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => handleEliminar(p.id)} sx={{ ml: 'auto' }}>Eliminar</Button>
                </CardActions>
              </Card>
            ))}
          </Box>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>#</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Fecha</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Cliente</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Plan</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Período</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="right">Total</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Vendedor</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {presupuestosFiltrados.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.numero}</Typography></TableCell>
                    <TableCell>{formatDate(p.createdAt)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>{p.cliente?.nombre || '-'}</Typography>
                      {p.cliente?.empresa && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{p.cliente.empresa}</Typography>}
                      {p.cliente?.telefono && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{p.cliente.telefono}</Typography>}
                    </TableCell>
                    <TableCell><Chip label={p.plan?.nombre} size="small" sx={{ bgcolor: '#E3F2FD', color: '#0066CC', fontWeight: 500 }} /></TableCell>
                    <TableCell><Chip label={PERIODO_LABEL[p.plan?.periodo] || 'Mensual'} size="small" variant="outlined" /></TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatARS(p.total, p.cotizacionDolar || cotizacion)}</Typography>
                      <Typography variant="caption" sx={{ color: '#9e9e9e', display: 'block' }}>{formatCurrency(p.total)}</Typography>
                    </TableCell>
                    <TableCell><Typography variant="body2">{p.creadoPor || '-'}</Typography></TableCell>
                    <TableCell align="center">
                      <IconButton size="small" onClick={() => setDialogDetalle(p)} title="Ver detalle"><VisibilityIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleDescargarPDF(p)} title="PDF"><PictureAsPdfIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleWhatsApp(p)} title="WhatsApp" sx={{ color: '#25D366' }}><WhatsAppIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleEmail(p)} title="Email" sx={{ color: '#1976d2' }}><EmailIcon fontSize="small" /></IconButton>
                      <IconButton size="small" color="error" onClick={() => handleEliminar(p.id)} title="Eliminar"><DeleteIcon fontSize="small" /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {/* Resumen */}
        {presupuestosFiltrados.length > 0 && (
          <Paper sx={{ p: 2, mt: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {presupuestosFiltrados.length} presupuesto{presupuestosFiltrados.length !== 1 ? 's' : ''}
            </Typography>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                Total: {formatARS(presupuestosFiltrados.reduce((acc, p) => acc + (p.total || 0), 0), cotizacion)}
              </Typography>
              <Typography variant="caption" sx={{ color: '#9e9e9e' }}>
                {formatCurrency(presupuestosFiltrados.reduce((acc, p) => acc + (p.total || 0), 0))}
              </Typography>
            </Box>
          </Paper>
        )}
      </Container>

      {/* Dialog Detalle */}
      <Dialog open={!!dialogDetalle} onClose={() => setDialogDetalle(null)} maxWidth="md" fullWidth>
        {dialogDetalle && (
          <>
            <DialogTitle>
              Presupuesto #{dialogDetalle.numero}
              <Typography variant="body2" color="text.secondary">{formatDate(dialogDetalle.createdAt)}</Typography>
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Plan</Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Box>
                        <Typography variant="body1" sx={{ fontWeight: 600 }}>{dialogDetalle.plan?.nombre}</Typography>
                        <Chip label={PERIODO_LABEL[dialogDetalle.plan?.periodo] || 'Mensual'} size="small" sx={{ mt: 0.5 }} />
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatARS(dialogDetalle.subtotal || 0, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>
                        <Typography variant="caption" sx={{ color: '#9e9e9e' }}>{formatCurrency(dialogDetalle.subtotal || 0)}</Typography>
                      </Box>
                    </Box>
                  </Box>
                  <Divider sx={{ my: 2 }} />

                  {(dialogDetalle.adicionales || dialogDetalle.modulos || []).length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Módulos</Typography>
                      {(dialogDetalle.adicionales || dialogDetalle.modulos || []).map((a, idx) => (
                        <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="body2">{a.nombre}</Typography>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="body2" sx={{ fontWeight: 500 }}>{formatARS(a.precio || a.subtotal || 0, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>
                            <Typography variant="caption" sx={{ color: '#9e9e9e', display: 'block', fontSize: '0.65rem' }}>{formatCurrency(a.precio || a.subtotal || 0)}</Typography>
                          </Box>
                        </Box>
                      ))}
                      <Divider sx={{ my: 2 }} />
                    </Box>
                  )}

                  {dialogDetalle.descuento && (
                    <Box sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="error">Descuento: {dialogDetalle.descuento.nombre} ({dialogDetalle.descuento.porcentaje}%)</Typography>
                        <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>-{formatARS(dialogDetalle.descuentoMonto, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>
                      </Box>
                      <Divider sx={{ my: 2 }} />
                    </Box>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(dialogDetalle.total, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>
                      <Typography variant="body2" sx={{ color: '#9e9e9e' }}>{formatCurrency(dialogDetalle.total)}</Typography>
                    </Box>
                  </Box>
                </Grid>

                <Grid item xs={12} md={4}>
                  <Paper sx={{ p: 2, bgcolor: '#FAFAFA', mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1.5 }}>Cliente</Typography>
                    {dialogDetalle.cliente?.nombre && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Nombre:</strong> {dialogDetalle.cliente.nombre}</Typography>}
                    {dialogDetalle.cliente?.empresa && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Empresa:</strong> {dialogDetalle.cliente.empresa}</Typography>}
                    {dialogDetalle.cliente?.email && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Email:</strong> {dialogDetalle.cliente.email}</Typography>}
                    {dialogDetalle.cliente?.telefono && <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Teléfono:</strong> {dialogDetalle.cliente.telefono}</Typography>}
                    {dialogDetalle.cliente?.notas && <Typography variant="body2" sx={{ mt: 1 }}><strong>Notas:</strong> {dialogDetalle.cliente.notas}</Typography>}
                  </Paper>
                  {(dialogDetalle.metodosPago?.length > 0 || dialogDetalle.metodoPago) && (
                    <Paper sx={{ p: 2, bgcolor: '#FAFAFA', mb: 2 }}>
                      <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Formas de Pago</Typography>
                      {(dialogDetalle.metodosPago || [dialogDetalle.metodoPago].filter(Boolean)).map((mp, i) => (
                        <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.3 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{mp.nombre}</Typography>
                          {mp.total && <Typography variant="body2" sx={{ fontWeight: 600, color: '#0066CC' }}>{formatARS(mp.total, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>}
                        </Box>
                      ))}
                    </Paper>
                  )}
                  {dialogDetalle.cotizaciones?.length > 0 && (
                    <Paper sx={{ p: 2, bgcolor: '#FAFAFA', mb: 2 }}>
                      <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>Cotizaciones ({dialogDetalle.cotizaciones.length})</Typography>
                      {dialogDetalle.cotizaciones.map((c, i) => (
                        <Box key={i} sx={{ mb: 0.5, pb: 0.5, borderBottom: '1px solid #eee' }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{c.plan.nombre} — {c.periodoLabel}</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0066CC' }}>{formatARS(c.total, dialogDetalle.cotizacionDolar || cotizacion)}</Typography>
                          </Box>
                        </Box>
                      ))}
                    </Paper>
                  )}
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    Vendedor: {dialogDetalle.creadoPor || '-'}
                  </Typography>
                  {dialogDetalle.cotizacionDolar && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Cotización: ${dialogDetalle.cotizacionDolar} ARS/USD
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button onClick={() => handleDescargarPDF(dialogDetalle)} startIcon={<PictureAsPdfIcon />}>PDF</Button>
              <Button onClick={() => handleWhatsApp(dialogDetalle)} startIcon={<WhatsAppIcon />} sx={{ color: '#25D366' }}>WhatsApp</Button>
              <Button onClick={() => handleEmail(dialogDetalle)} startIcon={<EmailIcon />} sx={{ color: '#1976d2' }}>Email</Button>
              <Button onClick={() => setDialogDetalle(null)} sx={{ ml: 'auto' }}>Cerrar</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default Guardados;
