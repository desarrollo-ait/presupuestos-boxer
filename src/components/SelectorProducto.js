/**
 * Barra superior para cambiar entre Boxer y Duck.
 */

import React from 'react';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { PRODUCTOS, DUCK } from '../config/productos';
import { useProducto } from '../contexts/ProductoContext';

// El logo es blanco y transparente: como máscara toma el color que corresponda
const LogoBoxer = ({ color }) => (
  <Box component="span" sx={{
    display: 'block', width: 48, height: 26, bgcolor: color,
    mask: 'url(/boxer-logo.png) center / contain no-repeat',
    WebkitMask: 'url(/boxer-logo.png) center / contain no-repeat'
  }} />
);

const SelectorProducto = () => {
  const { producto, setProducto } = useProducto();
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 1, bgcolor: '#fff', borderBottom: '1px solid #e4e4e7' }}>
      <ToggleButtonGroup exclusive size="small" value={producto} aria-label="Producto"
        onChange={(_, v) => { if (v) setProducto(v); }}>
        {Object.values(PRODUCTOS).map(p => {
          const activo = p.id === 'duck'
            ? { bgcolor: DUCK.amarillo, color: DUCK.oscuro }
            : { bgcolor: p.acento, color: '#fff' };
          return (
            <ToggleButton key={p.id} value={p.id} aria-label={p.nombre}
              sx={{ px: 3, py: 0.5, textTransform: 'none', fontWeight: 600, '&.Mui-selected, &.Mui-selected:hover': activo }}>
              {p.id === 'duck' ? (
                <>
                  <Box component="img" src="/duck-full.png" alt="" sx={{ width: 26, height: 26, mr: 1 }} />
                  {p.nombre}
                </>
              ) : (
                <LogoBoxer color={producto === p.id ? '#fff' : p.acento} />
              )}
            </ToggleButton>
          );
        })}
      </ToggleButtonGroup>
    </Box>
  );
};

export default SelectorProducto;
