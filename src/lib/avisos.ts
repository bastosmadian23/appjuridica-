// Avisos del navegador. Mientras la app está abierta (o instalada y en segundo plano
// reciente) revisa los vencimientos y avisa 3 días antes, el día anterior y el mismo día.
// Los avisos con la app cerrada necesitan notificaciones push desde un servidor:
// quedan para la etapa con Supabase Edge Functions.

import type { Causa, Evento } from './types';
import { diferenciaDias, hoy } from './fechas';

const CLAVE = 'app-juridica:avisos-enviados';

export function avisosDisponibles(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function avisosActivados(): boolean {
  return avisosDisponibles() && Notification.permission === 'granted';
}

export async function pedirPermisoAvisos(): Promise<boolean> {
  if (!avisosDisponibles()) return false;
  const r = await Notification.requestPermission();
  return r === 'granted';
}

function enviados(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

/** Qué avisos corresponden hoy: 3 días antes, el día anterior y el mismo día. */
export function avisosPendientes(eventos: Evento[], causas: Causa[], dia = hoy()) {
  const res: { clave: string; titulo: string; cuerpo: string }[] = [];
  for (const e of eventos) {
    if (e.completado) continue;
    const faltan = diferenciaDias(dia, e.fecha);
    if (![0, 1, 3].includes(faltan)) continue;
    const causa = causas.find((c) => c.id === e.causa_id);
    const cuando = faltan === 0 ? 'HOY' : faltan === 1 ? 'mañana' : 'en 3 días';
    res.push({
      clave: `${e.id}:${e.fecha}:${faltan}`,
      titulo: `${e.tipo === 'audiencia' ? 'Audiencia' : 'Vence'} ${cuando}: ${e.titulo}`,
      cuerpo: causa ? causa.caratula : 'Sin causa asociada',
    });
  }
  return res;
}

export async function revisarYAvisar(eventos: Evento[], causas: Causa[]) {
  if (!avisosActivados()) return;
  const ya = enviados();
  const nuevos = avisosPendientes(eventos, causas).filter((a) => !ya.has(a.clave));
  if (nuevos.length === 0) return;
  const reg = await navigator.serviceWorker?.getRegistration?.();
  for (const a of nuevos) {
    const opciones = { body: a.cuerpo, tag: a.clave, icon: 'icono-192.png' };
    if (reg) await reg.showNotification(a.titulo, opciones);
    else new Notification(a.titulo, opciones);
    ya.add(a.clave);
  }
  localStorage.setItem(CLAVE, JSON.stringify([...ya].slice(-500)));
}
