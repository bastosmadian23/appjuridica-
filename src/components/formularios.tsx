import { useState, type FormEvent } from 'react';
import { useDatos } from '../state/datos';
import type { Causa, Cliente, Evento, Honorario, Jurisdiccion, MedioPago, TipoEvento } from '../lib/types';
import { JURISDICCIONES, MEDIOS_PAGO } from '../lib/types';
import { calcularPlazo, esFechaValida, fechaLarga, hoy } from '../lib/fechas';
import { AreaTexto, Campo, Selector } from './ui';

function Acciones({ guardando, texto = 'Guardar', alCancelar }: { guardando: boolean; texto?: string; alCancelar(): void }) {
  return (
    <div className="acciones-form">
      <button type="button" className="boton secundario" onClick={alCancelar}>Cancelar</button>
      <button type="submit" className="boton" disabled={guardando}>{guardando ? 'Guardando…' : texto}</button>
    </div>
  );
}

// ---------------------------------------------------------------- Cliente

export function FormCliente({ inicial, alTerminar }: { inicial?: Cliente; alTerminar(c?: Cliente): void }) {
  const { crear, actualizar, avisar } = useDatos();
  const [f, setF] = useState({
    nombre: inicial?.nombre ?? '',
    telefono: inicial?.telefono ?? '',
    email: inicial?.email ?? '',
    documento: inicial?.documento ?? '',
    notas: inicial?.notas ?? '',
  });
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!f.nombre.trim()) return;
    setGuardando(true);
    const datos = { ...f, nombre: f.nombre.trim() };
    if (inicial) {
      await actualizar('clientes', inicial.id, datos);
      avisar('Cliente actualizado');
      alTerminar();
    } else {
      const c = await crear('clientes', datos);
      if (c) avisar('Cliente creado');
      alTerminar(c ?? undefined);
    }
    setGuardando(false);
  }

  return (
    <form onSubmit={enviar} className="form">
      <Campo etiqueta="Nombre y apellido" value={f.nombre} onChange={set('nombre')} required maxLength={200} autoFocus />
      <Campo etiqueta="Celular (WhatsApp)" type="tel" inputMode="tel" value={f.telefono} onChange={set('telefono')} placeholder="11 5555 0101" ayuda="Con código de área, sin 0 ni 15." />
      <Campo etiqueta="Email" type="email" value={f.email} onChange={set('email')} />
      <Campo etiqueta="DNI o CUIT" value={f.documento} onChange={set('documento')} inputMode="numeric" />
      <AreaTexto etiqueta="Notas" value={f.notas} onChange={set('notas')} />
      <Acciones guardando={guardando} alCancelar={() => alTerminar()} />
    </form>
  );
}

// ---------------------------------------------------------------- Causa

