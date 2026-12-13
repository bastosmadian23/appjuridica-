import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Alta, Cambios, Datos, Fila, Repositorio } from '../lib/repo';
import { datosVacios } from '../lib/repo';
import type { ID, Jurisdiccion, NombreTabla } from '../lib/types';
import type { OpcionesCalendario } from '../lib/fechas';

interface Aviso {
  id: number;
  texto: string;
  tipo: 'ok' | 'error';
}

interface ContextoDatos {
  repo: Repositorio;
  datos: Datos;
  cargando: boolean;
  error: string | null;
  recargar(): Promise<void>;
  crear<T extends NombreTabla>(tabla: T, fila: Alta<T>): Promise<Fila<T> | null>;
  crearVarios<T extends NombreTabla>(tabla: T, filas: Alta<T>[]): Promise<Fila<T>[]>;
  actualizar<T extends NombreTabla>(tabla: T, id: ID, cambios: Cambios<T>): Promise<void>;
  borrar(tabla: NombreTabla, id: ID): Promise<void>;
  calendario(j: Jurisdiccion): OpcionesCalendario;
  avisos: Aviso[];
  avisar(texto: string, tipo?: Aviso['tipo']): void;
}

const Ctx = createContext<ContextoDatos | null>(null);

export function ProveedorDatos({ repo, children }: { repo: Repositorio; children: ReactNode }) {
  const [datos, setDatos] = useState<Datos>(datosVacios);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  const avisar = useCallback((texto: string, tipo: Aviso['tipo'] = 'ok') => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a, { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4000);
  }, []);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      setDatos(await repo.cargarTodo());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los datos');
    } finally {
      setCargando(false);
    }
  }, [repo]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const fallo = useCallback((e: unknown) => {
    avisar(e instanceof Error ? `No se pudo guardar: ${e.message}` : 'No se pudo guardar', 'error');
  }, [avisar]);

  const crear = useCallback(async <T extends NombreTabla>(tabla: T, fila: Alta<T>) => {
    try {
      const nueva = await repo.crear(tabla, fila);
      setDatos((d) => ({ ...d, [tabla]: [...d[tabla], nueva] }));
      return nueva;
    } catch (e) {
      fallo(e);
      return null;
    }
  }, [repo, fallo]);

  const crearVarios = useCallback(async <T extends NombreTabla>(tabla: T, filas: Alta<T>[]) => {
    try {
      const nuevas = await repo.crearVarios(tabla, filas);
      setDatos((d) => ({ ...d, [tabla]: [...d[tabla], ...nuevas] }));
      return nuevas;
    } catch (e) {
      fallo(e);
      return [];
    }
  }, [repo, fallo]);

  const actualizar = useCallback(async <T extends NombreTabla>(tabla: T, id: ID, cambios: Cambios<T>) => {
    try {
      const fila = await repo.actualizar(tabla, id, cambios);
      setDatos((d) => ({ ...d, [tabla]: (d[tabla] as Fila<T>[]).map((f) => (f.id === id ? fila : f)) }));
    } catch (e) {
      fallo(e);
    }
  }, [repo, fallo]);

  const borrar = useCallback(async (tabla: NombreTabla, id: ID) => {
    try {
      await repo.borrar(tabla, id);
      // Reflejamos en pantalla lo que la base hace en cascada.
      setDatos((d) => {
        const n = { ...d, [tabla]: (d[tabla] as { id: ID }[]).filter((f) => f.id !== id) } as Datos;
        if (tabla === 'causas') {
          n.eventos = n.eventos.filter((e) => e.causa_id !== id);
          n.honorarios = n.honorarios.map((h) => (h.causa_id === id ? { ...h, causa_id: null } : h));
        }
        if (tabla === 'clientes') {
          n.causas = n.causas.map((c) => (c.cliente_id === id ? { ...c, cliente_id: null } : c));
          n.honorarios = n.honorarios.map((h) => (h.cliente_id === id ? { ...h, cliente_id: null } : h));
        }
        if (tabla === 'honorarios') n.pagos = n.pagos.filter((p) => p.honorario_id !== id);
        return n;
      });
    } catch (e) {
      fallo(e);
    }
  }, [repo, fallo]);

  const calendario = useCallback(
    (jurisdiccion: Jurisdiccion): OpcionesCalendario => ({ jurisdiccion, extras: datos.dias_inhabiles }),
    [datos.dias_inhabiles],
  );

  const valor = useMemo(
    () => ({ repo, datos, cargando, error, recargar, crear, crearVarios, actualizar, borrar, calendario, avisos, avisar }),
    [repo, datos, cargando, error, recargar, crear, crearVarios, actualizar, borrar, calendario, avisos, avisar],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useDatos(): ContextoDatos {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDatos fuera de ProveedorDatos');
  return c;
}
