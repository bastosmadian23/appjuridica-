import { Link } from 'react-router-dom';
import type { Evento } from '../lib/types';
import { cuandoRelativo, habilesHasta, hoy as fhoy } from '../lib/fechas';
import { useDatos } from '../state/datos';
import { Icono, urgenciaDe } from './ui';

const ETIQUETA_TIPO = { plazo: 'Plazo', audiencia: 'Audiencia', tarea: 'Tarea' } as const;

export function EventoItem({ evento, mostrarCausa = true, alEditar }: { evento: Evento; mostrarCausa?: boolean; alEditar?(e: Evento): void }) {
  const { datos, actualizar, calendario, avisar } = useDatos();
  const hoy = fhoy();
  const causa = datos.causas.find((c) => c.id === evento.causa_id);
  const faltan = habilesHasta(evento.fecha, calendario(causa?.jurisdiccion ?? 'nacional'), hoy);
  const urg = urgenciaDe(faltan, evento.fecha, hoy, evento.completado);
  const cuando = cuandoRelativo(evento.fecha, hoy);
  const detalleHabiles = evento.tipo === 'plazo' && !evento.completado && faltan > 0 ? `${faltan} ${faltan === 1 ? 'día hábil' : 'días hábiles'}` : '';
  const detalle = [evento.hora ? `${evento.hora} h` : '', detalleHabiles].filter(Boolean).join(' · ');

  async function alternar() {
    await actualizar('eventos', evento.id, { completado: !evento.completado });
    if (!evento.completado) avisar('Marcado como hecho');
  }

  return (
    <li className={`evento urg-${urg}`}>
      <button type="button" className="check" onClick={alternar} aria-pressed={evento.completado}
        aria-label={evento.completado ? `Marcar "${evento.titulo}" como pendiente` : `Marcar "${evento.titulo}" como hecho`}>
        {evento.completado && <Icono nombre="check" tam={16} />}
      </button>
      <div className="evento-cuerpo">
        <div className="evento-titulo">
          <span className={`etiqueta tipo-${evento.tipo}`}>{ETIQUETA_TIPO[evento.tipo]}</span>
          {alEditar ? (
            <button type="button" className="enlace-texto" onClick={() => alEditar(evento)}>{evento.titulo}</button>
          ) : (
            <span>{evento.titulo}</span>
          )}
        </div>
        {mostrarCausa && causa && <Link to={`/causas/${causa.id}`} className="evento-causa">{causa.caratula}</Link>}
        {evento.tipo === 'audiencia' && evento.lugar && (
          <a className="evento-lugar" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(evento.lugar)}`} target="_blank" rel="noreferrer">
            <Icono nombre="ubicacion" tam={14} /> {evento.lugar}
          </a>
        )}
      </div>
      <div className="evento-cuando">
        <strong>{cuando}</strong>
        {detalle && <small>{detalle}</small>}
      </div>
    </li>
  );
}
