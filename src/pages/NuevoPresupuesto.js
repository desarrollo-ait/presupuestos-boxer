/**
 * Página para crear un nuevo presupuesto
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, TextField, Grid,
  Card, CardContent, CardActions, Chip, Checkbox, FormControlLabel,
  Divider, Alert, IconButton, MenuItem, Select, FormControl,
  InputLabel, Stepper, Step, StepLabel, useMediaQuery, useTheme
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import SaveIcon from '@mui/icons-material/Save';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MenuIcon from '@mui/icons-material/Menu';
import { useAuth } from '../contexts/AuthContext';
import { getConfig, savePresupuesto, formatCurrency } from '../services/storage';
import { generarPDF } from '../services/pdfGenerator';

const steps = ['Plan', 'Adicionales', 'Cliente', 'Resumen'];

const NuevoPresupuesto = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  
  const [activeStep, setActiveStep] = useState(0);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);

  // Datos del presupuesto
  const [planSeleccionado, setPlanSeleccionado] = useState(null);
  const [periodoFacturacion, setPeriodoFacturacion] = useState('mensual');
  const [adicionalesSeleccionados, setAdicionalesSeleccionados] = useState({});
  const [descuentoSeleccionado, setDescuentoSeleccionado] = useState(null);
  const [clienteData, setClienteData] = useState({
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    notas: ''
  });

  useEffect(() => {
    const loadConfig = async () => {
      const cfg = await getConfig();
      setConfig(cfg);
    };
    loadConfig();
  }, []);

  const planesActivos = useMemo(() => {
    if (!config) return [];
    return config.planes.filter(p => p.activo);
  }, [config]);

  const adicionalesActivos = useMemo(() => {
    if (!config) return [];
    return config.adicionales.filter(a => a.activo);
  }, [config]);

  const descuentosActivos = useMemo(() => {
    if (!config) return [];
    return config.descuentos.filter(d => d.activo);
  }, [config]);

  // Toggle adicional
  const toggleAdicional = (adicionalId) => {
    setAdicionalesSeleccionados(prev => {
      const newState = { ...prev };
      if (newState[adicionalId]) {
        delete newState[adicionalId];
      } else {
        newState[adicionalId] = { cantidad: 1 };
      }
      return newState;
    });
  };

  const updateCantidadAdicional = (adicionalId, delta) => {
    setAdicionalesSeleccionados(prev => {
      const current = prev[adicionalId]?.cantidad || 1;
      const newCantidad = Math.max(1, current + delta);
      return { ...prev, [adicionalId]: { cantidad: newCantidad } };
    });
  };

  // Cálculos
  const calculos = useMemo(() => {
    if (!planSeleccionado || !config) return { subtotal: 0, descuento: 0, total: 0 };

    const plan = config.planes.find(p => p.id === planSeleccionado);
    if (!plan) return { subtotal: 0, descuento: 0, total: 0 };

    const precioPlan = periodoFacturacion === 'anual' ? plan.precioAnual : plan.precioMensual;

    let subtotalAdicionales = 0;
    Object.entries(adicionalesSeleccionados).forEach(([id, data]) => {
      const adicional = config.adicionales.find(a => a.id === parseInt(id));
      if (adicional) {
        subtotalAdicionales += adicional.precio * (adicional.tipo === 'por_unidad' ? data.cantidad : 1);
      }
    });

    const subtotal = precioPlan + subtotalAdicionales;

    let descuento = 0;
    if (descuentoSeleccionado) {
      const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
      if (desc) {
        descuento = subtotal * (desc.porcentaje / 100);
      }
    }

    const total = subtotal - descuento;

    return { precioPlan, subtotalAdicionales, subtotal, descuento, total };
  }, [planSeleccionado, periodoFacturacion, adicionalesSeleccionados, descuentoSeleccionado, config]);

  const handleNext = () => {
    if (activeStep === 0 && !planSeleccionado) {
      setError('Seleccioná un plan para continuar');
      return;
    }
    setError(null);
    setActiveStep(prev => Math.min(prev + 1, steps.length - 1));
  };

  const handleBack = () => {
    setError(null);
    setActiveStep(prev => Math.max(prev - 1, 0));
  };

  const handleGuardar = async () => {
    if (!planSeleccionado) {
      setError('Debés seleccionar un plan');
      return;
    }

    const plan = config.planes.find(p => p.id === planSeleccionado);
    const adicionalesDetalle = Object.entries(adicionalesSeleccionados).map(([id, data]) => {
      const adicional = config.adicionales.find(a => a.id === parseInt(id));
      return {
        ...adicional,
        cantidad: data.cantidad,
        subtotal: adicional.precio * (adicional.tipo === 'por_unidad' ? data.cantidad : 1)
      };
    });

    const descuento = descuentoSeleccionado
      ? config.descuentos.find(d => d.id === descuentoSeleccionado)
      : null;

    const presupuesto = {
      plan: {
        id: plan.id,
        nombre: plan.nombre,
        precio: periodoFacturacion === 'anual' ? plan.precioAnual : plan.precioMensual,
        periodo: periodoFacturacion
      },
      adicionales: adicionalesDetalle,
      descuento: descuento ? {
        id: descuento.id,
        nombre: descuento.nombre,
        porcentaje: descuento.porcentaje,
        monto: calculos.descuento
      } : null,
      cliente: clienteData,
      subtotal: calculos.subtotal,
      descuentoMonto: calculos.descuento,
      total: calculos.total,
      creadoPor: user?.nombre || 'Sistema',
      creadoPorId: user?.id || null,
      estado: 'borrador'
    };

    const result = await savePresupuesto(presupuesto);
    if (result.success) {
      setGuardado(true);
      setTimeout(() => {
        navigate('/guardados');
      }, 1500);
    } else {
      setError('Error al guardar: ' + result.error);
    }
  };

  const handleDescargarPDF = () => {
    if (!planSeleccionado || !config) return;

    const plan = config.planes.find(p => p.id === planSeleccionado);
    const adicionalesDetalle = Object.entries(adicionalesSeleccionados).map(([id, data]) => {
      const adicional = config.adicionales.find(a => a.id === parseInt(id));
      return {
        ...adicional,
        cantidad: data.cantidad,
        subtotal: adicional.precio * (adicional.tipo === 'por_unidad' ? data.cantidad : 1)
      };
    });

    const descuento = descuentoSeleccionado
      ? config.descuentos.find(d => d.id === descuentoSeleccionado)
      : null;

    generarPDF({
      plan,
      periodo: periodoFacturacion,
      adicionales: adicionalesDetalle,
      descuento,
      cliente: clienteData,
      calculos,
      empresa: config.empresa
    });
  };

  if (!config) return null;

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
              Nuevo Presupuesto
            </Typography>
          </Box>
        </Box>

        {guardado && (
          <Alert severity="success" sx={{ mb: 3 }} icon={<CheckCircleIcon />}>
            Presupuesto guardado exitosamente. Redirigiendo...
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        {/* Stepper */}
        <Paper sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
          <Stepper activeStep={activeStep} alternativeLabel={isMobile}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </Paper>

        {/* Step 0: Selección de Plan */}
        {activeStep === 0 && (
          <Box>
            {/* Periodo de facturación */}
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
              <Paper sx={{ display: 'inline-flex', p: 0.5, bgcolor: '#f4f4f5' }}>
                <Button
                  variant={periodoFacturacion === 'mensual' ? 'contained' : 'text'}
                  onClick={() => setPeriodoFacturacion('mensual')}
                  sx={{
                    borderRadius: 1,
                    px: 3,
                    ...(periodoFacturacion === 'mensual' ? {
                      bgcolor: '#18181b',
                      color: 'white',
                      '&:hover': { bgcolor: '#27272a' }
                    } : {
                      color: '#71717a'
                    })
                  }}
                >
                  Mensual
                </Button>
                <Button
                  variant={periodoFacturacion === 'anual' ? 'contained' : 'text'}
                  onClick={() => setPeriodoFacturacion('anual')}
                  sx={{
                    borderRadius: 1,
                    px: 3,
                    ...(periodoFacturacion === 'anual' ? {
                      bgcolor: '#18181b',
                      color: 'white',
                      '&:hover': { bgcolor: '#27272a' }
                    } : {
                      color: '#71717a'
                    })
                  }}
                >
                  Anual
                </Button>
              </Paper>
            </Box>

            <Grid container spacing={3}>
              {planesActivos.map((plan) => {
                const isSelected = planSeleccionado === plan.id;
                const precio = periodoFacturacion === 'anual' ? plan.precioAnual : plan.precioMensual;
                return (
                  <Grid item xs={12} sm={6} lg={3} key={plan.id}>
                    <Card
                      onClick={() => setPlanSeleccionado(plan.id)}
                      sx={{
                        cursor: 'pointer',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        border: isSelected ? `2px solid ${plan.color}` : '1px solid #e4e4e7',
                        boxShadow: isSelected ? `0 0 0 1px ${plan.color}` : '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                        transition: 'all 0.2s',
                        '&:hover': {
                          boxShadow: `0 4px 12px rgb(0 0 0 / 0.1)`,
                          transform: 'translateY(-2px)'
                        }
                      }}
                    >
                      <CardContent sx={{ flexGrow: 1, p: 3 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                          <Typography variant="h6" sx={{ fontWeight: 700, color: plan.color }}>
                            {plan.nombre}
                          </Typography>
                          {isSelected && <CheckCircleIcon sx={{ color: plan.color }} />}
                        </Box>

                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, minHeight: 40 }}>
                          {plan.descripcion}
                        </Typography>

                        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
                          {formatCurrency(precio)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          /{periodoFacturacion === 'anual' ? 'año' : 'mes'}
                        </Typography>

                        <Divider sx={{ my: 2 }} />

                        <Box>
                          {plan.caracteristicas.map((feat, idx) => (
                            <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                              <CheckCircleIcon sx={{ fontSize: 16, color: plan.color }} />
                              <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                                {feat}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                      </CardContent>
                      <CardActions sx={{ p: 3, pt: 0 }}>
                        <Button
                          fullWidth
                          variant={isSelected ? 'contained' : 'outlined'}
                          sx={{
                            ...(isSelected ? {
                              bgcolor: plan.color,
                              '&:hover': { bgcolor: plan.color, filter: 'brightness(0.9)' }
                            } : {
                              borderColor: plan.color,
                              color: plan.color,
                              '&:hover': { borderColor: plan.color, bgcolor: plan.color + '10' }
                            })
                          }}
                        >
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

        {/* Step 1: Adicionales */}
        {activeStep === 1 && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Servicios Adicionales
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Seleccioná los módulos o servicios adicionales que necesita el cliente
            </Typography>

            <Grid container spacing={2}>
              {adicionalesActivos.map((adicional) => {
                const isSelected = !!adicionalesSeleccionados[adicional.id];
                return (
                  <Grid item xs={12} sm={6} md={4} key={adicional.id}>
                    <Paper
                      onClick={() => toggleAdicional(adicional.id)}
                      sx={{
                        p: 2.5,
                        cursor: 'pointer',
                        border: isSelected ? '2px solid #0066CC' : '1px solid #e4e4e7',
                        transition: 'all 0.2s',
                        '&:hover': { boxShadow: 2 }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="body1" sx={{ fontWeight: 600 }}>
                            {adicional.nombre}
                          </Typography>
                          <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC', mt: 0.5 }}>
                            {formatCurrency(adicional.precio)}
                            <Typography component="span" variant="caption" color="text.secondary">
                              {adicional.tipo === 'por_unidad' ? ' /unidad' : ' /mes'}
                            </Typography>
                          </Typography>
                        </Box>
                        <Checkbox
                          checked={isSelected}
                          sx={{ '&.Mui-checked': { color: '#0066CC' } }}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleAdicional(adicional.id)}
                        />
                      </Box>

                      {isSelected && adicional.tipo === 'por_unidad' && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, pt: 1.5, borderTop: '1px solid #e4e4e7' }}
                          onClick={(e) => e.stopPropagation()}>
                          <Typography variant="body2" color="text.secondary">Cantidad:</Typography>
                          <IconButton size="small" onClick={() => updateCantidadAdicional(adicional.id, -1)}>
                            <RemoveIcon fontSize="small" />
                          </IconButton>
                          <Typography variant="body1" sx={{ fontWeight: 600, minWidth: 30, textAlign: 'center' }}>
                            {adicionalesSeleccionados[adicional.id]?.cantidad || 1}
                          </Typography>
                          <IconButton size="small" onClick={() => updateCantidadAdicional(adicional.id, 1)}>
                            <AddIcon fontSize="small" />
                          </IconButton>
                          <Typography variant="body2" sx={{ ml: 'auto', fontWeight: 600 }}>
                            = {formatCurrency(adicional.precio * (adicionalesSeleccionados[adicional.id]?.cantidad || 1))}
                          </Typography>
                        </Box>
                      )}
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>

            {/* Descuentos */}
            <Box sx={{ mt: 4 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                Descuento
              </Typography>
              <FormControl fullWidth sx={{ maxWidth: 400 }}>
                <InputLabel>Seleccionar descuento (opcional)</InputLabel>
                <Select
                  value={descuentoSeleccionado || ''}
                  onChange={(e) => setDescuentoSeleccionado(e.target.value || null)}
                  label="Seleccionar descuento (opcional)"
                >
                  <MenuItem value="">Sin descuento</MenuItem>
                  {descuentosActivos.map(d => (
                    <MenuItem key={d.id} value={d.id}>
                      {d.nombre} ({d.porcentaje}%)
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
          </Box>
        )}

        {/* Step 2: Datos del Cliente */}
        {activeStep === 2 && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Datos del Cliente
            </Typography>
            <Paper sx={{ p: 3 }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Nombre del cliente"
                    value={clienteData.nombre}
                    onChange={(e) => setClienteData({ ...clienteData, nombre: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Empresa"
                    value={clienteData.empresa}
                    onChange={(e) => setClienteData({ ...clienteData, empresa: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={clienteData.email}
                    onChange={(e) => setClienteData({ ...clienteData, email: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Teléfono"
                    value={clienteData.telefono}
                    onChange={(e) => setClienteData({ ...clienteData, telefono: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Notas adicionales"
                    multiline
                    rows={3}
                    value={clienteData.notas}
                    onChange={(e) => setClienteData({ ...clienteData, notas: e.target.value })}
                  />
                </Grid>
              </Grid>
            </Paper>
          </Box>
        )}

        {/* Step 3: Resumen */}
        {activeStep === 3 && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Resumen del Presupuesto
            </Typography>

            <Grid container spacing={3}>
              <Grid item xs={12} md={8}>
                <Paper sx={{ p: 3 }}>
                  {/* Plan */}
                  <Box sx={{ mb: 3 }}>
                    <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>
                      Plan Seleccionado
                    </Typography>
                    {planSeleccionado && (() => {
                      const plan = config.planes.find(p => p.id === planSeleccionado);
                      return (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Box>
                            <Typography variant="h6" sx={{ fontWeight: 600 }}>
                              {plan.nombre}
                            </Typography>
                            <Chip label={periodoFacturacion === 'anual' ? 'Facturación Anual' : 'Facturación Mensual'}
                              size="small" sx={{ mt: 0.5 }} />
                          </Box>
                          <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            {formatCurrency(calculos.precioPlan)}
                          </Typography>
                        </Box>
                      );
                    })()}
                  </Box>

                  <Divider sx={{ my: 2 }} />

                  {/* Adicionales */}
                  {Object.keys(adicionalesSeleccionados).length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1 }}>
                        Adicionales
                      </Typography>
                      {Object.entries(adicionalesSeleccionados).map(([id, data]) => {
                        const adicional = config.adicionales.find(a => a.id === parseInt(id));
                        if (!adicional) return null;
                        const subtotal = adicional.precio * (adicional.tipo === 'por_unidad' ? data.cantidad : 1);
                        return (
                          <Box key={id} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                            <Typography variant="body2">
                              {adicional.nombre}
                              {adicional.tipo === 'por_unidad' && ` x${data.cantidad}`}
                            </Typography>
                            <Typography variant="body2" sx={{ fontWeight: 500 }}>
                              {formatCurrency(subtotal)}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  )}

                  {/* Descuento */}
                  {descuentoSeleccionado && (() => {
                    const desc = config.descuentos.find(d => d.id === descuentoSeleccionado);
                    return desc ? (
                      <Box sx={{ mb: 2 }}>
                        <Divider sx={{ my: 2 }} />
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="error">
                            Descuento: {desc.nombre} ({desc.porcentaje}%)
                          </Typography>
                          <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
                            -{formatCurrency(calculos.descuento)}
                          </Typography>
                        </Box>
                      </Box>
                    ) : null;
                  })()}

                  <Divider sx={{ my: 2 }} />

                  {/* Total */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      TOTAL
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: '#0066CC' }}>
                      {formatCurrency(calculos.total)}
                    </Typography>
                  </Box>
                </Paper>
              </Grid>

              <Grid item xs={12} md={4}>
                {/* Datos del cliente */}
                <Paper sx={{ p: 3, mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.75rem', mb: 1.5 }}>
                    Datos del Cliente
                  </Typography>
                  {clienteData.nombre && (
                    <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Nombre:</strong> {clienteData.nombre}</Typography>
                  )}
                  {clienteData.empresa && (
                    <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Empresa:</strong> {clienteData.empresa}</Typography>
                  )}
                  {clienteData.email && (
                    <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Email:</strong> {clienteData.email}</Typography>
                  )}
                  {clienteData.telefono && (
                    <Typography variant="body2" sx={{ mb: 0.5 }}><strong>Teléfono:</strong> {clienteData.telefono}</Typography>
                  )}
                  {clienteData.notas && (
                    <Typography variant="body2" sx={{ mb: 0.5, mt: 1 }}><strong>Notas:</strong> {clienteData.notas}</Typography>
                  )}
                  {!clienteData.nombre && !clienteData.empresa && (
                    <Typography variant="body2" color="text.secondary">Sin datos de cliente</Typography>
                  )}
                </Paper>

                {/* Acciones */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    size="large"
                    startIcon={<SaveIcon />}
                    onClick={handleGuardar}
                    sx={{ py: 1.5 }}
                  >
                    Guardar Presupuesto
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    size="large"
                    startIcon={<PictureAsPdfIcon />}
                    onClick={handleDescargarPDF}
                  >
                    Descargar PDF
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* Navegación entre pasos */}
        <Paper sx={{ p: 2, mt: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button
            onClick={handleBack}
            disabled={activeStep === 0}
            startIcon={<ArrowBackIcon />}
          >
            Anterior
          </Button>

          {/* Resumen de precio rápido */}
          {planSeleccionado && (
            <Box sx={{ textAlign: 'center', display: { xs: 'none', sm: 'block' } }}>
              <Typography variant="body2" color="text.secondary">Total estimado</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#0066CC' }}>
                {formatCurrency(calculos.total)}
              </Typography>
            </Box>
          )}

          {activeStep < steps.length - 1 ? (
            <Button
              variant="contained"
              onClick={handleNext}
              endIcon={<ArrowForwardIcon />}
            >
              Siguiente
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={handleGuardar}
              startIcon={<SaveIcon />}
              color="success"
              sx={{ bgcolor: '#00C853', '&:hover': { bgcolor: '#00A844' } }}
            >
              Guardar
            </Button>
          )}
        </Paper>
      </Container>
    </Box>
  );
};

export default NuevoPresupuesto;
