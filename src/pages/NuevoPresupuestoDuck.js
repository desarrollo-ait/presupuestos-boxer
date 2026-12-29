/**
 * Nuevo presupuesto de Duck: una sola pantalla (plan, período y cliente).
 * Los importes se guardan en pesos, con cotización 1.
 */

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, Grid, Paper, Typography, TextField, Button, Alert, Chip, IconButton,
  ButtonBase, Divider, useMediaQuery, useTheme
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SaveIcon from '@mui/icons-material/Save';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import LinkIcon from '@mui/icons-material/Link';
import CheckIcon from '@mui/icons-material/Check';
import { useAuth } from '../contexts/AuthContext';
import { savePresupuesto } from '../services/storage';
import { generarPDF, compartirPDFs } from '../services/pdfGenerator';
import LinkPDFDialog from '../components/LinkPDFDialog';
import { DUCK, DUCK_PLANES, DUCK_PERIODOS, calcularDuck, fmtPesos } from '../config/productos';

const NuevoPresupuestoDuck = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [planId, setPlanId] = useState('full');
  const [periodoKey, setPeriodoKey] = useState('trimestral');
  const [cliente, setCliente] = useState({ nombre: '', empresa: '', email: '', telefono: '', notas: '' });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  useEffect(() => {
    if (!guardado) return undefined;
    const t = setTimeout(() => navigate('/guardados'), 2500);
    return () => clearTimeout(t);
  }, [guardado, navigate]);

  const plan = DUCK_PLANES.find(p => p.id === planId);
  const periodo = DUCK_PERIODOS.find(p => p.key === periodoKey);
  const calc = calcularDuck(plan, periodo);
  const planNombre = `Duck ${plan.nombre}`;

  const armarPresupuesto = () => {
    const metodosPago = [{
      id: 'contado', nombre: DUCK.medioPago, porcentaje: 0, total: calc.total, cuotas: 0, moneda: 'ARS', conIva: true
    }];
    return {
      plan: { id: null, nombre: planNombre, periodo: periodoKey },
      modulos: [], metodosPago, descuento: null, cliente,
      subtotal: calc.lista, descuentoMonto: 0, total: calc.total,
      cotizacionDolar: 1, totalARS: calc.total,
      cotizaciones: [{
        id: Date.now(), producto: 'duck',
        plan: { id: plan.id, nombre: planNombre }, periodo: periodoKey, periodoLabel: periodo.label,
        modulos: [], incluye: plan.incluye, metodosPago, descuento: null,
        descuentoPlazoPct: periodo.descuento, subtotal: calc.lista, total: calc.total
      }],
      creadoPor: user?.nombre || 'Sistema', creadoPorId: user?.id || null, estado: 'borrador'
    };
  };

  const validar = () => {
    if (!cliente.nombre.trim()) { setError('El nombre del cliente es obligatorio'); return false; }
    if (!cliente.empresa.trim()) { setError('La empresa es obligatoria'); return false; }
    setError(null);
    return true;
  };

  const handleGuardar = async () => {
    if (guardando || guardado || !validar()) return;
    setGuardando(true);
    const presupuesto = armarPresupuesto();
    const result = await savePresupuesto(presupuesto);
    if (!result.success) {
      setError('Error al guardar: ' + result.error);
      setGuardando(false);
      return;
    }
    try {
      await generarPDF({ ...presupuesto, numero: result.presupuesto?.numero });
    } catch (e) {
      setError('El presupuesto se guardó, pero no se pudo crear el PDF. Descargalo desde Guardados.');
    }
    setGuardando(false);
    setGuardado(true);
  };

  const mensaje = (negrita) => {
    const b = negrita ? '*' : '';
    return `Hola ${cliente.nombre}, te envío el presupuesto de ${b}${planNombre}${b} (${periodo.label}):\n\nTotal: ${b}${fmtPesos(calc.total)} + IVA${b}\n\nSaludos, ${user?.nombre || 'Duck Gestión'}`;
  };

  const handleWhatsApp = async () => {
    if (!validar()) return;
    const msg = mensaje(true);
    const { shared } = await compartirPDFs(armarPresupuesto(), { mensajeTexto: msg, tituloShare: `Presupuesto ${planNombre}` });
    if (!shared) {
      let tel = cliente.telefono.replace(/\D/g, '');
      if (tel && !tel.startsWith('549')) tel = '549' + tel;
      window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const handleEmail = async () => {
    if (!validar()) return;
    const asunto = `Presupuesto ${planNombre}`;
    const cuerpo = mensaje(false);
    const { shared } = await compartirPDFs(armarPresupuesto(), { mensajeTexto: cuerpo, tituloShare: asunto });
    if (!shared) window.open(`mailto:${cliente.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`);
  };

  const campo = (key, label, extra = {}) => (
    <TextField fullWidth size="small" label={label} value={cliente[key]}
      onChange={e => setCliente({ ...cliente, [key]: e.target.value })} {...extra} />
  );
  const borde = (activo) => `2px solid ${activo ? DUCK.oscuro : 'transparent'}`;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        {isMobile && <IconButton onClick={onMenuToggle}><MenuIcon /></IconButton>}
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Nuevo presupuesto</Typography>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} md={8}>
          <Typography variant="h6" sx={{ mb: 1 }}>Plan</Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            {DUCK_PLANES.map(p => (
              <Grid item xs={12} sm={6} key={p.id}>
                <ButtonBase onClick={() => setPlanId(p.id)} aria-pressed={planId === p.id}
                  sx={{ width: '100%', height: '100%', p: 2, borderRadius: 4, textAlign: 'left', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start',
                    bgcolor: planId === p.id ? DUCK.amarillo : DUCK.gris, border: borde(planId === p.id) }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                    <Box component="img" src={p.imagen} alt="" sx={{ width: 52, height: 52 }} />
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: '1.2rem', lineHeight: 1.2 }}>{p.nombre}</Typography>
                      <Typography variant="body2">{fmtPesos(p.precioMensual)} por mes + IVA</Typography>
                    </Box>
                  </Box>
                  {p.incluye.map(i => (
                    <Box key={i} sx={{ display: 'flex', gap: 0.75, mb: 0.25 }}>
                      <CheckIcon sx={{ fontSize: 16, mt: 0.3 }} />
                      <Typography variant="body2">{i}</Typography>
                    </Box>
                  ))}
                </ButtonBase>
              </Grid>
            ))}
          </Grid>

          <Typography variant="h6" sx={{ mb: 1 }}>Período</Typography>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {DUCK_PERIODOS.map(p => {
              const c = calcularDuck(plan, p);
              const activo = p.key === periodoKey;
              return (
                <Grid item xs={12} sm={4} key={p.key}>
                  <ButtonBase onClick={() => setPeriodoKey(p.key)} aria-pressed={activo}
                    sx={{ width: '100%', p: 1.5, borderRadius: 3, bgcolor: activo ? DUCK.amarillo : '#fff', border: borde(activo), display: 'block', textAlign: 'left' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', minHeight: 24 }}>
                      <Typography sx={{ fontWeight: 600 }}>{p.label}</Typography>
                      {p.descuento > 0 && <Chip size="small" label={`-${p.descuento}%`} sx={{ bgcolor: DUCK.oscuro, color: '#fff' }} />}
                    </Box>
                    <Typography sx={{ fontWeight: 700, fontSize: '1.15rem' }}>{fmtPesos(c.total)}</Typography>
                    <Typography variant="caption">{fmtPesos(c.porMes)} por mes</Typography>
                  </ButtonBase>
                </Grid>
              );
            })}
          </Grid>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Cliente</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>{campo('nombre', 'Nombre *')}</Grid>
              <Grid item xs={12} sm={6}>{campo('empresa', 'Empresa *')}</Grid>
              <Grid item xs={12} sm={6}>{campo('telefono', 'Teléfono')}</Grid>
              <Grid item xs={12} sm={6}>{campo('email', 'Email', { type: 'email' })}</Grid>
              <Grid item xs={12}>{campo('notas', 'Notas', { multiline: true, minRows: 2 })}</Grid>
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, position: { md: 'sticky' }, top: 16 }}>
            <Typography variant="h6">{planNombre}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{periodo.label}</Typography>
            {calc.ahorro > 0 && (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Precio de lista</Typography>
                  <Typography variant="body2">{fmtPesos(calc.lista)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Descuento {periodo.descuento}%</Typography>
                  <Typography variant="body2">-{fmtPesos(calc.ahorro)}</Typography>
                </Box>
                <Divider sx={{ my: 1 }} />
              </>
            )}
            <Typography sx={{ fontWeight: 700, fontSize: '1.6rem' }}>{fmtPesos(calc.total)}</Typography>
            <Typography variant="body2" color="text.secondary">+ IVA · válido por {DUCK.validezDias} días</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Pago: {DUCK.medioPago}</Typography>
            {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError(null)}>{error}</Alert>}
            {guardado && <Alert severity="success" sx={{ mb: 1.5 }}>Presupuesto guardado. Te llevamos a Guardados…</Alert>}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={handleGuardar} disabled={guardando || guardado}>
                {guardando ? 'Guardando…' : 'Guardar y crear PDF'}
              </Button>
              <Button fullWidth variant="outlined" startIcon={<WhatsAppIcon />} onClick={handleWhatsApp}>WhatsApp</Button>
              <Button fullWidth variant="outlined" startIcon={<EmailIcon />} onClick={handleEmail}>Email</Button>
              <Button fullWidth variant="outlined" startIcon={<LinkIcon />} onClick={() => { if (validar()) setLinkOpen(true); }}>Link para ver</Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
      <LinkPDFDialog open={linkOpen} getData={async () => armarPresupuesto()} onClose={() => setLinkOpen(false)} />
    </Container>
  );
};

export default NuevoPresupuestoDuck;
