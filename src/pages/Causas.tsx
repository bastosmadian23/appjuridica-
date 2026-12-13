import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDatos } from '../state/datos';
import { cuandoRelativo, hoy as fhoy } from '../lib/fechas';
import { enlaceWhatsApp, estadoHonorario, mensajeEstadoCliente, pesos } from '../lib/calculos';
import { JURISDICCIONES, type Causa, type Evento, type EstadoCausa } from '../lib/types';
import { Cabecera, Icono, Modal, Vacio, confirmar } from '../components/ui';
import { FormCausa, FormEvento, FormHonorario } from '../components/formularios';
import { EventoItem } from '../components/EventoItem';

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const NOMBRE_ESTADO: Record<EstadoCausa, string> = { activa: 'Activa', en_pausa: 'En pausa', archivada: 'Archivada' };

export function ListaCausas() {
  const { datos } = useDatos();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState<EstadoCausa | 'todas'>('activa');
  const [nueva, setNueva] = useState(false);
  const navegar = useNavigate();
  const hoy = fhoy();

  const filas = useMemo(() => {
    // Búsqueda por partes de palabras: "gom trans" encuentra "Gómez c/ Transportes".
    const partes = normalizar(q).split(/\s+/).filter(Boolean);
    return datos.causas
      .filter((c) => estado === 'todas' || c.estado === estado)
      .map((c) => {
        const cliente = datos.clientes.find((x) => x.id === c.cliente_id);
        const texto = normalizar(`${c.caratula} ${c.expediente} ${c.juzgado} ${c.fuero} ${cliente?.nombre ?? ''}`);
        const proximo = datos.eventos
          .filter((e) => e.causa_id === c.id && !e.completado)
          .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
        return { c, cliente, texto, proximo };
      })
      .filter((x) => partes.every((p) => x.texto.includes(p)))
      .sort((a, b) => (a.proximo?.fecha ?? '9999').localeCompare(b.proximo?.fecha ?? '9999'));
  }, [datos, q, estado]);

  return (
    <>
      <Cabecera titulo="Causas" subtitulo={`${datos.causas.filter((c) => c.estado === 'activa').length} activas`}
        accion={<button type="button" className="boton" onClick={() => setNueva(true)}><Icono nombre="mas" tam={18} /> Nueva</button>} />
      <div className="filtros">
        <div className="buscador">
          <Icono nombre="buscar" tam={18} />
          <label className="sr-only" htmlFor="buscar-causa">Buscar causa</label>
          <input id="buscar-causa" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Carátula, expediente, juzgado o cliente" />
        </div>
        <label className="sr-only" htmlFor="estado-causa">Estado</label>
        <select id="estado-causa" value={estado} onChange={(e) => setEstado(e.target.value as EstadoCausa | 'todas')}>
          <option value="activa">Activas</option>
          <option value="en_pausa">En pausa</option>
          <option value="archivada">Archivadas</option>
          <option value="todas">Todas</option>
        </select>
      </div>
      {filas.length === 0 ? (
        datos.causas.length === 0 ? (
          <Vacio titulo="Todavía no cargaste causas" texto="Cargá la primera o importá tu planilla de Excel desde Ajustes."
            accion={<button type="button" className="boton" onClick={() => setNueva(true)}>Cargar una causa</button>} />
        ) : <p className="nota">No hay causas que coincidan.</p>
      ) : (
        <ul className="lista-tarjetas">
          {filas.map(({ c, cliente, proximo }) => (
            <li key={c.id}>
              <Link to={`/causas/${c.id}`} className="tarjeta enlace-tarjeta">
                <strong>{c.caratula}</strong>
                <span className="meta">{[c.expediente, c.juzgado].filter(Boolean).join(' · ') || 'Sin datos de expediente'}</span>
                <span className="meta">{cliente ? cliente.nombre : 'Sin cliente'}{c.estado !== 'activa' ? ` · ${NOMBRE_ESTADO[c.estado]}` : ''}</span>
                {proximo && <span className={`proximo ${proximo.fecha < hoy ? 'alerta' : ''}`}>Próximo: {proximo.titulo} · {cuandoRelativo(proximo.fecha, hoy)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Modal titulo="Nueva causa" abierto={nueva} alCerrar={() => setNueva(false)}>
        <FormCausa alTerminar={(c) => { setNueva(false); if (c) navegar(`/causas/${c.id}`); }} />
      </Modal>
    </>
  );
}

export function DetalleCausa() {
  const { id } = useParams();
  const { datos, borrar, avisar } = useDatos();
  const navegar = useNavigate();
  const [modal, setModal] = useState<'editar' | 'evento' | 'honorario' | null>(null);
  const [editando, setEditando] = useState<Evento | null>(null);
  const [verHechos, setVerHechos] = useState(false);
  const hoy = fhoy();
  const causa = datos.causas.find((c) => c.id === id) as Causa | undefined;

  if (!causa) {
    return <Vacio titulo="No encontramos esa causa" texto="Puede que se haya borrado." accion={<Link to="/causas" className="boton">Ver causas</Link>} />;
  }
  const cliente = datos.clientes.find((c) => c.id === causa.cliente_id);
  const eventos = datos.eventos.filter((e) => e.causa_id === causa.id).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const pendientes = eventos.filter((e) => !e.completado);
  const hechos = eventos.filter((e) => e.completado).reverse();
  const honorarios = datos.honorarios.filter((h) => h.causa_id === causa.id);

  async function eliminar() {
    if (!await confirmar(`¿Borrar la causa "${causa!.caratula}" con su agenda? Esta acción no se puede deshacer.`)) return;
    await borrar('causas', causa!.id);
    avisar('Causa borrada');
    navegar('/causas');
  }

  return (
    <>
      <Cabecera titulo={causa.caratula} subtitulo={NOMBRE_ESTADO[causa.estado]} volver={() => navegar(-1)}
        accion={<button type="button" className="boton secundario" onClick={() => setModal('editar')}><Icono nombre="editar" tam={18} /> Editar</button>} />
      <div className="tarjeta datos-causa">
        <dl>
          <div><dt>Expediente</dt><dd>{causa.expediente || '—'}</dd></div>
          <div><dt>Jurisdicción</dt><dd>{JURISDICCIONES.find((j) => j.valor === causa.jurisdiccion)?.nombre}</dd></div>
          <div><dt>Fuero</dt><dd>{causa.fuero || '—'}</dd></div>
          <div><dt>Juzgado</dt><dd>{causa.juzgado || '—'}</dd></div>
          <div><dt>Cliente</dt><dd>{cliente ? <Link to={`/clientes/${cliente.id}`}>{cliente.nombre}</Link> : '—'}</dd></div>
        </dl>
        {causa.notas && <p className="notas">{causa.notas}</p>}
        {cliente && (
          <a className="boton whatsapp" target="_blank" rel="noreferrer"
            href={enlaceWhatsApp(cliente.telefono, mensajeEstadoCliente(cliente, [causa], datos.eventos, hoy))}>
            <Icono nombre="whatsapp" tam={18} /> Contarle a {cliente.nombre.split(' ')[0]} cómo va
          </a>
        )}
      </div>

      <section>
        <div className="titulo-con-accion">
          <h2 className="titulo-seccion">Agenda de la causa</h2>
          <button type="button" className="boton chico" onClick={() => setModal('evento')}><Icono nombre="mas" tam={16} /> Agendar</button>
        </div>
        {pendientes.length ? <ul className="lista-eventos">{pendientes.map((e) => <EventoItem key={e.id} evento={e} mostrarCausa={false} alEditar={setEditando} />)}</ul>
          : <p className="nota">No hay plazos pendientes.</p>}
        {hechos.length > 0 && (
          <button type="button" className="enlace-texto" onClick={() => setVerHechos(!verHechos)}>
            {verHechos ? 'Ocultar' : 'Ver'} {hechos.length} {hechos.length === 1 ? 'hecho' : 'hechos'}
          </button>
        )}
        {verHechos && <ul className="lista-eventos">{hechos.map((e) => <EventoItem key={e.id} evento={e} mostrarCausa={false} alEditar={setEditando} />)}</ul>}
      </section>

      <section>
        <div className="titulo-con-accion">
          <h2 className="titulo-seccion">Honorarios</h2>
          <button type="button" className="boton chico secundario" onClick={() => setModal('honorario')}><Icono nombre="mas" tam={16} /> Agregar</button>
        </div>
        {honorarios.length ? (
          <ul className="lista-tarjetas">
            {honorarios.map((h) => {
              const e = estadoHonorario(h, datos.pagos, hoy);
              return (
                <li key={h.id}><Link to="/honorarios" className="tarjeta enlace-tarjeta">
                  <strong>{h.concepto}</strong>
                  <span className="meta">{pesos(Number(h.monto_total))} · pagado {pesos(e.pagado)}</span>
                  {e.vencido > 0 && <span className="proximo alerta">Atrasado: {pesos(e.vencido)}</span>}
                </Link></li>
              );
            })}
          </ul>
        ) : <p className="nota">Sin honorarios cargados.</p>}
      </section>

      <button type="button" className="boton peligro" onClick={eliminar}><Icono nombre="basura" tam={18} /> Borrar causa</button>

      <Modal titulo="Editar causa" abierto={modal === 'editar'} alCerrar={() => setModal(null)}>
        <FormCausa inicial={causa} alTerminar={() => setModal(null)} />
      </Modal>
      <Modal titulo="Agendar" abierto={modal === 'evento'} alCerrar={() => setModal(null)}>
        <FormEvento causaFija={causa.id} alTerminar={() => setModal(null)} />
      </Modal>
      <Modal titulo="Honorarios" abierto={modal === 'honorario'} alCerrar={() => setModal(null)}>
        <FormHonorario causaFija={causa.id} alTerminar={() => setModal(null)} />
      </Modal>
      <Modal titulo="Editar" abierto={!!editando} alCerrar={() => setEditando(null)}>
        {editando && <FormEvento inicial={editando} causaFija={causa.id} alTerminar={() => setEditando(null)} />}
      </Modal>
    </>
  );
}
