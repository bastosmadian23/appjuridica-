import { useEffect, useMemo } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { ProveedorDatos, useDatos } from './state/datos';
import { ProveedorSesion, useSesion } from './state/sesion';
import { RepositorioLocal, RepositorioSupabase, type Repositorio } from './lib/repo';
import { supabase } from './lib/supabase';
import { datosDeEjemplo } from './lib/demo';
import { revisarYAvisar } from './lib/avisos';
import { Confirmador, Icono } from './components/ui';
import Hoy from './pages/Hoy';
import Agenda from './pages/Agenda';
import Calculadora from './pages/Calculadora';
import { DetalleCausa, ListaCausas } from './pages/Causas';
import { DetalleCliente, ListaClientes } from './pages/Clientes';
import Honorarios from './pages/Honorarios';
import Ajustes from './pages/Ajustes';
import Ingresar from './pages/Ingresar';

const SECCIONES = [
  { a: '/', icono: 'hoy', texto: 'Hoy' },
  { a: '/causas', icono: 'causas', texto: 'Causas' },
  { a: '/agenda', icono: 'agenda', texto: 'Agenda' },
  { a: '/clientes', icono: 'clientes', texto: 'Clientes' },
  { a: '/honorarios', icono: 'honorarios', texto: 'Cobros' },
];

function Avisos() {
  const { avisos } = useDatos();
  return (
    <div className="avisos" role="status" aria-live="polite">
      {avisos.map((a) => <div key={a.id} className={`aviso ${a.tipo}`}>{a.texto}</div>)}
    </div>
  );
}

function RevisorDeVencimientos() {
  const { datos } = useDatos();
  useEffect(() => {
    void revisarYAvisar(datos.eventos, datos.causas);
    const t = setInterval(() => void revisarYAvisar(datos.eventos, datos.causas), 30 * 60 * 1000);
    return () => clearInterval(t);
  }, [datos.eventos, datos.causas]);
  return null;
}

function Estructura() {
  const { cargando, error, recargar, repo } = useDatos();
  return (
    <div className="app">
      <a href="#contenido" className="saltar">Ir al contenido</a>
      <nav className="menu" aria-label="Secciones">
        <div className="marca"><span className="logo" aria-hidden="true">§</span> Expediente</div>
        {SECCIONES.map((s) => (
          <NavLink key={s.a} to={s.a} end={s.a === '/'} className="menu-item">
            <Icono nombre={s.icono} /> <span>{s.texto}</span>
          </NavLink>
        ))}
        <NavLink to="/calculadora" className="menu-item solo-escritorio"><Icono nombre="calculadora" /> <span>Calculadora</span></NavLink>
        <NavLink to="/ajustes" className="menu-item solo-escritorio"><Icono nombre="ajustes" /> <span>Ajustes</span></NavLink>
        {repo.modo === 'local' && <p className="modo-local solo-escritorio">Modo local: los datos quedan en este dispositivo.</p>}
      </nav>
      <div className="atajos-movil">
        <NavLink to="/calculadora" className="boton-icono" aria-label="Calculadora de plazos"><Icono nombre="calculadora" /></NavLink>
        <NavLink to="/ajustes" className="boton-icono" aria-label="Ajustes"><Icono nombre="ajustes" /></NavLink>
      </div>
      <main id="contenido" className="contenido">
        {error ? (
          <div className="vacio">
            <h3>No pudimos cargar tus datos</h3>
            <p>{error}</p>
            <button type="button" className="boton" onClick={() => recargar()}>Reintentar</button>
          </div>
        ) : cargando ? (
          <p className="nota" aria-busy="true">Cargando…</p>
        ) : (
          <Routes>
            <Route path="/" element={<Hoy />} />
            <Route path="/causas" element={<ListaCausas />} />
            <Route path="/causas/:id" element={<DetalleCausa />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/calculadora" element={<Calculadora />} />
            <Route path="/clientes" element={<ListaClientes />} />
            <Route path="/clientes/:id" element={<DetalleCliente />} />
            <Route path="/honorarios" element={<Honorarios />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      <Avisos />
      <Confirmador />
      <RevisorDeVencimientos />
    </div>
  );
}

function ConRepositorio() {
  const { usuario, estudioId, cargando, error } = useSesion();
  const repo: Repositorio | null = useMemo(() => {
    if (!supabase) {
      const local = new RepositorioLocal();
      // En la demo pública (VITE_DEMO=1) se arranca con datos de ejemplo.
      if (import.meta.env.VITE_DEMO === '1' && local.estaVacio()) local.reemplazarTodo(datosDeEjemplo());
      return local;
    }
    return estudioId ? new RepositorioSupabase(supabase, estudioId) : null;
  }, [estudioId]);

  if (supabase) {
    if (cargando) return <p className="nota centrado" aria-busy="true">Cargando…</p>;
    if (!usuario) return <Ingresar />;
    if (!repo) return <p className="nota centrado alerta">{error ?? 'Tu cuenta no tiene un estudio asignado. Escribinos a soporte.'}</p>;
  }
  return (
    <ProveedorDatos repo={repo!} key={repo!.estudioId}>
      <Estructura />
    </ProveedorDatos>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ProveedorSesion>
        <ConRepositorio />
      </ProveedorSesion>
    </HashRouter>
  );
}
