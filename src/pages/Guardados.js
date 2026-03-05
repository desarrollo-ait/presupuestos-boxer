/**
 * Página de Presupuestos Guardados
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, TextField,
  InputAdornment, IconButton, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, Grid, Divider, useMediaQuery, useTheme,
  Card, CardContent, CardActions
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import AddIcon from '@mui/icons-material/Add';
import MenuIcon from '@mui/icons-material/Menu';
import { getPresupuestos, deletePresupuesto, formatCurrency, getConfig } from '../services/storage';
import { generarPDF } from '../services/pdfGenerator';

const Guardados = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [presupuestos, setPresupuestos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [dialogDetalle, setDialogDetalle] = useState(null);
  const [error, setError] = useState(null);

  const cargarDatos = async () => {
    const data = await getPresupuestos();
    // Ordenar por fecha de creación descendente
    data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    setPresupuestos(data);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar este presupuesto?')) return;
    const result = await deletePresupuesto(id);
    if (result.success) {
      cargarDatos();
    } else {
      setError('Error al eliminar: ' + result.error);
    }
  };

  const handleDescargarPDF = async (presupuesto) => {
    const config = await getConfig();
    generarPDF({
      plan: presupuesto.plan,
      periodo: presupuesto.plan.periodo,
      adicionales: presupuesto.adicionales,
      descuento: presupuesto.descuento,
      cliente: presupuesto.cliente,
      calculos: {
        precioPlan: presupuesto.plan.precio,
        subtotalAdicionales: presupuesto.adicionales.reduce((acc, a) => acc + a.subtotal, 0),
        subtotal: presupuesto.subtotal,
        descuento: presupuesto.descuentoMonto,
        total: presupuesto.total
      },
      empresa: config.empresa,
      numero: presupuesto.numero
    });
  };

  const presupuestosFiltrados = presupuestos.filter(p => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return (
      p.cliente?.nombre?.toLowerCase().includes(q) ||
      p.cliente?.empresa?.toLowerCase().includes(q) ||
      p.plan?.nombre?.toLowerCase().includes(q) ||
      String(p.numero).includes(q)
    );
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        {/* Header */}
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && (
            <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem', fontWeight: 500 }}>
              PRESUPUESTOS
            </Typography>
            <Typography variant="h4" component="h1" sx={{ color: '#212121', fontWeight: 700, mt: 0.5, fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
              Presupuestos Guardados
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/')}
            sx={{ mt: { xs: 0.5, md: 1 } }}
          >
            {isMobile ? 'Nuevo' : 'Nuevo Presupuesto'}
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        {/* Búsqueda */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Buscar por cliente, empresa, plan o número..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              )
            }}
          />
        </Paper>

        {/* Tabla / Cards */}
        {presupuestosFiltrados.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
              {presupuestos.length === 0 ? 'No hay presupuestos guardados' : 'No se encontraron resultados'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {presupuestos.length === 0 ? 'Creá tu primer presupuesto para comenzar' : 'Probá con otros términos de búsqueda'}
            </Typography>
            {presupuestos.length === 0 && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/')}>
                Crear Presupuesto
              </Button>
            )}
          </Paper>
        ) : isMobile ? (
          // Vista Mobile: Cards
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {presupuestosFiltrados.map((p) => (
              <Card key={p.id}>
                <CardContent sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        #{p.numero} - {formatDate(p.createdAt)}
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {p.cliente?.nombre || p.cliente?.empresa || 'Sin cliente'}
                      </Typography>
                    </Box>
                    <Chip label={p.plan?.nombre} size="small" sx={{ bgcolor: '#E3F2FD', color: '#0066CC', fontWeight: 500 }} />
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">
                      {p.plan?.periodo === 'anual' ? 'Anual' : p.plan?.periodo === 'semestral' ? 'Semestral' : p.plan?.periodo === 'trimestral' ? 'Trimestral' : 'Mensual'}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>
                      {formatCurrency(p.total)}
                    </Typography>
                  </Box>
                </CardContent>
                <CardActions sx={{ pt: 0 }}>
                  <Button size="small" startIcon={<VisibilityIcon />} onClick={() => setDialogDetalle(p)}>
                    Ver
                  </Button>
                  <Button size="small" startIcon={<PictureAsPdfIcon />} onClick={() => handleDescargarPDF(p)}>
                    PDF
                  </Button>
                  <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => handleEliminar(p.id)}
                    sx={{ ml: 'auto' }}>
                    Eliminar
                  </Button>
                </CardActions>
              </Card>
            ))}
          </Box>
        ) : (
          // Vista Desktop: Tabla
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
                  <TableCell sx={{ fontWeight: 600 }}>Creado por</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {presupuestosFiltrados.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {p.numero}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(p.createdAt)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {p.cliente?.nombre || '-'}
                      </Typography>
                      {p.cliente?.empresa && (
                        <Typography variant="caption" color="text.secondary">
                          {p.cliente.empresa}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip label={p.plan?.nombre} size="small" sx={{ bgcolor: '#E3F2FD', color: '#0066CC', fontWeight: 500 }} />
                    </TableCell>
                    <TableCell>
                      <Chip label={p.plan?.periodo === 'anual' ? 'Anual' : p.plan?.periodo === 'semestral' ? 'Semestral' : p.plan?.periodo === 'trimestral' ? 'Trimestral' : 'Mensual'} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatCurrency(p.total)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{p.creadoPor || '-'}</Typography>
                    </TableCell>
                    <TableCell align="center">
                      <IconButton size="small" onClick={() => setDialogDetalle(p)} title="Ver detalle">
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleDescargarPDF(p)} title="Descargar PDF">
                        <PictureAsPdfIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => handleEliminar(p.id)} title="Eliminar">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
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
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              Total: {formatCurrency(presupuestosFiltrados.reduce((acc, p) => acc + (p.total || 0), 0))}
            </Typography>
          </Paper>
        )}
      </Container>

      {/* Dialog Detalle */}
      <Dialog open={!!dialogDetalle} onClose={() => setDialogDetalle(null)} maxWidth="md" fullWidth>
        {dialogDetalle && (
          <>
            <DialogTitle>
              Presupuesto #{dialogDetalle.numero}
              <Typography variant="body2" color="text.secondary">
                {formatDate(dialogDetalle.createdAt)}
              </Typography>
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                  {/* Plan */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>
                      Plan
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Box>
                        <Typography variant="body1" sx={{ fontWeight: 600 }}>{dialogDetalle.plan?.nombre}</Typography>
                        <Chip label={dialogDetalle.plan?.periodo === 'anual' ? 'Anual' : dialogDetalle.plan?.periodo === 'semestral' ? 'Semestral' : dialogDetalle.plan?.periodo === 'trimestral' ? 'Trimestral' : 'Mensual'} size="small" sx={{ mt: 0.5 }} />
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 700 }}>
                        {formatCurrency(dialogDetalle.plan?.precio || 0)}
                      </Typography>
                    </Box>
                  </Box>

                  <Divider sx={{ my: 2 }} />

                  {/* Módulos */}
                  {dialogDetalle.adicionales?.length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>
                        Módulos
                      </Typography>
                      {dialogDetalle.adicionales.map((a, idx) => (
                        <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="body2">
                            {a.nombre}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {formatCurrency(a.precio || a.subtotal || 0)}
                          </Typography>
                        </Box>
                      ))}
                      <Divider sx={{ my: 2 }} />
                    </Box>
                  )}

                  {/* Descuento */}
                  {dialogDetalle.descuento && (
                    <Box sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="error">
                          Descuento: {dialogDetalle.descuento.nombre} ({dialogDetalle.descuento.porcentaje}%)
                        </Typography>
                        <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
                          -{formatCurrency(dialogDetalle.descuentoMonto)}
                        </Typography>
                      </Box>
                      <Divider sx={{ my: 2 }} />
                    </Box>
                  )}

                  {/* Total */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>TOTAL</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>
                      {formatCurrency(dialogDetalle.total)}
                    </Typography>
                  </Box>
                </Grid>

                <Grid item xs={12} md={4}>
                  <Paper sx={{ p: 2, bgcolor: '#FAFAFA' }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1.5 }}>
                      Cliente
                    </Typography>
                    {dialogDetalle.cliente?.nombre && (
                      <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Nombre:</strong> {dialogDetalle.cliente.nombre}</Typography>
                    )}
                    {dialogDetalle.cliente?.empresa && (
                      <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Empresa:</strong> {dialogDetalle.cliente.empresa}</Typography>
                    )}
                    {dialogDetalle.cliente?.email && (
                      <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Email:</strong> {dialogDetalle.cliente.email}</Typography>
                    )}
                    {dialogDetalle.cliente?.telefono && (
                      <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Teléfono:</strong> {dialogDetalle.cliente.telefono}</Typography>
                    )}
                    {dialogDetalle.cliente?.notas && (
                      <Typography variant="body2" sx={{ mt: 1 }}><strong>Notas:</strong> {dialogDetalle.cliente.notas}</Typography>
                    )}
                  </Paper>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Creado por: {dialogDetalle.creadoPor || '-'}
                  </Typography>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => handleDescargarPDF(dialogDetalle)} startIcon={<PictureAsPdfIcon />}>
                Descargar PDF
              </Button>
              <Button onClick={() => setDialogDetalle(null)}>Cerrar</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default Guardados;
