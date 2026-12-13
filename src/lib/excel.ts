// Importar y exportar a Excel. ExcelJS se carga recién cuando se usa,
// para que la app abra rápido en el celular.

import type { Datos } from './repo';
import type { Causa, Cliente, Jurisdiccion } from './types';
import { cuotasDe } from './calculos';

async function cargarExcelJS() {
  const mod = await import('exceljs');
  return (mod.default ?? mod) as typeof import('exceljs');
}

function descargar(buffer: ArrayBuffer, nombre: string) {
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const COLUMNAS_CAUSAS = ['Carátula', 'Expediente', 'Jurisdicción', 'Fuero', 'Juzgado', 'Cliente', 'Teléfono del cliente', 'Estado', 'Notas'];

/** Exporta todos los datos del estudio a un Excel con una hoja por tema. */
export async function exportarTodo(d: Datos) {
  const ExcelJS = await cargarExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'App jurídica';
  const cliente = (id: string | null) => d.clientes.find((c) => c.id === id);
  const causa = (id: string | null) => d.causas.find((c) => c.id === id);

  const hoja = (nombre: string, columnas: string[], filas: (string | number | boolean)[][]) => {
    const ws = wb.addWorksheet(nombre);
    ws.addRow(columnas).font = { bold: true };
    filas.forEach((f) => ws.addRow(f));
    ws.columns.forEach((c) => (c.width = 22));
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };

  hoja('Causas', COLUMNAS_CAUSAS, d.causas.map((c) => [
    c.caratula, c.expediente, c.jurisdiccion, c.fuero, c.juzgado,
    cliente(c.cliente_id)?.nombre ?? '', cliente(c.cliente_id)?.telefono ?? '', c.estado, c.notas,
  ]));
  hoja('Clientes', ['Nombre', 'Teléfono', 'Email', 'DNI / CUIT', 'Notas'], d.clientes.map((c) => [c.nombre, c.telefono, c.email, c.documento, c.notas]));
  hoja('Agenda', ['Fecha', 'Hora', 'Tipo', 'Título', 'Causa', 'Lugar', 'Notificado el', 'Días hábiles', 'Hecho'], d.eventos.map((e) => [
    e.fecha, e.hora, e.tipo, e.titulo, causa(e.causa_id)?.caratula ?? '', e.lugar, e.notificado_el ?? '', e.dias_habiles ?? '', e.completado ? 'Sí' : 'No',
  ]));
  hoja('Honorarios', ['Concepto', 'Cliente', 'Causa', 'Monto total', 'Cuotas', 'Primera cuota', 'Pagado'], d.honorarios.map((h) => [
    h.concepto, cliente(h.cliente_id)?.nombre ?? '', causa(h.causa_id)?.caratula ?? '', Number(h.monto_total), h.cuotas, h.primera_cuota,
    d.pagos.filter((p) => p.honorario_id === h.id).reduce((a, p) => a + Number(p.monto), 0),
  ]));
  hoja('Cuotas', ['Concepto', 'Cliente', 'Cuota', 'Vence', 'Monto'], d.honorarios.flatMap((h) => cuotasDe({ ...h, monto_total: Number(h.monto_total) }).map((c) => [
    h.concepto, cliente(h.cliente_id)?.nombre ?? '', c.numero, c.vence, c.monto,
  ])));
  hoja('Pagos', ['Fecha', 'Concepto', 'Monto', 'Medio', 'Nota'], d.pagos.map((p) => [
    p.fecha, d.honorarios.find((h) => h.id === p.honorario_id)?.concepto ?? '', Number(p.monto), p.medio, p.nota,
  ]));

  const buf = await wb.xlsx.writeBuffer();
  descargar(buf as ArrayBuffer, `estudio-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** Descarga una planilla vacía con las columnas que entiende la importación. */
export async function descargarPlantilla() {
  const ExcelJS = await cargarExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Causas');
  ws.addRow(COLUMNAS_CAUSAS).font = { bold: true };
  ws.addRow(['Gómez c/ Transportes Sur s/ daños', 'CIV 45123/2025', 'nacional', 'Civil', 'Juzgado Civil 45', 'Martín Gómez', '1155550101', 'activa', '']);
  ws.columns.forEach((c) => (c.width = 24));
  const buf = await wb.xlsx.writeBuffer();
  descargar(buf as ArrayBuffer, 'plantilla-causas.xlsx');
}

export interface FilaImportada {
  causa: Omit<Causa, 'id' | 'estudio_id' | 'creado_en' | 'cliente_id'>;
  cliente: Omit<Cliente, 'id' | 'estudio_id' | 'creado_en'> | null;
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const SINONIMOS: Record<string, string[]> = {
  caratula: ['caratula', 'autos', 'causa', 'titulo'],
  expediente: ['expediente', 'expte', 'numero', 'nro', 'nroexpediente', 'numerodeexpediente'],
  jurisdiccion: ['jurisdiccion'],
  fuero: ['fuero', 'materia'],
  juzgado: ['juzgado', 'tribunal', 'organo', 'secretaria'],
  cliente: ['cliente', 'actor', 'nombrecliente'],
  telefono: ['telefono', 'telefonodelcliente', 'celular', 'whatsapp'],
  estado: ['estado'],
  notas: ['notas', 'observaciones', 'comentarios'],
};

function aJurisdiccion(v: string): Jurisdiccion {
  const n = normalizar(v);
  if (n.includes('provincia') || n.includes('bsas') || n.includes('buenosaires') || n.includes('mev') || n === 'pba') return 'buenos_aires';
  if (n.includes('caba') || n.includes('ciudad')) return 'caba';
  if (n.includes('nac') || n.includes('fed') || n.includes('pjn') || n === '') return 'nacional';
  return 'otra';
}

function texto(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object' && 'text' in (v as object)) return String((v as { text: unknown }).text ?? '').trim();
  if (typeof v === 'object' && 'result' in (v as object)) return String((v as { result: unknown }).result ?? '').trim();
  return String(v).trim();
}

/** Lee la primera hoja de un Excel y reconoce las columnas por su nombre. */
export async function leerCausasDeExcel(archivo: File): Promise<{ filas: FilaImportada[]; avisos: string[] }> {
  if (archivo.size > 10 * 1024 * 1024) throw new Error('El archivo supera los 10 MB.');
  const ExcelJS = await cargarExcelJS();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await archivo.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('El archivo no tiene hojas.');

  const encabezado = ws.getRow(1);
  const indice: Record<string, number> = {};
  encabezado.eachCell((cell, col) => {
    const n = normalizar(texto(cell.value));
    for (const [campo, nombres] of Object.entries(SINONIMOS)) {
      if (!(campo in indice) && nombres.includes(n)) indice[campo] = col;
    }
  });
  if (!('caratula' in indice)) {
    throw new Error('No encontré una columna "Carátula". Descargá la plantilla para ver el formato.');
  }

  const filas: FilaImportada[] = [];
  const avisos: string[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const v = (campo: string) => (indice[campo] ? texto(row.getCell(indice[campo]).value) : '');
    const caratula = v('caratula');
    if (!caratula) {
      if (row.actualCellCount > 0) avisos.push(`Fila ${n}: sin carátula, se salteó.`);
      return;
    }
    const estado = normalizar(v('estado'));
    const nombreCliente = v('cliente');
    filas.push({
      causa: {
        caratula: caratula.slice(0, 500),
        expediente: v('expediente'),
        jurisdiccion: aJurisdiccion(v('jurisdiccion')),
        fuero: v('fuero'),
        juzgado: v('juzgado'),
        estado: estado.startsWith('arch') ? 'archivada' : estado.includes('pausa') ? 'en_pausa' : 'activa',
        notas: v('notas'),
      },
      cliente: nombreCliente ? { nombre: nombreCliente.slice(0, 200), telefono: v('telefono'), email: '', documento: '', notas: '' } : null,
    });
  });
  if (filas.length > 5000) throw new Error('El archivo tiene más de 5.000 causas; dividilo en partes.');
  return { filas, avisos };
}
