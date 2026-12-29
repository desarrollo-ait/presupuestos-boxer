/**
 * Detalle de un presupuesto de Duck guardado (contenido del diálogo de Guardados).
 */

import React from 'react';
import { Box, Typography, Button, DialogActions, DialogContent, Divider } from '@mui/material';
import { DUCK, DUCK_PERIODOS, fmtPesos } from '../config/productos';

const DetalleDuck = ({ presupuesto: p, acciones, onClose }) => {
  const cot = p.cotizaciones[0];
  const periodo = DUCK_PERIODOS.find(x => x.key === cot.periodo);
  const cliente = [p.cliente?.nombre, p.cliente?.empresa, p.cliente?.telefono, p.cliente?.email].filter(Boolean).join(' · ');
  return (
    <>
      <Box sx={{ px: 3, py: 2, bgcolor: DUCK.amarillo, color: DUCK.oscuro, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Presupuesto #{p.numero}</Typography>
          <Typography variant="caption">{new Date(p.createdAt).toLocaleDateString('es-AR')} · {p.creadoPor || 'Sistema'}</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>{acciones}</Box>
      </Box>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>{cliente}</Typography>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{cot.plan?.nombre}</Typography>
            <Typography variant="body2" color="text.secondary">
              {periodo?.label || cot.periodo}{cot.descuentoPlazoPct > 0 ? ` · ${cot.descuentoPlazoPct}% de descuento` : ''}
            </Typography>
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>{fmtPesos(cot.total)} + IVA</Typography>
        </Box>
        <Divider sx={{ my: 2 }} />
        <Typography variant="body2">Pago: {DUCK.medioPago}</Typography>
        {p.cliente?.notas && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Notas: {p.cliente.notas}</Typography>}
      </DialogContent>
      <DialogActions><Button variant="outlined" onClick={onClose}>Cerrar</Button></DialogActions>
    </>
  );
};

export default DetalleDuck;
