import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Cliente de Supabase, o null si la app corre en modo local (sin variables configuradas). */
export const supabase: SupabaseClient | null =
  url && clave ? createClient(url, clave, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

export const hayNube = supabase !== null;
