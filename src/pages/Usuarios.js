/**
 * Página de Gestión de Vendedores (solo Admin)
 */

import React, { useState, useEffect } from 'react';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button, TextField,
  IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  Alert, MenuItem, Select, FormControl, InputLabel,
  useMediaQuery, useTheme, Card, CardContent, CardActions
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PersonIcon from '@mui/icons-material/Person';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import MenuIcon from '@mui/icons-material/Menu';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import { useAuth } from '../contexts/AuthContext';
import { getConfig } from '../services/storage';

const Usuarios = ({ onMenuToggle }) => {
  const { getAllUsers, addUser, updateUser, deleteUser, user: currentUser } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [usuarios, setUsuarios] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ username: '', password: '', nombre: '', role: 'vendedor', cotizacionDolar: '' });
  const [error, setError] = useState(null);
  const [guardado, setGuardado] = useState(false);

  const cargarUsuarios = async () => {
    const users = await getAllUsers();
    setUsuarios(users);
  };

  const handleAsignarDolarGlobal = async () => {
    const cfg = await getConfig();
    const globalCot = cfg.cotizacionDolar || 1200;
    let count = 0;
    for (const u of usuarios) {
      if (!u.cotizacionDolar) {
        await updateUser(u.id, { cotizacionDolar: globalCot });
        count++;
      }
    }
    if (count > 0) {
      setGuardado(true);
      setTimeout(() => setGuardado(false), 3000);
      await cargarUsuarios();
    }
  };

  useEffect(() => {
    cargarUsuarios();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGuardar = async () => {
    if (!form.username.trim()) { setError('El usuario es requerido'); return; }
    if (!form.nombre.trim()) { setError('El nombre es requerido'); return; }
    if (!editando && !form.password) { setError('La contraseña es requerida'); return; }

    let result;
    if (editando) {
      const updates = { username: form.username, nombre: form.nombre, role: form.role, cotizacionDolar: form.cotizacionDolar ? parseFloat(form.cotizacionDolar) : null };
      if (form.password) updates.password = form.password;
      result = await updateUser(editando.id, updates);
    } else {
      result = await addUser({
        username: form.username,
        password: form.password,
        nombre: form.nombre,
        role: form.role,
        cotizacionDolar: form.cotizacionDolar ? parseFloat(form.cotizacionDolar) : null
      });
    }

    if (result.success) {
      setDialogOpen(false);
      setEditando(null);
      setForm({ username: '', password: '', nombre: '', role: 'vendedor', cotizacionDolar: '' });
      setGuardado(true);
      setTimeout(() => setGuardado(false), 3000);
      await cargarUsuarios();
    } else {
      setError(result.error);
    }
  };

  const handleEditar = (usuario) => {
    setEditando(usuario);
    setForm({
      username: usuario.username,
      password: '',
      nombre: usuario.nombre,
      role: usuario.role,
      cotizacionDolar: usuario.cotizacionDolar || ''
    });
    setDialogOpen(true);
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar este usuario?')) return;
    const result = await deleteUser(id);
    if (result.success) {
      await cargarUsuarios();
    } else {
      setError(result.error);
    }
  };

  const handleNuevo = () => {
    setEditando(null);
    setForm({ username: '', password: '', nombre: '', role: 'vendedor', cotizacionDolar: '' });
    setDialogOpen(true);
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F5F5F5' }}>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {isMobile && (
            <IconButton onClick={onMenuToggle} sx={{ mt: 0.5 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: '#757575', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem', fontWeight: 500 }}>
              ADMINISTRACIÓN
            </Typography>
            <Typography variant="h4" component="h1" sx={{ color: '#212121', fontWeight: 700, mt: 0.5, fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
              Gestión de Vendedores
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, mt: { xs: 0.5, md: 1 } }}>
            {usuarios.some(u => !u.cotizacionDolar) && (
              <Button variant="outlined" startIcon={<AttachMoneyIcon />} onClick={handleAsignarDolarGlobal}
                sx={{ whiteSpace: 'nowrap' }}>
                {isMobile ? 'Asignar $' : 'Asignar dólar a todos'}
              </Button>
            )}
            <Button variant="contained" startIcon={<AddIcon />} onClick={handleNuevo}>
              {isMobile ? 'Nuevo' : 'Nuevo Vendedor'}
            </Button>
          </Box>
        </Box>

        {guardado && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setGuardado(false)}>Vendedor guardado exitosamente</Alert>}
        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>{error}</Alert>}

        {isMobile ? (
          // Vista mobile: Cards
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {usuarios.map(u => (
              <Card key={u.id}>
                <CardContent sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      {u.role === 'admin' ?
                        <AdminPanelSettingsIcon sx={{ color: '#0066CC' }} /> :
                        <PersonIcon sx={{ color: '#757575' }} />
                      }
                      <Box>
                        <Typography variant="body1" sx={{ fontWeight: 600 }}>{u.nombre}</Typography>
                        <Typography variant="body2" color="text.secondary">@{u.username}</Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5 }}>
                      <Chip
                        label={u.role === 'admin' ? 'Admin' : 'Vendedor'}
                        size="small"
                        sx={{
                          bgcolor: u.role === 'admin' ? '#E3F2FD' : '#F5F5F5',
                          color: u.role === 'admin' ? '#0066CC' : '#757575',
                          fontWeight: 500
                        }}
                      />
                      <Chip
                        icon={<AttachMoneyIcon sx={{ fontSize: 14 }} />}
                        label={u.cotizacionDolar ? `$${u.cotizacionDolar}` : 'Sin dólar'}
                        size="small"
                        sx={{
                          bgcolor: u.cotizacionDolar ? '#E8F5E9' : '#FFF3E0',
                          color: u.cotizacionDolar ? '#2E7D32' : '#E65100',
                          fontWeight: 500, fontSize: '0.75rem'
                        }}
                      />
                    </Box>
                  </Box>
                </CardContent>
                <CardActions>
                  <Button size="small" startIcon={<EditIcon />} onClick={() => handleEditar(u)}>Editar</Button>
                  <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => handleEliminar(u.id)}
                    disabled={u.id === currentUser?.id} sx={{ ml: 'auto' }}>
                    Eliminar
                  </Button>
                </CardActions>
              </Card>
            ))}
          </Box>
        ) : (
          // Vista desktop: Tabla
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Nombre</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Usuario</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Rol</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="center">Cotización Dólar</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="center">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {usuarios.map(u => (
                  <TableRow key={u.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        {u.role === 'admin' ?
                          <AdminPanelSettingsIcon sx={{ color: '#0066CC' }} /> :
                          <PersonIcon sx={{ color: '#757575' }} />
                        }
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{u.nombre}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>@{u.username}</TableCell>
                    <TableCell>
                      <Chip
                        label={u.role === 'admin' ? 'Administrador' : 'Vendedor'}
                        size="small"
                        sx={{
                          bgcolor: u.role === 'admin' ? '#E3F2FD' : '#F5F5F5',
                          color: u.role === 'admin' ? '#0066CC' : '#757575',
                          fontWeight: 500
                        }}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        icon={<AttachMoneyIcon sx={{ fontSize: 16 }} />}
                        label={u.cotizacionDolar ? `$${u.cotizacionDolar}` : 'Sin asignar'}
                        size="small"
                        sx={{
                          bgcolor: u.cotizacionDolar ? '#E8F5E9' : '#FFF3E0',
                          color: u.cotizacionDolar ? '#2E7D32' : '#E65100',
                          fontWeight: 600
                        }}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <IconButton size="small" onClick={() => handleEditar(u)}><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" color="error" onClick={() => handleEliminar(u.id)}
                        disabled={u.id === currentUser?.id}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Container>

      {/* Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editando ? 'Editar Vendedor' : 'Nuevo Vendedor'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField fullWidth label="Nombre completo" value={form.nombre}
              onChange={e => setForm({ ...form, nombre: e.target.value })} />
            <TextField fullWidth label="Usuario" value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })} />
            <TextField fullWidth label={editando ? 'Nueva contraseña (dejar vacío para no cambiar)' : 'Contraseña'}
              type="password" value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })} />
            <FormControl fullWidth>
              <InputLabel>Rol</InputLabel>
              <Select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} label="Rol">
                <MenuItem value="admin">Administrador</MenuItem>
                <MenuItem value="vendedor">Vendedor</MenuItem>
              </Select>
            </FormControl>
            <TextField fullWidth label="Cotización Dólar (ARS)" type="number" value={form.cotizacionDolar}
              onChange={e => setForm({ ...form, cotizacionDolar: e.target.value })}
              helperText="Valor del dólar que usará este vendedor. Dejar vacío para usar el valor global."
              InputProps={{ startAdornment: <span style={{ marginRight: 8, color: '#757575' }}>$</span> }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleGuardar}>Guardar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Usuarios;
