import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface ContextoSesion {
  usuario: User | null;
  estudioId: string | null;
  cargando: boolean;
  error: string | null;
  salir(): Promise<void>;
}

const Ctx = createContext<ContextoSesion>({ usuario: null, estudioId: null, cargando: false, error: null, salir: async () => {} });

/** En modo nube maneja el inicio de sesión y busca el estudio del usuario. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<User | null>(null);
  const [estudioId, setEstudioId] = useState<string | null>(null);
  const [cargando, setCargando] = useState(!!supabase);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    let vigente = true;

    async function resolver(u: User | null) {
      if (!vigente) return;
      setUsuario(u);
      if (!u) {
        setEstudioId(null);
        setCargando(false);
        return;
      }
      // El primer estudio donde es miembro (el propio, creado al registrarse).
      const { data, error: e } = await sb.from('miembros').select('estudio_id, rol').eq('usuario_id', u.id).order('creado_en').limit(1);
      if (!vigente) return;
      if (e) setError(e.message);
      setEstudioId(data?.[0]?.estudio_id ?? null);
      setCargando(false);
    }

    sb.auth.getSession().then(({ data }) => resolver(data.session?.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_ev, s) => {
      // Diferido para no llamar a Supabase dentro del callback de auth.
      setTimeout(() => resolver(s?.user ?? null), 0);
    });
    return () => {
      vigente = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function salir() {
    await supabase?.auth.signOut();
  }

  return <Ctx.Provider value={{ usuario, estudioId, cargando, error, salir }}>{children}</Ctx.Provider>;
}

export function useSesion() {
  return useContext(Ctx);
}
