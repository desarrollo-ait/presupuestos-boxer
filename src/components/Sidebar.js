/**
 * Sidebar de navegación - Responsive (Drawer permanente en PC, temporal en mobile)
 */

import React, { useState } from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Typography,
  Divider,
  IconButton,
  useMediaQuery,
  useTheme
} from '@mui/material';
import DescriptionIcon from '@mui/icons-material/Description';
import ListAltIcon from '@mui/icons-material/ListAlt';
import SettingsIcon from '@mui/icons-material/Settings';
import PeopleIcon from '@mui/icons-material/People';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import LogoutIcon from '@mui/icons-material/Logout';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProducto } from '../contexts/ProductoContext';

const DRAWER_WIDTH = 240;
const DRAWER_WIDTH_COLLAPSED = 60;

const Sidebar = ({ mobileOpen, onMobileClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user, isAdmin } = useAuth();
  const { marca } = useProducto();
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const toggleDrawer = () => {
    if (isMobile) {
      onMobileClose();
    } else {
      setOpen(!open);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleNavigate = (path) => {
    navigate(path);
    if (isMobile) {
      onMobileClose();
    }
  };

  const menuItems = [
    {
      text: 'Nuevo Presupuesto',
      icon: <DescriptionIcon />,
      path: '/'
    },
    {
      text: 'Guardados',
      icon: <ListAltIcon />,
      path: '/guardados'
    },
    {
      text: 'Configuración',
      icon: <SettingsIcon />,
      path: '/configuracion',
      adminOnly: false
    }
  ];

  // Solo mostrar Vendedores a admins
  if (isAdmin) {
    menuItems.push({
      text: 'Vendedores',
      icon: <PeopleIcon />,
      path: '/usuarios'
    });
  }

  const drawerWidth = isMobile ? DRAWER_WIDTH : (open ? DRAWER_WIDTH : DRAWER_WIDTH_COLLAPSED);

  const drawerContent = (
    <>
      <Box sx={{ 
        p: (!isMobile && !open) ? 1 : 3, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: (!isMobile && !open) ? 'center' : 'space-between',
        minHeight: 64
      }}>
        {(isMobile || open) && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: marca.acento }}>
              {marca.titulo}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, color: '#757575' }}>
              Presupuestos
            </Typography>
          </Box>
        )}
        <IconButton onClick={toggleDrawer} size="small">
          {(!isMobile && open) ? <ChevronLeftIcon /> : (!isMobile ? <MenuIcon /> : <ChevronLeftIcon />)}
        </IconButton>
      </Box>
      
      <Divider />
      
      <List sx={{ pt: 2 }}>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => handleNavigate(item.path)}
              sx={{
                mx: 1,
                borderRadius: 1,
                justifyContent: (!isMobile && !open) ? 'center' : 'initial',
                '&.Mui-selected': {
                  bgcolor: marca.acentoSuave,
                  '&:hover': {
                    bgcolor: marca.acentoHover,
                  },
                },
                '&:hover': {
                  bgcolor: '#F5F5F5',
                },
              }}
            >
              <ListItemIcon sx={{
                color: location.pathname === item.path ? marca.acento : '#757575',
                minWidth: (!isMobile && !open) ? 'auto' : 40,
                justifyContent: 'center'
              }}>
                {item.icon}
              </ListItemIcon>
              {(isMobile || open) && (
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontWeight: location.pathname === item.path ? 600 : 400,
                    color: location.pathname === item.path ? marca.acento : '#212121',
                    fontSize: '0.875rem'
                  }}
                />
              )}
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      <Box sx={{ mt: 'auto', pb: 2 }}>
        <Divider sx={{ mb: 2 }} />

        {(isMobile || open) && user && (
          <Box sx={{ px: 2, pb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Conectado como:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, color: marca.acento }}>
              {user.nombre}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
              {user.role === 'admin' ? 'Administrador' : 'Vendedor'}
            </Typography>
          </Box>
        )}

        <List>
          <ListItem disablePadding>
            <ListItemButton
              onClick={handleLogout}
              sx={{
                mx: 1,
                borderRadius: 1,
                justifyContent: (!isMobile && !open) ? 'center' : 'initial',
                '&:hover': {
                  bgcolor: '#FFEBEE',
                },
              }}
            >
              <ListItemIcon sx={{
                color: '#F44336',
                minWidth: (!isMobile && !open) ? 'auto' : 40,
                justifyContent: 'center'
              }}>
                <LogoutIcon />
              </ListItemIcon>
              {(isMobile || open) && (
                <ListItemText
                  primary="Cerrar Sesión"
                  primaryTypographyProps={{
                    color: '#F44336',
                    fontSize: '0.875rem'
                  }}
                />
              )}
            </ListItemButton>
          </ListItem>
        </List>
      </Box>
    </>
  );

  // Mobile: Drawer temporal
  if (isMobile) {
    return (
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          '& .MuiDrawer-paper': {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            bgcolor: '#FAFAFA',
            borderRight: '1px solid #E0E0E0',
            display: 'flex',
            flexDirection: 'column'
          },
        }}
      >
        {drawerContent}
      </Drawer>
    );
  }

  // Desktop: Drawer permanente colapsable
  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        transition: 'width 0.3s ease',
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          bgcolor: '#FAFAFA',
          borderRight: '1px solid #E0E0E0',
          transition: 'width 0.3s ease',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
};

export default Sidebar;
export { DRAWER_WIDTH, DRAWER_WIDTH_COLLAPSED };
