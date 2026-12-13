// Cálculos de honorarios, WhatsApp y textos que usan varias pantallas.

import type { Causa, Cliente, Evento, Honorario, Pago } from './types';
import { cuandoRelativo, fechaLarga, sumarDias, type Fecha } from './fechas';

export function pesos(n: number): string {
  return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
}

export interface Cuota {
  numero: number;
  vence: Fecha;
  monto: number;
}

function sumarMeses(f: Fecha, meses: number): Fecha {
  const [a, m, d] = f.split('-').map(Number);
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

/** Cuotas mensuales iguales; la última absorbe el redondeo. */
export function cuotasDe(h: Honorario): Cuota[] {
  const n = Math.max(1, Math.floor(h.cuotas));
  const base = Math.floor(h.monto_total / n);
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1,
    vence: sumarMeses(h.primera_cuota, i),
    monto: i === n - 1 ? h.monto_total - base * (n - 1) : base,
  }));
}

export interface EstadoHonorario {
  pagado: number;
  saldo: number;
  /** Monto de cuotas vencidas que todavía no se cubrió con pagos. */
  vencido: number;
  proximaCuota: Cuota | null;
}

export function estadoHonorario(h: Honorario, pagos: Pago[], hoy: Fecha): EstadoHonorario {
  const pagado = pagos.filter((p) => p.honorario_id === h.id).reduce((a, p) => a + Number(p.monto), 0);
  const saldo = Math.max(0, Number(h.monto_total) - pagado);
  const cuotas = cuotasDe({ ...h, monto_total: Number(h.monto_total) });
  let acumulado = 0;
  let exigible = 0;
  let proximaCuota: Cuota | null = null;
  for (const c of cuotas) {
    acumulado += c.monto;
    if (c.vence <= hoy) exigible = acumulado;
    else if (!proximaCuota && acumulado > pagado) proximaCuota = c;
  }
  return { pagado, saldo, vencido: Math.max(0, exigible - pagado), proximaCuota };
}

/** Deja sólo dígitos; si es un celular argentino sin código de país, agrega 549. */
export function normalizarTelefono(t: string): string {
  let d = t.replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) return d;
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) return `549${d}`;
  return d;
}

export function enlaceWhatsApp(telefono: string, texto: string): string {
  const num = normalizarTelefono(telefono);
  const q = encodeURIComponent(texto);
  return num ? `https://wa.me/${num}?text=${q}` : `https://wa.me/?text=${q}`;
}

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? '';
}

/** Mensaje en lenguaje simple con el estado de las causas del cliente. */
export function mensajeEstadoCliente(cliente: Cliente, causas: Causa[], eventos: Evento[], hoy: Fecha): string {
  const propias = causas.filter((c) => c.cliente_id === cliente.id && c.estado !== 'archivada');
  const saludo = `Hola ${primerNombre(cliente.nombre)}, te cuento cómo vienen tus temas:`;
  if (propias.length === 0) return `Hola ${primerNombre(cliente.nombre)}, ¿cómo estás? Te escribo para ponernos al día.`;
  const lineas = propias.map((c) => {
    const prox = eventos
      .filter((e) => e.causa_id === c.id && !e.completado && e.fecha >= hoy)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
    const nombre = c.caratula.length > 60 ? `${c.caratula.slice(0, 57)}...` : c.caratula;
    if (!prox) return `• ${nombre}: en trámite, sin novedades pendientes por ahora.`;
    if (prox.tipo === 'audiencia') {
      return `• ${nombre}: tenemos audiencia el ${fechaLarga(prox.fecha)}${prox.hora ? ` a las ${prox.hora}` : ''}.`;
    }
    return `• ${nombre}: estamos trabajando en "${prox.titulo}" (${cuandoRelativo(prox.fecha, hoy).toLowerCase()}).`;
  });
  return [saludo, ...lineas, 'Cualquier novedad te aviso. Saludos.'].join('\n');
}

export function mensajeRecordatorioPago(cliente: Cliente, monto: number, vence: Fecha | null): string {
  const cuando = vence ? ` con vencimiento el ${fechaLarga(vence)}` : '';
  return `Hola ${primerNombre(cliente.nombre)}, te recuerdo el pago de honorarios de ${pesos(monto)}${cuando}. ¡Gracias!`;
}

/** Fecha de aviso previo: 3 días corridos antes del vencimiento. */
export function fechaAvisoPrevio(vence: Fecha): Fecha {
  return sumarDias(vence, -3);
}
