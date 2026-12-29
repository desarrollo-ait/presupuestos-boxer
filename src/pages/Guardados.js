/**
 * Página de Presupuestos Guardados (Historial)
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, TextField,
  InputAdornment, IconButton, Dialog, DialogContent,
  DialogActions, Alert, Grid, useMediaQuery, useTheme,
  Card, CardContent, CardActions, Collapse, Tabs, Tab,
  FormControl, InputLabel, Select, MenuItem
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
import LinkIcon from '@mui/icons-material/Link';
import { getPresupuestos, deletePresupuesto, formatARS, getConfig } from '../services/storage';
import { generarPDF, compartirPDFs } from '../services/pdfGenerator';
import LinkPDFDialog from '../components/LinkPDFDialog';
import { useAuth } from '../contexts/AuthContext';
import { useProducto } from '../contexts/ProductoContext';
import { productoDe } from '../config/productos';
import DetalleDuck from '../components/DetalleDuck';

const PERIODO_LABEL = { mensual: 'Mensual', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };

const Guardados = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const { producto, marca, esDuck } = useProducto();
  const [todos, setPresupuestos] = useState([]);
  const presupuestos = todos.filter(p => productoDe(p) === producto);
  const [dialogDetalle, setDialogDetalle] = useState(null);
  const [linkPresupuesto, setLinkPresupuesto] = useState(null);
  const [detalleTab, setDetalleTab] = useState(0);
  const [error, setError] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [cotizacion, setCotizacion] = useState(1200);

  // Filtros
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [filtroTelefono, setFiltroTelefono] = useState('');
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('');
  const [filtroVendedor, setFiltroVendedor] = useState('');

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
      empresa: cfg.empresa, numero: presupuesto.numero, createdAt: presupuesto.createdAt,
      cotizacionDolar: presupuesto.cotizacionDolar || cotizacion,
      cotizaciones: presupuesto.cotizaciones,
      garantia: cfg.garantia, validezDias: cfg.validezDias, planesConfig: cfg.planes
    };
  };

  const handleDescargarPDF = async (presupuesto) => {
    const data = await getPDFDataFromPresupuesto(presupuesto);
    await generarPDF(data);
  };

  const handleWhatsApp = async (p) => {
    const totalARS = formatARS(p.total, p.cotizacionDolar || cotizacion);
    const msg = `Hola ${p.cliente?.nombre || ''}, te envío el presupuesto #${p.numero} de *${p.plan?.nombre}*:\n\nTotal: *${totalARS}${esDuck ? ' + IVA' : ''}*\n\nSaludos, ${marca.firma}`;
    const data = await getPDFDataFromPresupuesto(p);
    const { shared } = await compartirPDFs(data, { mensajeTexto: msg, tituloShare: `Presupuesto #${p.numero}` });
    if (!shared) {
      let tel = (p.cliente?.telefono || '').replace(/\D/g, '');
      if (tel && !tel.startsWith('549')) tel = '549' + tel;
      const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank');
    }
  };

  const handleEmail = async (p) => {
    const totalARS = formatARS(p.total, p.cotizacionDolar || cotizacion);
    const subject = `Presupuesto #${p.numero} - ${p.plan?.nombre} - ${marca.firma}`;
    const body = `Hola ${p.cliente?.nombre || ''},\n\nTe envío el presupuesto #${p.numero} (${p.plan?.nombre}):\n\nTotal: ${totalARS}${esDuck ? ' + IVA' : ''}\n\nSaludos,\n${marca.firma}`;
    const data = await getPDFDataFromPresupuesto(p);
    const { shared } = await compartirPDFs(data, { mensajeTexto: body, tituloShare: subject });
    if (!shared) {
      window.open(`mailto:${p.cliente?.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    }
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
    if (filtroVendedor && (p.creadoPor || '') !== filtroVendedor) return false;
    return true;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const limpiarFiltros = () => {
    setFiltroCliente(''); setFiltroEmpresa(''); setFiltroTelefono(''); setFiltroFechaDesde(''); setFiltroFechaHasta(''); setFiltroVendedor('');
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
              sx={{ color: showFilters ? marca.acento : '#757575' }}>
              Filtros {showFilters ? '▲' : '▼'}
            </Button>
            {(filtroCliente || filtroEmpresa || filtroTelefono || filtroFechaDesde || filtroFechaHasta || filtroVendedor) && (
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
              {isAdmin && (
                <Grid item xs={12} sm={6} md={2}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Vendedor</InputLabel>
                    <Select value={filtroVendedor} label="Vendedor" onChange={e => setFiltroVendedor(e.target.value)}>
                      <MenuItem value="">Todos</MenuItem>
                      {[...new Set(presupuestos.map(p => p.creadoPor).filter(Boolean))].sort().map(v => (
                        <MenuItem key={v} value={v}>{v}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}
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
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.3 }}>
                      {(p.cotizaciones && p.cotizaciones.length > 0
                        ? [...new Set(p.cotizaciones.map(c => c.plan?.nombre).filter(Boolean))]
                        : [p.plan?.nombre].filter(Boolean)
                      ).map(name => (
                        <Chip key={name} label={name} size="small" sx={{ bgcolor: marca.acentoSuave, color: marca.acento, fontWeight: 500 }} />
                      ))}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">{PERIODO_LABEL[p.plan?.periodo] || 'Mensual'}</Typography>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: marca.acento }}>{formatARS(p.total, p.cotizacionDolar || cotizacion)}</Typography>
                    </Box>
                  </Box>
                </CardContent>
                <CardActions sx={{ pt: 0, flexWrap: 'wrap' }}>
                  <Button size="small" startIcon={<VisibilityIcon />} onClick={() => setDialogDetalle(p)}>Ver</Button>
                  <Button size="small" startIcon={<PictureAsPdfIcon />} onClick={() => handleDescargarPDF(p)}>PDF</Button>
                  <IconButton size="small" onClick={() => handleWhatsApp(p)} sx={{ color: '#25D366' }}><WhatsAppIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => handleEmail(p)} sx={{ color: '#1976d2' }}><EmailIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => setLinkPresupuesto(p)} title="Link para ver"><LinkIcon fontSize="small" /></IconButton>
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
                    <TableCell>
                      {(p.cotizaciones && p.cotizaciones.length > 0
                        ? [...new Set(p.cotizaciones.map(c => c.plan?.nombre).filter(Boolean))]
                        : [p.plan?.nombre].filter(Boolean)
                      ).map(name => (
                        <Chip key={name} label={name} size="small" sx={{ bgcolor: marca.acentoSuave, color: marca.acento, fontWeight: 500, mr: 0.3 }} />
                      ))}
                    </TableCell>
                    <TableCell><Chip label={PERIODO_LABEL[p.plan?.periodo] || 'Mensual'} size="small" variant="outlined" /></TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatARS(p.total, p.cotizacionDolar || cotizacion)}</Typography>
                    </TableCell>
                    <TableCell><Typography variant="body2">{p.creadoPor || '-'}</Typography></TableCell>
                    <TableCell align="center">
                      <IconButton size="small" onClick={() => setDialogDetalle(p)} title="Ver detalle"><VisibilityIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleDescargarPDF(p)} title="PDF"><PictureAsPdfIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleWhatsApp(p)} title="WhatsApp" sx={{ color: '#25D366' }}><WhatsAppIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleEmail(p)} title="Email" sx={{ color: '#1976d2' }}><EmailIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => setLinkPresupuesto(p)} title="Link para ver"><LinkIcon fontSize="small" /></IconButton>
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
                Total: {formatARS(presupuestosFiltrados.reduce((acc, p) => acc + (p.total || 0), 0), esDuck ? 1 : cotizacion)}{esDuck && ' + IVA'}
              </Typography>
            </Box>
          </Paper>
        )}
      </Container>

      {/* Dialog Detalle — Tabs per plan */}
      <Dialog open={!!dialogDetalle} onClose={() => { setDialogDetalle(null); setDetalleTab(0); }} maxWidth="md" fullWidth
        PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}>
        {dialogDetalle && (() => {
          const d = dialogDetalle;
          if (productoDe(d) === 'duck') {
            return (
              <DetalleDuck presupuesto={d} onClose={() => setDialogDetalle(null)} acciones={<>
                <IconButton size="small" color="inherit" onClick={() => handleDescargarPDF(d)} title="PDF"><PictureAsPdfIcon fontSize="small" /></IconButton>
                <IconButton size="small" color="inherit" onClick={() => handleWhatsApp(d)} title="WhatsApp"><WhatsAppIcon fontSize="small" /></IconButton>
                <IconButton size="small" color="inherit" onClick={() => handleEmail(d)} title="Email"><EmailIcon fontSize="small" /></IconButton>
                <IconButton size="small" color="inherit" onClick={() => setLinkPresupuesto(d)} title="Link para ver"><LinkIcon fontSize="small" /></IconButton>
              </>} />
            );
          }
          const cDolar = d.cotizacionDolar || cotizacion;
          const cotizacionesArr = d.cotizaciones || [];
          // Build all options from cotizaciones; fallback to main plan
          const opciones = [];
          if (cotizacionesArr.length > 0) {
            cotizacionesArr.forEach(c => opciones.push({ plan: c.plan, periodo: c.periodo, periodoLabel: c.periodoLabel, modulos: c.modulos || [], metodosPago: c.metodosPago || [], total: c.total, descuento: c.descuento }));
          } else if (d.plan) {
            const modulos = d.adicionales || d.modulos || [];
            const metodos = d.metodosPago || (d.metodoPago ? [d.metodoPago] : []);
            opciones.push({ plan: d.plan, periodo: d.plan?.periodo, modulos, metodosPago: metodos, total: d.total, descuento: d.descuento, descuentoMonto: d.descuentoMonto, subtotal: d.subtotal });
          }
          const fmtUSD = (v) => 'USD ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
          const safeTab = Math.min(detalleTab, opciones.length - 1);
          const currentOpt = opciones[safeTab] || opciones[0];
          const pLabel = currentOpt?.periodoLabel || PERIODO_LABEL[currentOpt?.periodo] || 'Mensual';
          const optModulos = currentOpt?.modulos || [];
          const optMetodos = currentOpt?.metodosPago || [];
          return (
            <>
              {/* Header bar */}
              <Box sx={{ px: 3, py: 2, bgcolor: '#18181b', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.2 }}>
                    Presupuesto #{d.numero}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>
                    {formatDate(d.createdAt)} · {d.creadoPor || 'Sistema'}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <IconButton size="small" onClick={() => handleDescargarPDF(d)} sx={{ color: '#fff' }} title="PDF"><PictureAsPdfIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => handleWhatsApp(d)} sx={{ color: '#25D366' }} title="WhatsApp"><WhatsAppIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => handleEmail(d)} sx={{ color: '#90caf9' }} title="Email"><EmailIcon fontSize="small" /></IconButton>
                  <IconButton size="small" onClick={() => setLinkPresupuesto(d)} sx={{ color: '#fff' }} title="Link para ver"><LinkIcon fontSize="small" /></IconButton>
                </Box>
              </Box>

              {/* Cliente strip */}
              <Box sx={{ px: 3, py: 1.5, bgcolor: '#f8f9fa', borderBottom: '1px solid #eee', display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                {d.cliente?.nombre && (
                  <Box>
                    <Typography variant="caption" sx={{ color: '#999', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Cliente</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{d.cliente.nombre}</Typography>
                  </Box>
                )}
                {d.cliente?.empresa && (
                  <Box>
                    <Typography variant="caption" sx={{ color: '#999', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Empresa</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{d.cliente.empresa}</Typography>
                  </Box>
                )}
                {d.cliente?.telefono && (
                  <Box>
                    <Typography variant="caption" sx={{ color: '#999', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Teléfono</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{d.cliente.telefono}</Typography>
                  </Box>
                )}
                {d.cliente?.email && (
                  <Box>
                    <Typography variant="caption" sx={{ color: '#999', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{d.cliente.email}</Typography>
                  </Box>
                )}
              </Box>

              {/* Tabs per cotización */}
              {opciones.length > 1 && (
                <Tabs value={safeTab} onChange={(_, v) => setDetalleTab(v)} variant="scrollable" scrollButtons="auto"
                  sx={{ px: 2, borderBottom: '1px solid #eee', '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: '0.82rem', minHeight: 42 } }}>
                  {opciones.map((opt, idx) => (
                    <Tab key={idx} label={`${opt.plan?.nombre || 'Plan'} — ${opt.periodoLabel || PERIODO_LABEL[opt.periodo] || 'Mensual'}`} />
                  ))}
                </Tabs>
              )}

              <DialogContent sx={{ p: 0 }}>
                {currentOpt && (
                  <Box sx={{ px: 3, py: 2 }}>
                    {/* Plan header */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: marca.acento, fontSize: '1rem' }}>
                          {currentOpt.plan?.nombre}
                        </Typography>
                        <Chip label={pLabel} size="small" variant="outlined" sx={{ mt: 0.3 }} />
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="h5" sx={{ fontWeight: 800, color: marca.acento }}>{formatARS(currentOpt.total, cDolar)}</Typography>
                        <Typography variant="caption" sx={{ color: '#999' }}>{fmtUSD(currentOpt.total)}</Typography>
                      </Box>
                    </Box>

                    {/* Descuento */}
                    {currentOpt.descuento && currentOpt.descuento.porcentaje > 0 && (
                      <Alert severity="success" sx={{ mb: 1.5, py: 0, '& .MuiAlert-message': { fontSize: '0.8rem' } }}>
                        Descuento: {currentOpt.descuento.nombre} (-{currentOpt.descuento.porcentaje}%)
                      </Alert>
                    )}

                    {/* Módulos table with ARS + USD */}
                    {optModulos.length > 0 && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="caption" sx={{ color: '#999', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.7rem', letterSpacing: '0.05em', mb: 0.5, display: 'block' }}>
                          Módulos incluidos
                        </Typography>
                        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1 }}>
                          <Table size="small" sx={{ '& td, & th': { py: 0.6, px: 1.5 } }}>
                            <TableHead>
                              <TableRow sx={{ bgcolor: '#fafafa' }}>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Módulo</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Precio (ARS)</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Precio (USD)</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Pond. Simulada %</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {optModulos.map((m, mi) => (
                                <TableRow key={mi} sx={{ '&:nth-of-type(even)': { bgcolor: '#fafafa' } }}>
                                  <TableCell sx={{ fontSize: '0.82rem', fontWeight: 500 }}>{m.nombre}</TableCell>
                                  <TableCell align="right">
                                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', color: marca.acento }}>
                                      {formatARS(m.precio, cDolar)}
                                    </Typography>
                                  </TableCell>
                                  <TableCell align="right">
                                    <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#888' }}>
                                      {fmtUSD(m.precio)}
                                    </Typography>
                                  </TableCell>
                                  <TableCell align="right">
                                    <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#555' }}>
                                      {m.ponderacionSimulada ? `${m.ponderacionSimulada}%` : '—'}
                                    </Typography>
                                  </TableCell>
                                </TableRow>
                              ))}
                              <TableRow sx={{ bgcolor: '#f0f4ff' }}>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.82rem', borderTop: '2px solid #ddd' }}>Subtotal</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.85rem', color: marca.acento, borderTop: '2px solid #ddd' }}>
                                  {formatARS(optModulos.reduce((acc, m) => acc + (m.precio || 0), 0), cDolar)}
                                </TableCell>
                                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', color: '#888', borderTop: '2px solid #ddd' }}>
                                  {fmtUSD(optModulos.reduce((acc, m) => acc + (m.precio || 0), 0))}
                                </TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.82rem', color: '#555', borderTop: '2px solid #ddd' }}>
                                  {optModulos.reduce((acc, m) => acc + (m.ponderacionSimulada || 0), 0).toFixed(1)}%
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Box>
                    )}

                    {/* Formas de pago table */}
                    {optMetodos.length > 0 && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="caption" sx={{ color: '#999', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.7rem', letterSpacing: '0.05em', mb: 0.5, display: 'block' }}>
                          Formas de inversión
                        </Typography>
                        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1 }}>
                          <Table size="small" sx={{ '& td, & th': { py: 0.6, px: 1.5 } }}>
                            <TableHead>
                              <TableRow sx={{ bgcolor: '#fafafa' }}>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Forma de Pago</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Total (ARS)</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Total (USD)</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Cuota</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Recargo / Descuento</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {optMetodos.map((mp, mi) => {
                                const mpTotal = mp.total || currentOpt.total || 0;
                                const pct = mp.porcentaje || 0;
                                const cuotasMatch = mp.nombre.match(/(\d+)\s*cuota/i);
                                const numCuotas = mp.cuotas != null && mp.cuotas > 0 ? mp.cuotas : (cuotasMatch ? parseInt(cuotasMatch[1]) : 0);
                                const valorCuota = numCuotas > 0 ? mpTotal / numCuotas : 0;
                                return (
                                  <TableRow key={mi} sx={{ '&:nth-of-type(even)': { bgcolor: '#fafafa' } }}>
                                    <TableCell sx={{ fontSize: '0.82rem', fontWeight: 500 }}>{mp.nombre}</TableCell>
                                    <TableCell align="right">
                                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem', color: marca.acento }}>
                                        {formatARS(mpTotal, cDolar)}
                                      </Typography>
                                    </TableCell>
                                    <TableCell align="right">
                                      <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#888' }}>
                                        {fmtUSD(mpTotal)}
                                      </Typography>
                                    </TableCell>
                                    <TableCell align="right">
                                      {numCuotas > 0 ? (
                                        <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#555' }}>
                                          {numCuotas}x {formatARS(valorCuota, cDolar)}
                                        </Typography>
                                      ) : (
                                        <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#ccc' }}>—</Typography>
                                      )}
                                    </TableCell>
                                    <TableCell align="right">
                                      {pct !== 0 ? (
                                        <Chip label={`${pct > 0 ? '+' : ''}${pct}%`} size="small"
                                          sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700,
                                            bgcolor: pct < 0 ? '#e8f5e9' : '#fff3e0',
                                            color: pct < 0 ? '#2E7D32' : '#E65100' }} />
                                      ) : (
                                        <Typography variant="body2" sx={{ fontSize: '0.78rem', color: '#ccc' }}>—</Typography>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Box>
                    )}

                    {/* Option total when no payment methods */}
                    {optMetodos.length === 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid #eee' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>Total</Typography>
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="body1" sx={{ fontWeight: 700, color: marca.acento }}>{formatARS(currentOpt.total, cDolar)}</Typography>
                          <Typography variant="caption" sx={{ color: '#999' }}>{fmtUSD(currentOpt.total)}</Typography>
                        </Box>
                      </Box>
                    )}

                    {/* Notes */}
                    {d.cliente?.notas && (
                      <Box sx={{ mt: 1, p: 1.5, bgcolor: '#fffde7', borderRadius: 1, border: '1px solid #fff9c4' }}>
                        <Typography variant="caption" sx={{ color: '#999', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.65rem' }}>Notas</Typography>
                        <Typography variant="body2" sx={{ mt: 0.3, fontSize: '0.82rem' }}>{d.cliente.notas}</Typography>
                      </Box>
                    )}

                    {/* Footer meta */}
                    <Box sx={{ mt: 1.5, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                      {d.cotizacionDolar && (
                        <Typography variant="caption" sx={{ color: '#bbb' }}>Cotización: ${d.cotizacionDolar} ARS/USD</Typography>
                      )}
                    </Box>
                  </Box>
                )}
              </DialogContent>

              <DialogActions sx={{ px: 3, py: 1.5, borderTop: '1px solid #eee' }}>
                <Button onClick={() => { setDialogDetalle(null); setDetalleTab(0); }} variant="outlined" size="small" sx={{ ml: 'auto', textTransform: 'none' }}>Cerrar</Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>
      <LinkPDFDialog open={!!linkPresupuesto} getData={() => getPDFDataFromPresupuesto(linkPresupuesto)}
        onClose={() => setLinkPresupuesto(null)} />
    </Box>
  );
};

export default Guardados;
