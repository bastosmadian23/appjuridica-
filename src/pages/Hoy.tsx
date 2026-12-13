import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDatos } from '../state/datos';
import { fechaLarga, hoy as fhoy, sumarDias } from '../lib/fechas';
import { estadoHonorario, pesos } from '../lib/calculos';
import { EventoItem } from '../components/EventoItem';
import { Cabecera, Icono, Modal, Vacio } from '../components/ui';
import { FormCausa, FormEvento } from '../components/formularios';
import type { Evento } from '../lib/types';

function saludo(): string {
  const h = new Date().getHours();
  return h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

export default function Hoy() {
  const { datos } = useDatos();
  const [nuevo, setNuevo] = useState<'evento' | 'causa' | null>(null);
  const [editando, setEditando] = useState<Evento | null>(null);
  const hoy = fhoy();
  const enUnaSemana = sumarDias(hoy, 7);
  const pendientes = datos.eventos.filter((e) => !e.completado).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const vencidos = pendientes.filter((e) => e.fecha < hoy);
  const deHoy = pendientes.filter((e) => e.fecha === hoy);
  const semana = pendientes.filter((e) => e.fecha > hoy && e.fecha <= enUnaSemana);
  const audienciasHoy = deHoy.filter((e) => e.tipo === 'audiencia').length;
  const cobrosVencidos = datos.honorarios
    .map((h) => ({ h, e: estadoHonorario(h, datos.pagos, hoy) }))
    .filter((x) => x.e.vencido > 0);
  const totalVencido = cobrosVencidos.reduce((a, x) => a + x.e.vencido, 0);
  const sinNada = datos.causas.length === 0 && datos.eventos.length === 0;

  return (
    <>
      <Cabecera subtitulo={`${saludo()} · ${fechaLarga(hoy)}`} titulo="Hoy"
        accion={<button type="button" className="boton" onClick={() => setNuevo('evento')}><Icono nombre="mas" tam={18} /> Agendar</button>} />

      {sinNada ? (
        <Vacio titulo="Empecemos por tu primera causa" texto="Cargá una causa y su primer plazo. La app calcula el vencimiento en días hábiles y te avisa antes."
          accion={<div className="fila-botones">
            <button type="button" className="boton" onClick={() => setNuevo('causa')}>Cargar una causa</button>
            <Link to="/ajustes" className="boton secundario">Importar desde Excel</Link>
          </div>} />
      ) : (
        <>
          <section className="resumen" aria-label="Resumen">
            <div className="tarjeta-dato urg-vencido"><strong>{vencidos.length + deHoy.filter((e) => e.tipo !== 'audiencia').length}</strong><span>vencidos o para hoy</span></div>
            <div className="tarjeta-dato urg-pronto"><strong>{semana.length}</strong><span>en los próximos 7 días</span></div>
            <div className="tarjeta-dato urg-info"><strong>{audienciasHoy}</strong><span>{audienciasHoy === 1 ? 'audiencia hoy' : 'audiencias hoy'}</span></div>
            <Link to="/honorarios" className="tarjeta-dato urg-plata"><strong>{pesos(totalVencido)}</strong><span>cobros atrasados</span></Link>
          </section>

          {vencidos.length > 0 && (
            <section>
              <h2 className="titulo-seccion alerta">Vencidos sin marcar como hechos</h2>
              <ul className="lista-eventos">{vencidos.map((e) => <EventoItem key={e.id} evento={e} alEditar={setEditando} />)}</ul>
            </section>
          )}
          <section>
            <h2 className="titulo-seccion">Para hoy</h2>
            {deHoy.length ? <ul className="lista-eventos">{deHoy.map((e) => <EventoItem key={e.id} evento={e} alEditar={setEditando} />)}</ul>
              : <p className="nota">Nada vence hoy.</p>}
          </section>
          <section>
            <h2 className="titulo-seccion">Próximos 7 días</h2>
            {semana.length ? <ul className="lista-eventos">{semana.map((e) => <EventoItem key={e.id} evento={e} alEditar={setEditando} />)}</ul>
              : <p className="nota">Semana tranquila. <Link to="/agenda">Ver toda la agenda</Link></p>}
          </section>
        </>
      )}

      <Modal titulo="Agendar" abierto={nuevo === 'evento'} alCerrar={() => setNuevo(null)}>
        <FormEvento alTerminar={() => setNuevo(null)} />
      </Modal>
      <Modal titulo="Nueva causa" abierto={nuevo === 'causa'} alCerrar={() => setNuevo(null)}>
        <FormCausa alTerminar={() => setNuevo(null)} />
      </Modal>
      <Modal titulo="Editar" abierto={!!editando} alCerrar={() => setEditando(null)}>
        {editando && <FormEvento inicial={editando} alTerminar={() => setEditando(null)} />}
      </Modal>
    </>
  );
}