export function FormCausa({ inicial, clienteFijo, alTerminar }: { inicial?: Causa; clienteFijo?: string; alTerminar(c?: Causa): void }) {
  const { datos, crear, actualizar, avisar } = useDatos();
  const [f, setF] = useState({
    caratula: inicial?.caratula ?? '',
    expediente: inicial?.expediente ?? '',
    jurisdiccion: inicial?.jurisdiccion ?? ('nacional' as Jurisdiccion),
    fuero: inicial?.fuero ?? '',
    juzgado: inicial?.juzgado ?? '',
    cliente_id: inicial?.cliente_id ?? clienteFijo ?? '',
    estado: inicial?.estado ?? ('activa' as Causa['estado']),
    notas: inicial?.notas ?? '',
  });
  const [nuevoCliente, setNuevoCliente] = useState('');
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!f.caratula.trim()) return;
    setGuardando(true);
    let clienteId = f.cliente_id || null;
    if (f.cliente_id === '__nuevo' && nuevoCliente.trim()) {
      const c = await crear('clientes', { nombre: nuevoCliente.trim(), telefono: '', email: '', documento: '', notas: '' });
      clienteId = c?.id ?? null;
    } else if (f.cliente_id === '__nuevo') {
      clienteId = null;
    }
    const filas = { ...f, caratula: f.caratula.trim(), cliente_id: clienteId };
    if (inicial) {
      await actualizar('causas', inicial.id, filas);
      avisar('Causa actualizada');
      alTerminar();
    } else {
      const c = await crear('causas', filas);
      if (c) avisar('Causa creada');
      alTerminar(c ?? undefined);
    }
    setGuardando(false);
  }

  return (
    <form onSubmit={enviar} className="form">
      <Campo etiqueta="Carátula" value={f.caratula} onChange={set('caratula')} required maxLength={500} autoFocus placeholder="Gómez c/ Transportes Sur s/ daños" />
      <div className="fila-campos">
        <Campo etiqueta="N.º de expediente" value={f.expediente} onChange={set('expediente')} placeholder="CIV 45123/2025" />
        <Selector etiqueta="Jurisdicción" value={f.jurisdiccion} onChange={set('jurisdiccion')}>
          {JURISDICCIONES.map((j) => <option key={j.valor} value={j.valor}>{j.nombre}</option>)}
        </Selector>
      </div>
      <div className="fila-campos">
        <Campo etiqueta="Fuero" value={f.fuero} onChange={set('fuero')} placeholder="Civil, Laboral…" list="fueros" />
        <Campo etiqueta="Juzgado o tribunal" value={f.juzgado} onChange={set('juzgado')} />
      </div>
      <datalist id="fueros">
        {['Civil', 'Comercial', 'Laboral', 'Familia', 'Penal', 'Contencioso administrativo', 'Seguridad social', 'Civil y comercial federal'].map((x) => <option key={x} value={x} />)}
      </datalist>
      {!clienteFijo && (
        <Selector etiqueta="Cliente" value={f.cliente_id} onChange={set('cliente_id')}>
          <option value="">Sin cliente</option>
          {datos.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          <option value="__nuevo">+ Cliente nuevo…</option>
        </Selector>
      )}
      {f.cliente_id === '__nuevo' && (
        <Campo etiqueta="Nombre del cliente nuevo" value={nuevoCliente} onChange={(e) => setNuevoCliente(e.target.value)} required />
      )}
      {inicial && (
        <Selector etiqueta="Estado" value={f.estado} onChange={set('estado')}>
          <option value="activa">Activa</option>
          <option value="en_pausa">En pausa</option>
          <option value="archivada">Archivada</option>
        </Selector>
      )}
      <AreaTexto etiqueta="Notas" value={f.notas} onChange={set('notas')} />
      <Acciones guardando={guardando} alCancelar={() => alTerminar()} />
    </form>
  );
}

// ---------------------------------------------------------------- Evento (plazo, audiencia, tarea)

