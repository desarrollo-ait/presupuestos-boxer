/**
 * Cliente de Supabase
 * Las variables de entorno se configuran en .env.local (desarrollo) y en Vercel (producción)
 * Si no están configuradas, la app funciona con localStorage como fallback
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.info(
    '%c[Boxer] Modo local activado (localStorage). Para usar Supabase, configurá REACT_APP_SUPABASE_URL y REACT_APP_SUPABASE_ANON_KEY en .env.local',
    'color: #FFA726; font-weight: bold;'
  );
}

const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export default supabase;
