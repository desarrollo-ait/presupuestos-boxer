/**
 * Componente principal de la aplicación - Presupuestos Boxer
 */

import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Box, CircularProgress } from '@mui/material';

import { AuthProvider, useAuth } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import NuevoPresupuesto from './pages/NuevoPresupuesto';
import Guardados from './pages/Guardados';
import Configuracion from './pages/Configuracion';
import Usuarios from './pages/Usuarios';
import Login from './pages/Login';
import NuevoPresupuestoDuck from './pages/NuevoPresupuestoDuck';
import ConfiguracionDuck from './pages/ConfiguracionDuck';
import SelectorProducto from './components/SelectorProducto';
import { ProductoProvider, useProducto } from './contexts/ProductoContext';
import { DUCK } from './config/productos';

// Tema basado en el diseño de Boxer CRM
const theme = createTheme({
  palette: {
    primary: {
      main: '#0066CC',
      light: '#E3F2FD',
      dark: '#004C99',
    },
    secondary: {
      main: '#757575',
      light: '#F5F5F5',
    },
    success: {
      main: '#00C853',
      light: '#E8F5E9',
    },
    warning: {
      main: '#FFA726',
      light: '#FFF3E0',
    },
    error: {
      main: '#F44336',
    },
    info: {
      main: '#0066CC',
      light: '#E3F2FD',
    },
    background: {
      default: '#F5F5F5',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#212121',
      secondary: '#757575',
    },
  },
  typography: {
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 600,
      fontSize: '1.875rem',
      letterSpacing: '-0.025em',
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.5rem',
      letterSpacing: '-0.025em',
    },
    h6: {
      fontWeight: 600,
      fontSize: '1.125rem',
    },
    body1: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 6,
          fontWeight: 500,
          fontSize: '0.875rem',
          padding: '8px 16px',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
        contained: {
          backgroundColor: '#18181b',
          color: '#ffffff',
          '&:hover': {
            backgroundColor: '#27272a',
          },
        },
        outlined: {
          borderColor: '#e4e4e7',
          color: '#18181b',
          '&:hover': {
            borderColor: '#d4d4d8',
            backgroundColor: '#fafafa',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
          border: '1px solid #e4e4e7',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: '1px solid #f4f4f5',
          padding: '16px',
          fontSize: '0.875rem',
        },
        head: {
          fontSize: '0.75rem',
          fontWeight: 600,
          color: '#71717a',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          backgroundColor: '#fafafa',
          borderBottom: '1px solid #e4e4e7',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          fontWeight: 500,
          fontSize: '0.75rem',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#e4e4e7',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#d4d4d8',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#18181b',
            borderWidth: '1px',
          },
        },
      },
    },
  },
});

// Mismo tema con la estética de Duck
const temaDuck = createTheme(theme, {
  palette: {
    primary: { main: DUCK.oscuro, light: DUCK.gris, dark: '#000000', contrastText: '#FFFFFF' },
    background: { default: '#FAFAFC', paper: '#FFFFFF' },
    text: { primary: DUCK.oscuro, secondary: '#6B6B73' }
  },
  typography: ['h4', 'h5', 'h6', 'body1', 'body2', 'button', 'caption', 'subtitle1', 'subtitle2'].reduce(
    (acc, v) => ({ ...acc, [v]: { fontFamily: 'Poppins, Inter, sans-serif' } }),
    { fontFamily: 'Poppins, Inter, sans-serif' }
  ),
  components: {
    MuiButton: {
      styleOverrides: {
        contained: {
          backgroundColor: DUCK.amarillo,
          color: DUCK.oscuro,
          fontWeight: 600,
          '&:hover': { backgroundColor: '#F2D000' }
        }
      }
    }
  }
});

const TemaProducto = ({ children }) => {
  const { esDuck } = useProducto();
  const { isAuthenticated } = useAuth();
  return <ThemeProvider theme={esDuck && isAuthenticated ? temaDuck : theme}>{children}</ThemeProvider>;
};

// Muestra la pantalla que corresponde al producto activo
const PorProducto = ({ boxer: Boxer, duck: Duck, ...props }) => {
  const { esDuck } = useProducto();
  return esDuck ? <Duck {...props} /> : <Boxer {...props} />;
};

// Componente para rutas protegidas
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          bgcolor: 'background.default'
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Componente para rutas solo de admin
const AdminRoute = ({ children }) => {
  const { isAuthenticated, isLoading, isAdmin } = useAuth();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;

  return children;
};

// Componente para la ruta de login
const LoginRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Login />;
};

// Layout con sidebar para páginas autenticadas
const AuthenticatedLayout = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleMobileToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleMobileClose = () => {
    setMobileOpen(false);
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Sidebar mobileOpen={mobileOpen} onMobileClose={handleMobileClose} />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          transition: 'margin 0.3s ease',
          minWidth: 0,
          width: { xs: '100%', md: 'auto' }
        }}
      >
        <SelectorProducto />
        {React.Children.map(children, child =>
          React.isValidElement(child)
            ? React.cloneElement(child, { onMenuToggle: handleMobileToggle })
            : child
        )}
      </Box>
    </Box>
  );
};

function App() {
  return (
    <AuthProvider>
      <ProductoProvider>
      <TemaProducto>
        <CssBaseline />
        <Router>
          <Routes>
            {/* Ruta de login (pública) */}
            <Route path="/login" element={<LoginRoute />} />

            {/* Rutas protegidas */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <PorProducto boxer={NuevoPresupuesto} duck={NuevoPresupuestoDuck} />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/guardados"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <Guardados />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracion"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <PorProducto boxer={Configuracion} duck={ConfiguracionDuck} />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/usuarios"
              element={
                <AdminRoute>
                  <AuthenticatedLayout>
                    <Usuarios />
                  </AuthenticatedLayout>
                </AdminRoute>
              }
            />

            {/* Redirigir rutas desconocidas */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </TemaProducto>
      </ProductoProvider>
    </AuthProvider>
  );
}

export default App;