export function FormEvento({ inicial, prefill, causaFija, alTerminar }: {
  inicial?: Evento;
  prefill?: Partial<Evento>;
  causaFija?: string;
  alTerminar(): void;
}) {
  const { datos, crear, actualizar, avisar, calendario } = useDatos();
  const v = inicial ?? prefill;
  const [tipo, setTipo] = useState<TipoEvento>(v?.tipo ?? 'plazo');
  const [modo, setModo] = useState<'calcular' | 'fecha'>(inicial && !inicial.notificado_el ? 'fecha' : 'calcular');
  const [f, setF] = useState({
    titulo: v?.titulo ?? '',
    causa_id: v?.causa_id ?? causaFija ?? '',
    fecha: v?.fecha ?? hoy(),
    hora: v?.hora ?? '',
    lugar: v?.lugar ?? '',
    notificado_el: v?.notificado_el ?? hoy(),
    dias_habiles: String(v?.dias_habiles ?? 5),
  });
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const causa = datos.causas.find((c) => c.id === f.causa_id);
  const jurisdiccion = causa?.jurisdiccion ?? 'nacional';
  const dias = Number(f.dias_habiles);
  let calculo: ReturnType<typeof calcularPlazo> | null = null;
  if (tipo === 'plazo' && modo === 'calcular' && esFechaValida(f.notificado_el) && Number.isInteger(dias) && dias >= 1 && dias <= 365) {
    calculo = calcularPlazo(f.notificado_el, dias, calendario(jurisdiccion));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const fecha = calculo ? calculo.vence : f.fecha;
    if (!f.titulo.trim() || !esFechaValida(fecha)) return;
    setGuardando(true);
    const fila = {
      tipo,
      titulo: f.titulo.trim(),
      causa_id: f.causa_id || null,
      fecha,
      hora: tipo === 'plazo' ? '' : f.hora,
      lugar: tipo === 'audiencia' ? f.lugar : '',
      notificado_el: calculo ? f.notificado_el : null,
      dias_habiles: calculo ? dias : null,
      completado: inicial?.completado ?? false,
    };
    if (inicial) await actualizar('eventos', inicial.id, fila);
    else await crear('eventos', fila);
    avisar(tipo === 'plazo' ? `Plazo agendado: vence el ${fechaLarga(fecha)}` : 'Agendado');
    setGuardando(false);
    alTerminar();
  }

  return (
    <form onSubmit={enviar} className="form">
      <div className="segmentos" role="radiogroup" aria-label="Tipo">
        {(['plazo', 'audiencia', 'tarea'] as TipoEvento[]).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} className={tipo === t ? 'activo' : ''} onClick={() => setTipo(t)}>
            {t === 'plazo' ? 'Plazo' : t === 'audiencia' ? 'Audiencia' : 'Tarea'}
          </button>
        ))}
      </div>
      <Campo etiqueta="Qué hay que hacer" value={f.titulo} onChange={set('titulo')} required maxLength={300} autoFocus
        placeholder={tipo === 'plazo' ? 'Contestar demanda' : tipo === 'audiencia' ? 'Audiencia preliminar' : 'Llamar al perito'} />
      {!causaFija && (
        <Selector etiqueta="Causa" value={f.causa_id} onChange={set('causa_id')}>
          <option value="">Sin causa</option>
          {datos.causas.filter((c) => c.estado !== 'archivada').map((c) => <option key={c.id} value={c.id}>{c.caratula}</option>)}
        </Selector>
      )}
      {tipo === 'plazo' && (
        <div className="segmentos chico" role="radiogroup" aria-label="Cómo cargar la fecha">
          <button type="button" role="radio" aria-checked={modo === 'calcular'} className={modo === 'calcular' ? 'activo' : ''} onClick={() => setModo('calcular')}>Calcular en días hábiles</button>
          <button type="button" role="radio" aria-checked={modo === 'fecha'} className={modo === 'fecha' ? 'activo' : ''} onClick={() => setModo('fecha')}>Ya sé la fecha</button>
        </div>
      )}
      {tipo === 'plazo' && modo === 'calcular' ? (
        <>
          <div className="fila-campos">
            <Campo etiqueta="Notificado el" type="date" value={f.notificado_el} onChange={set('notificado_el')} required />
            <Campo etiqueta="Días hábiles" type="number" min={1} max={365} inputMode="numeric" value={f.dias_habiles} onChange={set('dias_habiles')} required />
          </div>
          {calculo && (
            <div className="resultado" aria-live="polite">
              <span>Vence el</span>
              <strong>{fechaLarga(calculo.vence)}</strong>
              <small>Plazo de gracia (cargo): primeras horas del {fechaLarga(calculo.diaDeGracia)}.</small>
            </div>
          )}
        </>
      ) : (
        <div className="fila-campos">
          <Campo etiqueta={tipo === 'plazo' ? 'Vence el' : 'Fecha'} type="date" value={f.fecha} onChange={set('fecha')} required />
          {tipo !== 'plazo' && <Campo etiqueta="Hora" type="time" value={f.hora} onChange={set('hora')} />}
        </div>
      )}
      {tipo === 'audiencia' && <Campo etiqueta="Lugar" value={f.lugar} onChange={set('lugar')} placeholder="Juzgado, dirección y piso" />}
      <Acciones guardando={guardando} texto={inicial ? 'Guardar' : 'Agendar'} alCancelar={alTerminar} />
    </form>
  );
}

// ---------------------------------------------------------------- Honorario

