/**
 * Producto activo (Boxer o Duck). Se recuerda en este navegador.
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { PRODUCTOS } from '../config/productos';

const STORAGE_KEY = 'presupuestos_producto';
const ProductoContext = createContext(null);

const leerInicial = () => {
  try {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (guardado && PRODUCTOS[guardado]) return guardado;
  } catch (e) { /* ignore */ }
  return 'boxer';
};

export const ProductoProvider = ({ children }) => {
  const [producto, setProducto] = useState(leerInicial);

  useEffect(() => {
    document.title = `Presupuestos - ${PRODUCTOS[producto].titulo}`;
    try { localStorage.setItem(STORAGE_KEY, producto); } catch (e) { /* ignore */ }
  }, [producto]);

  return (
    <ProductoContext.Provider value={{ producto, setProducto, marca: PRODUCTOS[producto], esDuck: producto === 'duck' }}>
      {children}
    </ProductoContext.Provider>
  );
};

export const useProducto = () => useContext(ProductoContext);
