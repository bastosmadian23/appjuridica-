import { describe, expect, it } from 'vitest';
import { calcularPlazo, cuandoRelativo, esFechaValida, esHabil, feriadosDelAnio, habilesHasta, motivoInhabil, pascua, siguienteHabil } from './fechas';

const nacional = { jurisdiccion: 'nacional' as const };

describe('pascua', () => {
  it('calcula domingos de Pascua conocidos', () => {
    expect(pascua(2026)).toBe('2026-04-05');
    expect(pascua(2027)).toBe('2027-03-28');
    expect(pascua(2025)).toBe('2025-04-20');
  });
});

describe('feriados', () => {
  it('2026 usa el calendario oficial con traslados', () => {
    const f = feriadosDelAnio(2026).map((x) => x.fecha);
    expect(f).toContain('2026-06-15'); // Güemes trasladado
    expect(f).toContain('2026-11-23'); // Soberanía trasladado
    expect(f).toContain('2026-12-07'); // no laborable turístico
    expect(f).not.toContain('2026-06-17');
  });
  it('otros años calculan Carnaval y Semana Santa', () => {
    const f = feriadosDelAnio(2027).map((x) => x.fecha);
    expect(f).toContain('2027-02-08');
    expect(f).toContain('2027-02-09');
    expect(f).toContain('2027-03-26');
  });
});

describe('días hábiles', () => {
  it('sábado, domingo, feriado y feria de enero son inhábiles', () => {
    expect(esHabil('2026-12-12', nacional)).toBe(false); // sábado
    expect(esHabil('2026-12-13', nacional)).toBe(false); // domingo
    expect(esHabil('2026-12-08', nacional)).toBe(false); // feriado
    expect(esHabil('2027-01-15', nacional)).toBe(false); // feria
    expect(esHabil('2026-12-14', nacional)).toBe(true);
  });
  it('la feria de enero se puede desactivar', () => {
    expect(esHabil('2027-01-15', { ...nacional, feriaEnero: false })).toBe(true);
  });
  it('respeta días inhábiles extra por jurisdicción', () => {
    const extras = [{ fecha: '2026-12-15', motivo: 'Caída del sistema', jurisdiccion: 'buenos_aires' as const }];
    expect(esHabil('2026-12-15', { jurisdiccion: 'buenos_aires', extras })).toBe(false);
    expect(esHabil('2026-12-15', { jurisdiccion: 'nacional', extras })).toBe(true);
    expect(motivoInhabil('2026-12-15', { jurisdiccion: 'buenos_aires', extras })).toEqual({ tipo: 'extra', nombre: 'Caída del sistema' });
  });
});

describe('calcularPlazo', () => {
  it('no cuenta el día de la notificación', () => {
    // Notificado lunes 14/12/2026, 1 día: vence martes 15.
    expect(calcularPlazo('2026-12-14', 1, nacional).vence).toBe('2026-12-15');
  });
  it('saltea fin de semana y Navidad', () => {
    // Viernes 18/12: 21, 22, 23, 24 hábiles; 25 feriado; 26-27 finde; 28 quinto día.
    const r = calcularPlazo('2026-12-18', 5, nacional);
    expect(r.vence).toBe('2026-12-28');
    expect(r.empieza).toBe('2026-12-21');
    expect(r.salteados.map((s) => s.fecha)).toEqual(['2026-12-19', '2026-12-20', '2026-12-25', '2026-12-26', '2026-12-27']);
  });
  it('saltea toda la feria de enero', () => {
    // Notificado miércoles 30/12/2026: 31/12 es el día 1, el 2.º cae el lunes 1/2/2027.
    const r = calcularPlazo('2026-12-30', 2, nacional);
    expect(r.vence).toBe('2027-02-01');
  });
  it('si la notificación es en día inhábil, el cómputo empieza el primer hábil siguiente', () => {
    expect(calcularPlazo('2026-12-12', 1, nacional).vence).toBe('2026-12-14');
  });
  it('calcula el día de gracia', () => {
    expect(calcularPlazo('2026-12-14', 4, nacional).diaDeGracia).toBe('2026-12-21');
  });
  it('rechaza datos inválidos', () => {
    expect(() => calcularPlazo('2026-02-30', 5, nacional)).toThrow();
    expect(() => calcularPlazo('2026-12-14', 0, nacional)).toThrow();
    expect(() => calcularPlazo('2026-12-14', 2.5, nacional)).toThrow();
  });
});

describe('utilidades', () => {
  it('valida fechas', () => {
    expect(esFechaValida('2026-12-31')).toBe(true);
    expect(esFechaValida('2026-13-01')).toBe(false);
    expect(esFechaValida('31/12/2026')).toBe(false);
  });
  it('siguiente hábil', () => {
    expect(siguienteHabil('2026-12-04', nacional)).toBe('2026-12-09'); // vie → salta finde, 7 no laborable y 8 feriado
  });
  it('hábiles que faltan', () => {
    expect(habilesHasta('2026-12-18', nacional, '2026-12-14')).toBe(4);
    expect(habilesHasta('2026-12-10', nacional, '2026-12-14')).toBe(0);
  });
  it('textos relativos', () => {
    expect(cuandoRelativo('2026-12-14', '2026-12-14')).toBe('Hoy');
    expect(cuandoRelativo('2026-12-15', '2026-12-14')).toBe('Mañana');
    expect(cuandoRelativo('2026-12-30', '2026-12-14')).toBe('En 16 días');
  });
});
