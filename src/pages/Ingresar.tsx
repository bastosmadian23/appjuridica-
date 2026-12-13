import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { Campo } from '../components/ui';

type Modo = 'entrar' | 'registrarse' | 'recuperar';

export default function Ingresar() {
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [estudio, setEstudio] = useState('');
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setEnviando(true);
    setMensaje(null);
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
        if (error) throw error;
      } else if (modo === 'registrarse') {
        const { error, data } = await supabase.auth.signUp({
          email,
          password: clave,
          options: { data: { estudio: estudio.trim() || 'Mi estudio' }, emailRedirectTo: window.location.origin + window.location.pathname },
        });
        if (error) throw error;
        if (!data.session) setMensaje({ texto: 'Te mandamos un email para confirmar la cuenta. Abrilo y volvé a entrar.', error: false });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
        if (error) throw error;
        setMensaje({ texto: 'Si el email está registrado, te llega un enlace para cambiar la contraseña.', error: false });
      }
    } catch (err) {
      const t = err instanceof Error ? err.message : 'Algo salió mal';
      const traducido =
        t === 'Invalid login credentials' ? 'Email o contraseña incorrectos.'
          : t === 'Email not confirmed' ? 'Todavía no confirmaste tu email. Revisá tu casilla.'
            : t === 'Failed to fetch' ? 'No hay conexión con el servidor. Revisá tu internet y probá de nuevo.'
              : t === 'User already registered' ? 'Ya hay una cuenta con ese email. Probá entrar.'
                : t;
      setMensaje({ texto: traducido, error: true });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="ingresar">
      <div className="ingresar-caja">
        <div className="marca grande"><span className="logo" aria-hidden="true">§</span> Expediente</div>
        <p className="lema">Tus causas, plazos y cobros en un solo lugar. No pierdas un vencimiento.</p>
        <form className="form" onSubmit={enviar}>
          <Campo etiqueta="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {modo !== 'recuperar' && (
            <Campo etiqueta="Contraseña" type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} minLength={8}
              value={clave} onChange={(e) => setClave(e.target.value)} required ayuda={modo === 'registrarse' ? 'Mínimo 8 caracteres.' : undefined} />
          )}
          {modo === 'registrarse' && <Campo etiqueta="Nombre del estudio (opcional)" value={estudio} onChange={(e) => setEstudio(e.target.value)} placeholder="Estudio Romero" />}
          {mensaje && <p className={`nota ${mensaje.error ? 'alerta' : 'ok'}`} role="status">{mensaje.texto}</p>}
          <button type="submit" className="boton ancho" disabled={enviando}>
            {enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : modo === 'registrarse' ? 'Crear cuenta gratis' : 'Mandar enlace'}
          </button>
        </form>
        <div className="ingresar-enlaces">
          {modo !== 'entrar' && <button type="button" className="enlace-texto" onClick={() => setModo('entrar')}>Ya tengo cuenta</button>}
          {modo !== 'registrarse' && <button type="button" className="enlace-texto" onClick={() => setModo('registrarse')}>Crear una cuenta</button>}
          {modo === 'entrar' && <button type="button" className="enlace-texto" onClick={() => setModo('recuperar')}>Me olvidé la contraseña</button>}
        </div>
      </div>
    </main>
  );
}