export function FormHonorario({ inicial, clienteFijo, causaFija, alTerminar }: { inicial?: Honorario; clienteFijo?: string; causaFija?: string; alTerminar(): void }) {
  const { datos, crear, actualizar, avisar } = useDatos();
  const causaInicial = datos.causas.find((c) => c.id === causaFija);
  const [f, setF] = useState({
    concepto: inicial?.concepto ?? '',
    cliente_id: inicial?.cliente_id ?? clienteFijo ?? causaInicial?.cliente_id ?? '',
    causa_id: inicial?.causa_id ?? causaFija ?? '',
    monto_total: inicial ? String(inicial.monto_total) : '',
    cuotas: String(inicial?.cuotas ?? 1),
    primera_cuota: inicial?.primera_cuota ?? hoy(),
  });
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const monto = Number(f.monto_total.replace(/\./g, '').replace(',', '.'));
    const cuotas = Number(f.cuotas);
    if (!f.concepto.trim() || !(monto >= 0) || !Number.isInteger(cuotas) || cuotas < 1 || cuotas > 120) {
      avisar('Revisá el monto y la cantidad de cuotas', 'error');
      return;
    }
    setGuardando(true);
    const fila = { concepto: f.concepto.trim(), cliente_id: f.cliente_id || null, causa_id: f.causa_id || null, monto_total: monto, cuotas, primera_cuota: f.primera_cuota };
    if (inicial) await actualizar('honorarios', inicial.id, fila);
    else await crear('honorarios', fila);
    avisar('Honorarios guardados');
    setGuardando(false);
    alTerminar();
  }

  return (
    <form onSubmit={enviar} className="form">
      <Campo etiqueta="Concepto" value={f.concepto} onChange={set('concepto')} required autoFocus placeholder="Honorarios de primera instancia" />
      {!clienteFijo && (
        <Selector etiqueta="Cliente" value={f.cliente_id} onChange={set('cliente_id')}>
          <option value="">Sin cliente</option>
          {datos.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </Selector>
      )}
      {!causaFija && (
        <Selector etiqueta="Causa" value={f.causa_id} onChange={set('causa_id')}>
          <option value="">Sin causa</option>
          {datos.causas.filter((c) => !f.cliente_id || c.cliente_id === f.cliente_id).map((c) => <option key={c.id} value={c.id}>{c.caratula}</option>)}
        </Selector>
      )}
      <div className="fila-campos">
        <Campo etiqueta="Monto total ($)" inputMode="decimal" value={f.monto_total} onChange={set('monto_total')} required placeholder="720000" />
        <Campo etiqueta="Cuotas mensuales" type="number" min={1} max={120} value={f.cuotas} onChange={set('cuotas')} required />
      </div>
      <Campo etiqueta="Vence la primera cuota" type="date" value={f.primera_cuota} onChange={set('primera_cuota')} required />
      <Acciones guardando={guardando} alCancelar={alTerminar} />
    </form>
  );
}

// ---------------------------------------------------------------- Pago

export function FormPago({ honorarioId, sugerido, alTerminar }: { honorarioId: string; sugerido: number; alTerminar(): void }) {
  const { crear, avisar } = useDatos();
  const [f, setF] = useState({ monto: sugerido > 0 ? String(sugerido) : '', fecha: hoy(), medio: 'transferencia' as MedioPago, nota: '' });
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const monto = Number(f.monto.replace(/\./g, '').replace(',', '.'));
    if (!(monto > 0)) {
      avisar('El monto tiene que ser mayor a cero', 'error');
      return;
    }
    setGuardando(true);
    const p = await crear('pagos', { honorario_id: honorarioId, monto, fecha: f.fecha, medio: f.medio, nota: f.nota });
    if (p) avisar('Pago registrado');
    setGuardando(false);
    alTerminar();
  }

  return (
    <form onSubmit={enviar} className="form">
      <div className="fila-campos">
        <Campo etiqueta="Monto ($)" inputMode="decimal" value={f.monto} onChange={set('monto')} required autoFocus />
        <Campo etiqueta="Fecha" type="date" value={f.fecha} onChange={set('fecha')} required />
      </div>
      <Selector etiqueta="Medio de pago" value={f.medio} onChange={set('medio')}>
        {MEDIOS_PAGO.map((m) => <option key={m.valor} value={m.valor}>{m.nombre}</option>)}
      </Selector>
      <Campo etiqueta="Nota" value={f.nota} onChange={set('nota')} placeholder="Cuota 2" />
      <Acciones guardando={guardando} texto="Registrar pago" alCancelar={alTerminar} />
    </form>
  );
}
