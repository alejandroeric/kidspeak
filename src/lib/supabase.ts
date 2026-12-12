import { createClient } from '@supabase/supabase-js'

// Cliente único de Supabase. La URL y la clave PUBLICABLE vienen de variables de entorno
// (.env en local, variables del repositorio en GitHub). Lo que protege los datos es RLS.
const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !clave) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY (ver .env.example).')
}

export const supabase = createClient(url, clave, {
  // KidSpeak vive en su propio esquema, separado del resto del proyecto.
  db: { schema: 'kidspeak' },
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})
