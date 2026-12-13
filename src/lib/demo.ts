// Datos de ejemplo para probar la app sin cargar nada. Las fechas se arman
// alrededor de hoy para que la pantalla "Hoy" siempre tenga algo para mostrar.

import { calcularPlazo, hoy, sumarDias } from './fechas';
import { nuevoId, type Datos } from './repo';

export function datosDeEjemplo(): Datos {
  const h = hoy();
  const base = (estudio_id = 'local') => ({ id: nuevoId(), estudio_id, creado_en: new Date().toISOString() });

  const gomez = { ...base(), nombre: 'Martín Gómez', telefono: '1155550101', email: 'martin@ejemplo.com', documento: '30111222', notas: '' };
  const perez = { ...base(), nombre: 'Laura Pérez', telefono: '1155550102', email: '', documento: '28999888', notas: 'Prefiere que le escriban a la tarde.' };
  const ruiz = { ...base(), nombre: 'Sergio Ruiz', telefono: '2215550103', email: '', documento: '33444555', notas: '' };

  const c1 = { ...base(), caratula: 'Gómez, Martín c/ Transportes Sur S.A. s/ daños y perjuicios', expediente: 'CIV 45123/2025', jurisdiccion: 'nacional' as const, fuero: 'Civil', juzgado: 'Juzgado Nacional en lo Civil N.º 45', cliente_id: gomez.id, estado: 'activa' as const, notas: '' };
  const c2 = { ...base(), caratula: 'Pérez, Laura s/ sucesión ab intestato', expediente: 'CIV 3381/2026', jurisdiccion: 'nacional' as const, fuero: 'Civil', juzgado: 'Juzgado Nacional en lo Civil N.º 12', cliente_id: perez.id, estado: 'activa' as const, notas: '' };
  const c3 = { ...base(), caratula: 'Ruiz, Sergio c/ Fábrica Norte S.R.L. s/ despido', expediente: 'LP-4410-2026', jurisdiccion: 'buenos_aires' as const, fuero: 'Laboral', juzgado: 'Tribunal de Trabajo N.º 2 de La Plata', cliente_id: ruiz.id, estado: 'activa' as const, notas: '' };

  const ev = (causa_id: string, tipo: 'plazo' | 'audiencia' | 'tarea', titulo: string, dias: number, hora = '', lugar = '') => ({
    ...base(), causa_id, tipo, titulo, fecha: dias === 0 ? h : calcularPlazo(h, dias, { jurisdiccion: 'nacional' }).vence, hora, lugar, notificado_el: null, dias_habiles: null, completado: false,
  });

  const hon1 = { ...base(), cliente_id: gomez.id, causa_id: c1.id, concepto: 'Honorarios iniciales', monto_total: 720000, cuotas: 4, primera_cuota: sumarDias(h, -45) };
  const hon2 = { ...base(), cliente_id: perez.id, causa_id: c2.id, concepto: 'Anticipo sucesión', monto_total: 250000, cuotas: 1, primera_cuota: sumarDias(h, 5) };

  return {
    clientes: [gomez, perez, ruiz],
    causas: [c1, c2, c3],
    eventos: [
      ev(c1.id, 'plazo', 'Contestar traslado de la pericia', 0),
      ev(c3.id, 'audiencia', 'Audiencia de vista de causa', 0, '10:30', 'Tribunal de Trabajo N.º 2, calle 47 N.º 829, La Plata'),
      ev(c2.id, 'tarea', 'Publicar edictos', 2),
      ev(c1.id, 'plazo', 'Expresar agravios', 4),
      ev(c3.id, 'plazo', 'Ofrecer prueba', 8),
    ],
    honorarios: [hon1, hon2],
    pagos: [{ ...base(), honorario_id: hon1.id, monto: 180000, fecha: sumarDias(h, -2), medio: 'transferencia' as const, nota: 'Cuota 1' }],
    dias_inhabiles: [],
  };
}
