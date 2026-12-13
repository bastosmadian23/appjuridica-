import { describe, expect, it } from 'vitest';
import { cuotasDe, enlaceWhatsApp, estadoHonorario, mensajeEstadoCliente, normalizarTelefono } from './calculos';
import type { Causa, Cliente, Evento, Honorario, Pago } from './types';

const base = { estudio_id: 'e', creado_en: '' };
const hon: Honorario = { ...base, id: 'h', cliente_id: null, causa_id: null, concepto: 'x', monto_total: 1000, cuotas: 3, primera_cuota: '2026-01-31' };
const pago = (monto: number): Pago => ({ ...base, id: String(monto), honorario_id: 'h', monto, fecha: '2026-02-01', medio: 'efectivo', nota: '' });

describe('honorarios', () => {
  it('reparte cuotas y la última absorbe el redondeo', () => {
    const c = cuotasDe(hon);
    expect(c.map((x) => x.monto)).toEqual([333, 333, 334]);
    expect(c.map((x) => x.vence)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
  it('calcula saldo, vencido y próxima cuota', () => {
    const e = estadoHonorario(hon, [pago(200)], '2026-03-01');
    expect(e.pagado).toBe(200);
    expect(e.saldo).toBe(800);
    expect(e.vencido).toBe(466); // vencieron 2 cuotas (666) menos 200 pagados
    expect(e.proximaCuota?.numero).toBe(3);
  });
  it('sin deuda cuando está todo pagado', () => {
    const e = estadoHonorario(hon, [pago(1000)], '2026-12-01');
    expect(e.saldo).toBe(0);
    expect(e.vencido).toBe(0);
    expect(e.proximaCuota).toBeNull();
  });
});

describe('WhatsApp', () => {
  it('normaliza celulares argentinos', () => {
    expect(normalizarTelefono('11 5555-0101')).toBe('5491155550101');
    expect(normalizarTelefono('011 5555 0101')).toBe('5491155550101');
    expect(normalizarTelefono('+54 9 11 5555 0101')).toBe('5491155550101');
    expect(normalizarTelefono('')).toBe('');
  });
  it('arma el enlace con el texto codificado', () => {
    expect(enlaceWhatsApp('1155550101', 'Hola & chau')).toBe('https://wa.me/5491155550101?text=Hola%20%26%20chau');
  });
  it('arma el mensaje de estado en lenguaje simple', () => {
    const cliente: Cliente = { ...base, id: 'c', nombre: 'Laura Pérez', telefono: '', email: '', documento: '', notas: '' };
    const causa: Causa = { ...base, id: 'k', caratula: 'Pérez s/ sucesión', expediente: '', jurisdiccion: 'nacional', fuero: '', juzgado: '', cliente_id: 'c', estado: 'activa', notas: '' };
    const ev: Evento = { ...base, id: 'v', causa_id: 'k', tipo: 'tarea', titulo: 'Publicar edictos', fecha: '2026-12-15', hora: '', lugar: '', notificado_el: null, dias_habiles: null, completado: false };
    const m = mensajeEstadoCliente(cliente, [causa], [ev], '2026-12-14');
    expect(m).toContain('Hola Laura');
    expect(m).toContain('Publicar edictos');
    expect(m).toContain('mañana');
  });
});
