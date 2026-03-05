/**
 * Cliente de Supabase
 * Las variables de entorno se configuran en .env.local (desarrollo) y en Vercel (producción)
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase URL o Anon Key no configurados. ' +
    'Configurá REACT_APP_SUPABASE_URL y REACT_APP_SUPABASE_ANON_KEY en .env.local'
  );
}

const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

export default supabase;
