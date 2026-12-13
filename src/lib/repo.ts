// Capa de datos. La app habla con un "repositorio" y no sabe si los datos están
// en el navegador (modo local) o en Supabase (modo nube, con cuentas y estudios).

import type { SupabaseClient } from '@supabase/supabase-js';
import type { ID, NombreTabla, Tablas } from './types';
import { NOMBRES_TABLAS } from './types';

export type Fila<T extends NombreTabla> = Tablas[T];
export type Cambios<T extends NombreTabla> = Partial<Omit<Fila<T>, 'id' | 'estudio_id' | 'creado_en'>>;
export type Alta<T extends NombreTabla> = Omit<Fila<T>, 'id' | 'estudio_id' | 'creado_en'>;

export type Datos = { [K in NombreTabla]: Fila<K>[] };

export interface Repositorio {
  readonly modo: 'local' | 'nube';
  readonly estudioId: ID;
  cargarTodo(): Promise<Datos>;
  crear<T extends NombreTabla>(tabla: T, fila: Alta<T>): Promise<Fila<T>>;
  crearVarios<T extends NombreTabla>(tabla: T, filas: Alta<T>[]): Promise<Fila<T>[]>;
  actualizar<T extends NombreTabla>(tabla: T, id: ID, cambios: Cambios<T>): Promise<Fila<T>>;
  borrar(tabla: NombreTabla, id: ID): Promise<void>;
}

export function datosVacios(): Datos {
  return { clientes: [], causas: [], eventos: [], honorarios: [], pagos: [], dias_inhabiles: [] };
}

export function nuevoId(): ID {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------- Modo local

const CLAVE_LOCAL = 'app-juridica:datos:v1';

export class RepositorioLocal implements Repositorio {
  readonly modo = 'local' as const;
  readonly estudioId = 'local';
  private datos: Datos;
  private almacen: Storage;

  constructor(almacen: Storage = localStorage) {
    this.almacen = almacen;
    this.datos = this.leer();
  }

  private leer(): Datos {
    try {
      const crudo = this.almacen.getItem(CLAVE_LOCAL);
      if (!crudo) return datosVacios();
      const parsed = JSON.parse(crudo) as Partial<Datos>;
      const base = datosVacios();
      for (const t of NOMBRES_TABLAS) {
        if (Array.isArray(parsed[t])) (base[t] as unknown[]) = parsed[t] as unknown[];
      }
      return base;
    } catch {
      return datosVacios();
    }
  }

  private guardar() {
    this.almacen.setItem(CLAVE_LOCAL, JSON.stringify(this.datos));
  }

  async cargarTodo(): Promise<Datos> {
    return structuredClone(this.datos);
  }

  private armar<T extends NombreTabla>(fila: Alta<T>): Fila<T> {
    return { ...fila, id: nuevoId(), estudio_id: this.estudioId, creado_en: new Date().toISOString() } as Fila<T>;
  }

  async crear<T extends NombreTabla>(tabla: T, fila: Alta<T>): Promise<Fila<T>> {
    const nueva = this.armar<T>(fila);
    (this.datos[tabla] as Fila<T>[]).push(nueva);
    this.guardar();
    return structuredClone(nueva);
  }

  async crearVarios<T extends NombreTabla>(tabla: T, filas: Alta<T>[]): Promise<Fila<T>[]> {
    const nuevas = filas.map((f) => this.armar<T>(f));
    (this.datos[tabla] as Fila<T>[]).push(...nuevas);
    this.guardar();
    return structuredClone(nuevas);
  }

  async actualizar<T extends NombreTabla>(tabla: T, id: ID, cambios: Cambios<T>): Promise<Fila<T>> {
    const lista = this.datos[tabla] as Fila<T>[];
    const i = lista.findIndex((f) => f.id === id);
    if (i < 0) throw new Error('No se encontró el registro');
    lista[i] = { ...lista[i], ...cambios };
    this.guardar();
    return structuredClone(lista[i]);
  }

  async borrar(tabla: NombreTabla, id: ID): Promise<void> {
    (this.datos[tabla] as { id: ID }[]) = (this.datos[tabla] as { id: ID }[]).filter((f) => f.id !== id);
    this.guardar();
  }

  estaVacio(): boolean {
    return NOMBRES_TABLAS.every((t) => this.datos[t].length === 0);
  }

  /** Reemplaza todo (lo usan los datos de ejemplo y el borrado total). */
  reemplazarTodo(datos: Datos) {
    this.datos = structuredClone(datos);
    this.guardar();
  }
}

// ---------------------------------------------------------------- Modo nube

export class RepositorioSupabase implements Repositorio {
  readonly modo = 'nube' as const;
  readonly estudioId: ID;
  private sb: SupabaseClient;

  constructor(sb: SupabaseClient, estudioId: ID) {
    this.sb = sb;
    this.estudioId = estudioId;
  }

  async cargarTodo(): Promise<Datos> {
    const datos = datosVacios();
    const resultados = await Promise.all(
      NOMBRES_TABLAS.map((t) => this.sb.from(t).select('*').eq('estudio_id', this.estudioId).order('creado_en')),
    );
    resultados.forEach((r, i) => {
      if (r.error) throw new Error(r.error.message);
      (datos[NOMBRES_TABLAS[i]] as unknown[]) = r.data ?? [];
    });
    return datos;
  }

  async crear<T extends NombreTabla>(tabla: T, fila: Alta<T>): Promise<Fila<T>> {
    const [nueva] = await this.crearVarios(tabla, [fila]);
    return nueva;
  }

  async crearVarios<T extends NombreTabla>(tabla: T, filas: Alta<T>[]): Promise<Fila<T>[]> {
    if (filas.length === 0) return [];
    const { data, error } = await this.sb
      .from(tabla)
      .insert(filas.map((f) => ({ ...f, estudio_id: this.estudioId })))
      .select('*');
    if (error) throw new Error(error.message);
    return data as Fila<T>[];
  }

  async actualizar<T extends NombreTabla>(tabla: T, id: ID, cambios: Cambios<T>): Promise<Fila<T>> {
    const { data, error } = await this.sb
      .from(tabla)
      .update(cambios as never)
      .eq('id', id)
      .eq('estudio_id', this.estudioId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Fila<T>;
  }

  async borrar(tabla: NombreTabla, id: ID): Promise<void> {
    const { error } = await this.sb.from(tabla).delete().eq('id', id).eq('estudio_id', this.estudioId);
    if (error) throw new Error(error.message);
  }
}
