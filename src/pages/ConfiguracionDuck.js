/**
 * Precios vigentes de Duck (solo lectura). Se cambian en src/config/productos.js
 */

import React from 'react';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, IconButton, useMediaQuery, useTheme
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import { DUCK, DUCK_PLANES, DUCK_PERIODOS, calcularDuck, fmtPesos } from '../config/productos';

const ConfiguracionDuck = ({ onMenuToggle }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  return (
    <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        {isMobile && <IconButton onClick={onMenuToggle}><MenuIcon /></IconButton>}
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Precios de Duck</Typography>
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Plan</TableCell>
              {DUCK_PERIODOS.map(p => (
                <TableCell key={p.key} align="right">{p.label}{p.descuento > 0 ? ` (-${p.descuento}%)` : ''}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {DUCK_PLANES.map(plan => (
              <TableRow key={plan.id}>
                <TableCell>
                  <Typography sx={{ fontWeight: 700 }}>{plan.nombre}</Typography>
                  <Typography variant="caption" color="text.secondary">{fmtPesos(plan.precioMensual)} por mes de lista</Typography>
                </TableCell>
                {DUCK_PERIODOS.map(p => {
                  const c = calcularDuck(plan, p);
                  return (
                    <TableCell key={p.key} align="right">
                      <Typography sx={{ fontWeight: 700 }}>{fmtPesos(c.total)}</Typography>
                      <Typography variant="caption" color="text.secondary">{fmtPesos(c.porMes)} por mes</Typography>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Precios en pesos + IVA. Contratación mínima de tres meses. Los presupuestos valen {DUCK.validezDias} días.
        Medio de pago: {DUCK.medioPago}.
      </Typography>
    </Container>
  );
};

export default ConfiguracionDuck;
