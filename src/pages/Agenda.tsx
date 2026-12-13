import { useMemo, useState } from 'react';
import { useDatos } from '../state/datos';
import { fechaLarga, hoy as fhoy } from '../lib/fechas';
import { EventoItem } from '../components/EventoItem';
import { Cabecera, Icono, Modal, Vacio } from '../components/ui';
import { FormEvento } from '../components/formularios';
import type { Evento, TipoEvento } from '../lib/types';

type Filtro = 'pendientes' | 'hechos' | 'todos';

export default function Agenda() {
  const { datos } = useDatos();
  const [filtro, setFiltro] = useState<Filtro>('pendientes');
  const [tipo, setTipo] = useState<TipoEvento | 'todos'>('todos');
  const [nuevo, setNuevo] = useState(false);
  const [editando, setEditando] = useState<Evento | null>(null);
  const hoy = fhoy();

  const grupos = useMemo(() => {
    const lista = datos.eventos
      .filter((e) => (filtro === 'todos' ? true : filtro === 'hechos' ? e.completado : !e.completado))
      .filter((e) => tipo === 'todos' || e.tipo === tipo)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    if (filtro === 'hechos') lista.reverse();
    const m = new Map<string, Evento[]>();
    for (const e of lista) m.set(e.fecha, [...(m.get(e.fecha) ?? []), e]);
    return [...m.entries()];
  }, [datos.eventos, filtro, tipo]);

  return (
    <>
      <Cabecera titulo="Agenda" subtitulo="Plazos, audiencias y tareas"
        accion={<button type="button" className="boton" onClick={() => setNuevo(true)}><Icono nombre="mas" tam={18} /> Agendar</button>} />
      <div className="filtros">
        <div className="segmentos chico" role="radiogroup" aria-label="Estado">
          {(['pendientes', 'hechos', 'todos'] as Filtro[]).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={filtro === f} className={filtro === f ? 'activo' : ''} onClick={() => setFiltro(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="tipo-agenda">Tipo</label>
        <select id="tipo-agenda" value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento | 'todos')}>
          <option value="todos">Todo</option>
          <option value="plazo">Plazos</option>
          <option value="audiencia">Audiencias</option>
          <option value="tarea">Tareas</option>
        </select>
      </div>
      {grupos.length === 0 ? (
        <Vacio titulo="No hay nada acá" texto="Agendá un plazo: poné la fecha de notificación y los días hábiles, y la app calcula el vencimiento." />
      ) : (
        grupos.map(([fecha, evs]) => (
          <section key={fecha}>
            <h2 className={`titulo-seccion ${fecha < hoy && filtro !== 'hechos' ? 'alerta' : ''}`}>
              {fecha === hoy ? 'Hoy · ' : ''}{fechaLarga(fecha)}
            </h2>
            <ul className="lista-eventos">{evs.map((e) => <EventoItem key={e.id} evento={e} alEditar={setEditando} />)}</ul>
          </section>
        ))
      )}
      <Modal titulo="Agendar" abierto={nuevo} alCerrar={() => setNuevo(false)}>
        <FormEvento alTerminar={() => setNuevo(false)} />
      </Modal>
      <Modal titulo="Editar" abierto={!!editando} alCerrar={() => setEditando(null)}>
        {editando && <FormEvento inicial={editando} alTerminar={() => setEditando(null)} />}
      </Modal>
    </>
  );
}
