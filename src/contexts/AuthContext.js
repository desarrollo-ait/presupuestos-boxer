/**
 * Context de autenticación dual:
 * - Supabase cuando está configurado (producción)
 * - localStorage como fallback (desarrollo sin Supabase)
 * Soporta roles: admin y usuario
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase, { isSupabaseConfigured } from '../services/supabaseClient';

const AUTH_STORAGE_KEY = 'boxer_presupuestos_auth';
const USERS_STORAGE_KEY = 'boxer_presupuestos_users';

// Usuarios por defecto para modo local
const DEFAULT_USERS = [
  { id: 1, username: 'admin', password: 'admin123', nombre: 'Administrador', role: 'admin' },
  { id: 2, username: 'usuario', password: 'usuario123', nombre: 'Usuario', role: 'usuario' }
];

// Admin hardcoded - siempre disponible sin importar Supabase
const HARDCODED_ADMIN = { id: 0, username: 'admin', password: 'admin123', nombre: 'Administrador', role: 'admin', cotizacionDolar: null };

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

// =============== LOCAL HELPERS ===============

const getLocalUsers = () => {
  try {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch (e) { /* ignore */ }
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_USERS));
  return [...DEFAULT_USERS];
};

const saveLocalUsers = (users) => {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
};

// =============== PROVIDER ===============

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null);

  const getStoredAuth = useCallback(() => {
    try {
      const auth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (auth) return JSON.parse(auth);
    } catch (e) { /* ignore */ }
    return null;
  }, []);

  const saveAuth = useCallback((authData) => {
    try { localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData)); } catch (e) { /* ignore */ }
  }, []);

  const clearAuth = useCallback(() => {
    try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch (e) { /* ignore */ }
  }, []);

  // Al cargar, verificar sesión
  useEffect(() => {
    const initAuth = async () => {
      const storedAuth = getStoredAuth();
      if (storedAuth && storedAuth.user) {
        if (isSupabaseConfigured) {
          // Hardcoded admin (id=0) doesn't exist in DB
          if (storedAuth.user.id === 0 || storedAuth.user.id === HARDCODED_ADMIN.id) {
            setUser(storedAuth.user);
            setIsAuthenticated(true);
          } else {
            try {
              const { data } = await supabase
                .from('usuarios')
                .select('id, username, nombre, role, activo, cotizacion_dolar')
                .eq('id', storedAuth.user.id)
                .eq('activo', true)
                .maybeSingle();
              if (data) {
                const userData = { ...data, cotizacionDolar: data.cotizacion_dolar != null ? parseFloat(data.cotizacion_dolar) : null };
                delete userData.cotizacion_dolar;
                setUser(userData);
                setIsAuthenticated(true);
                saveAuth({ user: userData });
              } else {
                clearAuth();
              }
            } catch {
              setUser(storedAuth.user);
              setIsAuthenticated(true);
            }
          }
        } else {
          // Modo local: verificar que el usuario exista
          const users = getLocalUsers();
          const exists = users.find(u => u.id === storedAuth.user.id);
          if (exists) {
            const userData = { id: exists.id, username: exists.username, nombre: exists.nombre, role: exists.role, cotizacionDolar: exists.cotizacionDolar || null };
            setUser(userData);
            setIsAuthenticated(true);
          } else {
            clearAuth();
          }
        }
      }
      setIsLoading(false);
    };
    initAuth();
  }, [getStoredAuth, clearAuth, saveAuth]);

  // Login - siempre verifica el admin hardcoded primero
  const login = async (username, password) => {
    // Admin hardcoded: siempre disponible sin importar Supabase
    if (username.toLowerCase() === HARDCODED_ADMIN.username && password === HARDCODED_ADMIN.password) {
      // Leer cotizacion guardada previamente del admin
      const prevAuth = getStoredAuth();
      const prevCot = (prevAuth?.user?.id === HARDCODED_ADMIN.id) ? prevAuth.user.cotizacionDolar : null;
      const userData = { id: HARDCODED_ADMIN.id, username: HARDCODED_ADMIN.username, nombre: HARDCODED_ADMIN.nombre, role: HARDCODED_ADMIN.role, cotizacionDolar: prevCot || HARDCODED_ADMIN.cotizacionDolar };
      saveAuth({ user: userData });
      setUser(userData);
      setIsAuthenticated(true);
      return { success: true };
    }

    if (!isSupabaseConfigured) {
      // Modo local: verificar contra localStorage
      const users = getLocalUsers();
      const found = users.find(
        u => u.username.toLowerCase() === username.toLowerCase() && u.password === password
      );
      if (found) {
        const userData = { id: found.id, username: found.username, nombre: found.nombre, role: found.role, cotizacionDolar: found.cotizacionDolar || null };
        saveAuth({ user: userData });
        setUser(userData);
        setIsAuthenticated(true);
        return { success: true };
      }
      return { success: false, error: 'Usuario o contraseña incorrectos' };
    }

    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, username, nombre, role, activo, cotizacion_dolar')
        .eq('username', username.toLowerCase())
        .eq('password_hash', password)
        .eq('activo', true)
        .maybeSingle();

      if (error || !data) {
        return { success: false, error: 'Usuario o contraseña incorrectos' };
      }

      const userData = { id: data.id, username: data.username, nombre: data.nombre, role: data.role, cotizacionDolar: data.cotizacion_dolar != null ? parseFloat(data.cotizacion_dolar) : null };
      saveAuth({ user: userData });
      setUser(userData);
      setIsAuthenticated(true);
      return { success: true };
    } catch (e) {
      console.error('Error en login:', e);
      return { success: false, error: 'Error de conexión con el servidor' };
    }
  };

  // Logout
  const logout = useCallback(() => {
    clearAuth();
    setUser(null);
    setIsAuthenticated(false);
  }, [clearAuth]);

  // Agregar usuario
  const addUser = useCallback(async (newUser) => {
    if (!isSupabaseConfigured) {
      const users = getLocalUsers();
      const exists = users.find(u => u.username.toLowerCase() === newUser.username.toLowerCase());
      if (exists) return { success: false, error: 'El nombre de usuario ya existe' };
      const maxId = Math.max(...users.map(u => u.id), 0);
      const userToAdd = { ...newUser, id: maxId + 1, username: newUser.username.toLowerCase() };
      users.push(userToAdd);
      saveLocalUsers(users);
      return { success: true, user: userToAdd };
    }

    try {
      const { data: existing } = await supabase
        .from('usuarios').select('id').eq('username', newUser.username.toLowerCase()).maybeSingle();
      if (existing) return { success: false, error: 'El nombre de usuario ya existe' };

      const dbRole = (newUser.role === 'vendedor' || newUser.role === 'usuario') ? 'usuario' : newUser.role || 'usuario';
      const { data, error } = await supabase
        .from('usuarios')
        .insert({ username: newUser.username.toLowerCase(), password_hash: newUser.password, nombre: newUser.nombre, role: dbRole, activo: true, cotizacion_dolar: newUser.cotizacionDolar || null })
        .select().single();
      if (error) return { success: false, error: error.message };
      return { success: true, user: data };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, []);

  // Actualizar usuario
  const updateUser = useCallback(async (userId, updates) => {
    if (!isSupabaseConfigured) {
      const users = getLocalUsers();
      const idx = users.findIndex(u => u.id === userId);
      if (idx === -1) return { success: false, error: 'Usuario no encontrado' };
      if (updates.username && updates.username.toLowerCase() !== users[idx].username) {
        const exists = users.find(u => u.username.toLowerCase() === updates.username.toLowerCase() && u.id !== userId);
        if (exists) return { success: false, error: 'El nombre de usuario ya existe' };
      }
      if (updates.cotizacionDolar !== undefined) users[idx].cotizacionDolar = updates.cotizacionDolar;
      users[idx] = { ...users[idx], ...updates };
      if (updates.username) users[idx].username = updates.username.toLowerCase();
      saveLocalUsers(users);
      if (user && user.id === userId) {
        const updated = { id: users[idx].id, username: users[idx].username, nombre: users[idx].nombre, role: users[idx].role, cotizacionDolar: users[idx].cotizacionDolar || null };
        setUser(updated);
        saveAuth({ user: updated });
      }
      return { success: true };
    }

    try {
      const dbUpdates = {};
      if (updates.username) dbUpdates.username = updates.username.toLowerCase();
      if (updates.nombre) dbUpdates.nombre = updates.nombre;
      if (updates.role) dbUpdates.role = (updates.role === 'vendedor') ? 'usuario' : updates.role;
      if (updates.password) dbUpdates.password_hash = updates.password;

      if (updates.cotizacionDolar !== undefined) dbUpdates.cotizacion_dolar = updates.cotizacionDolar;

      if (dbUpdates.username) {
        const { data: existing } = await supabase
          .from('usuarios').select('id').eq('username', dbUpdates.username).neq('id', userId).maybeSingle();
        if (existing) return { success: false, error: 'El nombre de usuario ya existe' };
      }

      const { error } = await supabase.from('usuarios').update(dbUpdates).eq('id', userId);
      if (error) return { success: false, error: error.message };

      if (user && user.id === userId) {
        const updated = { ...user };
        if (updates.username) updated.username = updates.username.toLowerCase();
        if (updates.nombre) updated.nombre = updates.nombre;
        if (updates.role) updated.role = updates.role;
        if (updates.cotizacionDolar !== undefined) updated.cotizacionDolar = updates.cotizacionDolar;
        setUser(updated);
        saveAuth({ user: updated });
      }
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [user, saveAuth]);

  // Eliminar usuario
  const deleteUser = useCallback(async (userId) => {
    if (!isSupabaseConfigured) {
      const users = getLocalUsers();
      if (users.length <= 1) return { success: false, error: 'Debe haber al menos un usuario' };
      const userToDelete = users.find(u => u.id === userId);
      if (!userToDelete) return { success: false, error: 'Usuario no encontrado' };
      const admins = users.filter(u => u.role === 'admin');
      if (userToDelete.role === 'admin' && admins.length <= 1) {
        return { success: false, error: 'Debe haber al menos un administrador' };
      }
      saveLocalUsers(users.filter(u => u.id !== userId));
      return { success: true };
    }

    try {
      const { data: admins } = await supabase.from('usuarios').select('id').eq('role', 'admin').eq('activo', true);
      const { data: userToDelete } = await supabase.from('usuarios').select('role').eq('id', userId).maybeSingle();
      if (userToDelete?.role === 'admin' && admins && admins.length <= 1) {
        return { success: false, error: 'Debe haber al menos un administrador' };
      }
      const { error } = await supabase.from('usuarios').update({ activo: false }).eq('id', userId);
      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, []);

  // Obtener todos los usuarios
  const getAllUsers = useCallback(async () => {
    if (!isSupabaseConfigured) {
      return getLocalUsers().map(u => ({ id: u.id, username: u.username, nombre: u.nombre, role: u.role, cotizacionDolar: u.cotizacionDolar || null }));
    }

    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, username, nombre, role, activo, created_at, cotizacion_dolar')
        .eq('activo', true)
        .order('id');
      if (error) throw error;
      return (data || []).map(u => ({ ...u, cotizacionDolar: u.cotizacion_dolar != null ? parseFloat(u.cotizacion_dolar) : null }));
    } catch (e) {
      console.error('Error al obtener usuarios:', e);
      return [];
    }
  }, []);

  const isAdmin = user?.role === 'admin';

  const value = {
    isAuthenticated,
    isLoading,
    user,
    isAdmin,
    login,
    logout,
    addUser,
    updateUser,
    deleteUser,
    getAllUsers
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
