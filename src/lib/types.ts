// Modelo de datos. Todo pertenece a un estudio, aunque el estudio tenga un solo abogado:
// así se pueden sumar colegas más adelante sin migrar datos.

export type ID = string;

export interface Base {
  id: ID;
  estudio_id: ID;
  creado_en: string; // ISO
}

export interface Cliente extends Base {
  nombre: string;
  telefono: string; // con código de país, ej. 5491122334455
  email: string;
  documento: string; // DNI o CUIT
  notas: string;
}

export type EstadoCausa = 'activa' | 'en_pausa' | 'archivada';

export type Jurisdiccion = 'nacional' | 'buenos_aires' | 'caba' | 'otra';

export interface Causa extends Base {
  caratula: string;
  expediente: string;
  jurisdiccion: Jurisdiccion;
  fuero: string;
  juzgado: string;
  cliente_id: ID | null;
  estado: EstadoCausa;
  notas: string;
}

export type TipoEvento = 'plazo' | 'audiencia' | 'tarea';

export interface Evento extends Base {
  causa_id: ID | null;
  tipo: TipoEvento;
  titulo: string;
  fecha: string; // YYYY-MM-DD (vencimiento o día de la audiencia)
  hora: string; // HH:MM o ''
  lugar: string;
  // Datos del cálculo, si el plazo salió de la calculadora
  notificado_el: string | null;
  dias_habiles: number | null;
  completado: boolean;
}

export interface Honorario extends Base {
  cliente_id: ID | null;
  causa_id: ID | null;
  concepto: string;
  monto_total: number; // en pesos
  cuotas: number;
  primera_cuota: string; // YYYY-MM-DD
}

export type MedioPago = 'efectivo' | 'transferencia' | 'mercado_pago' | 'cheque' | 'otro';

export interface Pago extends Base {
  honorario_id: ID;
  monto: number;
  fecha: string;
  medio: MedioPago;
  nota: string;
}

export interface DiaInhabil extends Base {
  fecha: string;
  motivo: string;
  jurisdiccion: Jurisdiccion | 'todas';
}

export interface Tablas {
  clientes: Cliente;
  causas: Causa;
  eventos: Evento;
  honorarios: Honorario;
  pagos: Pago;
  dias_inhabiles: DiaInhabil;
}

export type NombreTabla = keyof Tablas;

export const NOMBRES_TABLAS: NombreTabla[] = [
  'clientes',
  'causas',
  'eventos',
  'honorarios',
  'pagos',
  'dias_inhabiles',
];

export type Nuevo<T extends Base> = Omit<T, 'id' | 'estudio_id' | 'creado_en'>;

export const JURISDICCIONES: { valor: Jurisdiccion; nombre: string }[] = [
  { valor: 'nacional', nombre: 'Nacional / Federal (PJN)' },
  { valor: 'caba', nombre: 'Ciudad de Buenos Aires' },
  { valor: 'buenos_aires', nombre: 'Provincia de Buenos Aires (MEV)' },
  { valor: 'otra', nombre: 'Otra provincia' },
];

export const MEDIOS_PAGO: { valor: MedioPago; nombre: string }[] = [
  { valor: 'transferencia', nombre: 'Transferencia' },
  { valor: 'mercado_pago', nombre: 'Mercado Pago' },
  { valor: 'efectivo', nombre: 'Efectivo' },
  { valor: 'cheque', nombre: 'Cheque' },
  { valor: 'otro', nombre: 'Otro' },
];
