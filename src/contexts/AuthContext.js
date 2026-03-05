/**
 * Context de autenticación con Supabase como backend
 * Soporta roles: admin y usuario
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import supabase from '../services/supabaseClient';

const AUTH_STORAGE_KEY = 'boxer_presupuestos_auth';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null);

  // Obtener datos de auth guardados en localStorage (sesión local)
  const getStoredAuth = useCallback(() => {
    try {
      const auth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (auth) return JSON.parse(auth);
    } catch (e) {
      console.error('Error al leer auth de localStorage:', e);
    }
    return null;
  }, []);

  const saveAuth = useCallback((authData) => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
    } catch (e) {
      console.error('Error al guardar auth en localStorage:', e);
    }
  }, []);

  const clearAuth = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.error('Error al limpiar auth de localStorage:', e);
    }
  }, []);

  // Al cargar, verificar si hay sesión guardada y que el usuario exista en Supabase
  useEffect(() => {
    const initAuth = async () => {
      const storedAuth = getStoredAuth();
      if (storedAuth && storedAuth.user) {
        try {
          const { data } = await supabase
            .from('usuarios')
            .select('id, username, nombre, role, activo')
            .eq('id', storedAuth.user.id)
            .eq('activo', true)
            .single();

          if (data) {
            setUser(data);
            setIsAuthenticated(true);
            saveAuth({ user: data });
          } else {
            clearAuth();
          }
        } catch {
          // Si Supabase falla, usar datos cacheados
          setUser(storedAuth.user);
          setIsAuthenticated(true);
        }
      }
      setIsLoading(false);
    };
    initAuth();
  }, [getStoredAuth, clearAuth, saveAuth]);

  // Función de login contra Supabase
  const login = async (username, password) => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, username, nombre, role, activo')
        .eq('username', username.toLowerCase())
        .eq('password_hash', password)
        .eq('activo', true)
        .single();

      if (error || !data) {
        return { success: false, error: 'Usuario o contraseña incorrectos' };
      }

      const userData = { id: data.id, username: data.username, nombre: data.nombre, role: data.role };
      saveAuth({ user: userData });
      setUser(userData);
      setIsAuthenticated(true);
      return { success: true };
    } catch (e) {
      console.error('Error en login:', e);
      return { success: false, error: 'Error de conexión con el servidor' };
    }
  };

  // Función de logout
  const logout = useCallback(() => {
    clearAuth();
    setUser(null);
    setIsAuthenticated(false);
  }, [clearAuth]);

  // Gestión de usuarios (solo admin) - operaciones contra Supabase
  const addUser = useCallback(async (newUser) => {
    try {
      const { data: existing } = await supabase
        .from('usuarios')
        .select('id')
        .eq('username', newUser.username.toLowerCase())
        .single();

      if (existing) {
        return { success: false, error: 'El nombre de usuario ya existe' };
      }

      const { data, error } = await supabase
        .from('usuarios')
        .insert({
          username: newUser.username.toLowerCase(),
          password_hash: newUser.password,
          nombre: newUser.nombre,
          role: newUser.role || 'usuario',
          activo: true
        })
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, user: data };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, []);

  const updateUser = useCallback(async (userId, updates) => {
    try {
      const dbUpdates = {};
      if (updates.username) dbUpdates.username = updates.username.toLowerCase();
      if (updates.nombre) dbUpdates.nombre = updates.nombre;
      if (updates.role) dbUpdates.role = updates.role;
      if (updates.password) dbUpdates.password_hash = updates.password;

      // Verificar username único si se cambia
      if (dbUpdates.username) {
        const { data: existing } = await supabase
          .from('usuarios')
          .select('id')
          .eq('username', dbUpdates.username)
          .neq('id', userId)
          .single();
        if (existing) return { success: false, error: 'El nombre de usuario ya existe' };
      }

      const { error } = await supabase
        .from('usuarios')
        .update(dbUpdates)
        .eq('id', userId);

      if (error) return { success: false, error: error.message };

      // Si se actualiza el usuario actual, refrescar estado
      if (user && user.id === userId) {
        const updated = { ...user };
        if (updates.username) updated.username = updates.username.toLowerCase();
        if (updates.nombre) updated.nombre = updates.nombre;
        if (updates.role) updated.role = updates.role;
        setUser(updated);
        saveAuth({ user: updated });
      }

      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [user, saveAuth]);

  const deleteUser = useCallback(async (userId) => {
    try {
      // Verificar que no sea el último admin
      const { data: admins } = await supabase
        .from('usuarios')
        .select('id')
        .eq('role', 'admin')
        .eq('activo', true);

      const { data: userToDelete } = await supabase
        .from('usuarios')
        .select('role')
        .eq('id', userId)
        .single();

      if (userToDelete?.role === 'admin' && admins && admins.length <= 1) {
        return { success: false, error: 'Debe haber al menos un administrador' };
      }

      // Soft delete: desactivar en vez de borrar
      const { error } = await supabase
        .from('usuarios')
        .update({ activo: false })
        .eq('id', userId);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, []);

  const getAllUsers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, username, nombre, role, activo, created_at')
        .eq('activo', true)
        .order('id');
      if (error) throw error;
      return data || [];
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
