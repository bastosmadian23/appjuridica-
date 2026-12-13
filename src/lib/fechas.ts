// Fechas, feriados y cálculo de plazos procesales en días hábiles.
// Todas las fechas se manejan como texto 'YYYY-MM-DD' y se calculan en UTC
// para que los cambios de horario no muevan un día.

import type { Jurisdiccion } from './types';

export type Fecha = string; // 'YYYY-MM-DD'

export function aFecha(d: Date): Fecha {
  return d.toISOString().slice(0, 10);
}

export function desdeFecha(f: Fecha): Date {
  const [a, m, d] = f.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export function hoy(): Fecha {
  const d = new Date();
  return aFecha(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}

export function sumarDias(f: Fecha, n: number): Fecha {
  const d = desdeFecha(f);
  d.setUTCDate(d.getUTCDate() + n);
  return aFecha(d);
}

export function diferenciaDias(desde: Fecha, hasta: Fecha): number {
  return Math.round((desdeFecha(hasta).getTime() - desdeFecha(desde).getTime()) / 86_400_000);
}

export function esFechaValida(f: string): f is Fecha {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  return aFecha(desdeFecha(f)) === f;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function fechaLarga(f: Fecha): string {
  const d = desdeFecha(f);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function fechaCorta(f: Fecha): string {
  const d = desdeFecha(f);
  return `${DIAS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

/** "Hoy", "Mañana", "En 3 días", "Hace 2 días" */
export function cuandoRelativo(f: Fecha, referencia: Fecha = hoy()): string {
  const n = diferenciaDias(referencia, f);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n > 1 && n < 7) return DIAS[desdeFecha(f).getUTCDay()].replace(/^./, (c) => c.toUpperCase());
  if (n > 0) return `En ${n} días`;
  return `Hace ${-n} días`;
}

// ---------------------------------------------------------------- Feriados

export interface Feriado {
  fecha: Fecha;
  nombre: string;
  tipo: 'feriado' | 'no_laborable';
}

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher). */
export function pascua(anio: number): Fecha {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

// Calendario oficial 2026, con los traslados y los días no laborables decretados.
const FERIADOS_2026: Feriado[] = [
  { fecha: '2026-01-01', nombre: 'Año Nuevo', tipo: 'feriado' },
  { fecha: '2026-02-16', nombre: 'Carnaval', tipo: 'feriado' },
  { fecha: '2026-02-17', nombre: 'Carnaval', tipo: 'feriado' },
  { fecha: '2026-03-23', nombre: 'Día no laborable con fines turísticos', tipo: 'no_laborable' },
  { fecha: '2026-03-24', nombre: 'Día de la Memoria por la Verdad y la Justicia', tipo: 'feriado' },
  { fecha: '2026-04-02', nombre: 'Día del Veterano y de los Caídos en Malvinas / Jueves Santo', tipo: 'feriado' },
  { fecha: '2026-04-03', nombre: 'Viernes Santo', tipo: 'feriado' },
  { fecha: '2026-05-01', nombre: 'Día del Trabajador', tipo: 'feriado' },
  { fecha: '2026-05-25', nombre: 'Revolución de Mayo', tipo: 'feriado' },
  { fecha: '2026-06-15', nombre: 'Paso a la Inmortalidad de Güemes (trasladado)', tipo: 'feriado' },
  { fecha: '2026-06-20', nombre: 'Paso a la Inmortalidad de Belgrano', tipo: 'feriado' },
  { fecha: '2026-07-09', nombre: 'Día de la Independencia', tipo: 'feriado' },
  { fecha: '2026-07-10', nombre: 'Día no laborable con fines turísticos', tipo: 'no_laborable' },
  { fecha: '2026-08-17', nombre: 'Paso a la Inmortalidad de San Martín', tipo: 'feriado' },
  { fecha: '2026-10-12', nombre: 'Día del Respeto a la Diversidad Cultural', tipo: 'feriado' },
  { fecha: '2026-11-23', nombre: 'Día de la Soberanía Nacional (trasladado)', tipo: 'feriado' },
  { fecha: '2026-12-07', nombre: 'Día no laborable con fines turísticos', tipo: 'no_laborable' },
  { fecha: '2026-12-08', nombre: 'Inmaculada Concepción de María', tipo: 'feriado' },
  { fecha: '2026-12-25', nombre: 'Navidad', tipo: 'feriado' },
];

/**
 * Feriados de un año. 2026 usa el calendario oficial. Para otros años se calculan
 * los inamovibles, Carnaval y Semana Santa, y los trasladables en su fecha original:
 * hay que revisarlos cuando se publique el decreto del año.
 */
export function feriadosDelAnio(anio: number): Feriado[] {
  if (anio === 2026) return FERIADOS_2026;
  const p = pascua(anio);
  const f = (mmdd: string, nombre: string): Feriado => ({ fecha: `${anio}-${mmdd}`, nombre, tipo: 'feriado' });
  const lista: Feriado[] = [
    f('01-01', 'Año Nuevo'),
    { fecha: sumarDias(p, -48), nombre: 'Carnaval', tipo: 'feriado' },
    { fecha: sumarDias(p, -47), nombre: 'Carnaval', tipo: 'feriado' },
    f('03-24', 'Día de la Memoria por la Verdad y la Justicia'),
    f('04-02', 'Día del Veterano y de los Caídos en Malvinas'),
    { fecha: sumarDias(p, -3), nombre: 'Jueves Santo', tipo: 'feriado' },
    { fecha: sumarDias(p, -2), nombre: 'Viernes Santo', tipo: 'feriado' },
    f('05-01', 'Día del Trabajador'),
    f('05-25', 'Revolución de Mayo'),
    f('06-17', 'Paso a la Inmortalidad de Güemes'),
    f('06-20', 'Paso a la Inmortalidad de Belgrano'),
    f('07-09', 'Día de la Independencia'),
    f('08-17', 'Paso a la Inmortalidad de San Martín'),
    f('10-12', 'Día del Respeto a la Diversidad Cultural'),
    f('11-20', 'Día de la Soberanía Nacional'),
    f('12-08', 'Inmaculada Concepción de María'),
    f('12-25', 'Navidad'),
  ];
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export const ANIOS_CON_CALENDARIO_OFICIAL = [2026];

// ---------------------------------------------------------------- Días hábiles

export interface DiaInhabilExtra {
  fecha: Fecha;
  motivo: string;
  jurisdiccion: Jurisdiccion | 'todas';
}

export interface OpcionesCalendario {
  jurisdiccion: Jurisdiccion;
  /** Días inhábiles decretados por acordada, ferias de invierno, caídas del sistema, etc. */
  extras?: DiaInhabilExtra[];
  /** La feria judicial de enero. Activada por defecto. */
  feriaEnero?: boolean;
}

export type MotivoInhabil =
  | { tipo: 'fin_de_semana' }
  | { tipo: 'feriado'; nombre: string }
  | { tipo: 'feria'; nombre: string }
  | { tipo: 'extra'; nombre: string };

const cacheFeriados = new Map<number, Map<Fecha, Feriado>>();
function feriadosIndexados(anio: number): Map<Fecha, Feriado> {
  let m = cacheFeriados.get(anio);
  if (!m) {
    m = new Map(feriadosDelAnio(anio).map((f) => [f.fecha, f]));
    cacheFeriados.set(anio, m);
  }
  return m;
}

/** Devuelve por qué un día es inhábil, o null si es hábil. */
export function motivoInhabil(f: Fecha, op: OpcionesCalendario): MotivoInhabil | null {
  const d = desdeFecha(f);
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return { tipo: 'fin_de_semana' };
  const fer = feriadosIndexados(d.getUTCFullYear()).get(f);
  if (fer) return { tipo: 'feriado', nombre: fer.nombre };
  if ((op.feriaEnero ?? true) && d.getUTCMonth() === 0) return { tipo: 'feria', nombre: 'Feria judicial de enero' };
  const extra = op.extras?.find(
    (e) => e.fecha === f && (e.jurisdiccion === 'todas' || e.jurisdiccion === op.jurisdiccion),
  );
  if (extra) return { tipo: 'extra', nombre: extra.motivo };
  return null;
}

export function esHabil(f: Fecha, op: OpcionesCalendario): boolean {
  return motivoInhabil(f, op) === null;
}

export function siguienteHabil(f: Fecha, op: OpcionesCalendario): Fecha {
  let d = sumarDias(f, 1);
  while (!esHabil(d, op)) d = sumarDias(d, 1);
  return d;
}

export interface ResultadoPlazo {
  vence: Fecha;
  /** Primer día del cómputo (el día hábil siguiente a la notificación). */
  empieza: Fecha;
  /** Día del plazo de gracia (cargo): primeras horas del día hábil siguiente al vencimiento. */
  diaDeGracia: Fecha;
  /** Días inhábiles que se saltearon dentro del cómputo, con su motivo. */
  salteados: { fecha: Fecha; motivo: string }[];
}

function describirMotivo(m: MotivoInhabil): string {
  return m.tipo === 'fin_de_semana' ? 'Fin de semana' : m.nombre;
}

/**
 * Calcula el vencimiento de un plazo en días hábiles.
 * No se cuenta el día de la notificación: el cómputo empieza el día hábil siguiente.
 */
export function calcularPlazo(notificadoEl: Fecha, diasHabiles: number, op: OpcionesCalendario): ResultadoPlazo {
  if (!esFechaValida(notificadoEl)) throw new Error('Fecha de notificación inválida');
  if (!Number.isInteger(diasHabiles) || diasHabiles < 1 || diasHabiles > 365) {
    throw new Error('Los días hábiles tienen que ser un número entero entre 1 y 365');
  }
  const salteados: ResultadoPlazo['salteados'] = [];
  let d = notificadoEl;
  let contados = 0;
  let empieza: Fecha | null = null;
  while (contados < diasHabiles) {
    d = sumarDias(d, 1);
    const m = motivoInhabil(d, op);
    if (m) {
      salteados.push({ fecha: d, motivo: describirMotivo(m) });
    } else {
      contados++;
      if (!empieza) empieza = d;
    }
  }
  return { vence: d, empieza: empieza!, diaDeGracia: siguienteHabil(d, op), salteados };
}

/** Días hábiles que faltan desde hoy hasta la fecha (0 si es hoy o ya pasó). */
export function habilesHasta(f: Fecha, op: OpcionesCalendario, desde: Fecha = hoy()): number {
  if (f <= desde) return 0;
  let n = 0;
  let d = desde;
  while (d < f) {
    d = sumarDias(d, 1);
    if (esHabil(d, op)) n++;
  }
  return n;
}
