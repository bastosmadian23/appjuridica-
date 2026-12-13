import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDatos } from '../state/datos';
import { hoy as fhoy } from '../lib/fechas';
import { enlaceWhatsApp, estadoHonorario, mensajeEstadoCliente, pesos } from '../lib/calculos';
import { AreaTexto, Cabecera, Icono, Modal, Vacio, confirmar } from '../components/ui';
import { FormCausa, FormCliente } from '../components/formularios';

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function ListaClientes() {
  const { datos } = useDatos();
  const [q, setQ] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const navegar = useNavigate();
  const hoy = fhoy();

  const filas = useMemo(() => {
    const partes = normalizar(q).split(/\s+/).filter(Boolean);
    return datos.clientes
      .filter((c) => partes.every((p) => normalizar(`${c.nombre} ${c.documento} ${c.telefono} ${c.email}`).includes(p)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((c) => ({
        c,
        causas: datos.causas.filter((x) => x.cliente_id === c.id && x.estado !== 'archivada').length,
        deuda: datos.honorarios.filter((h) => h.cliente_id === c.id).reduce((a, h) => a + estadoHonorario(h, datos.pagos, hoy).vencido, 0),
      }));
  }, [datos, q, hoy]);

  return (
    <>
      <Cabecera titulo="Clientes" subtitulo={`${datos.clientes.length} en total`}
        accion={<button type="button" className="boton" onClick={() => setNuevo(true)}><Icono nombre="mas" tam={18} /> Nuevo</button>} />
      <div className="filtros">
        <div className="buscador">
          <Icono nombre="buscar" tam={18} />
          <label className="sr-only" htmlFor="buscar-cliente">Buscar cliente</label>
          <input id="buscar-cliente" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, DNI o teléfono" />
        </div>
      </div>
      {filas.length === 0 ? (
        datos.clientes.length === 0
          ? <Vacio titulo="Sin clientes todavía" texto="Cargá a tus clientes para avisarles por WhatsApp cómo van sus causas." accion={<button type="button" className="boton" onClick={() => setNuevo(true)}>Cargar cliente</button>} />
          : <p className="nota">No hay clientes que coincidan.</p>
      ) : (
        <ul className="lista-tarjetas">
          {filas.map(({ c, causas, deuda }) => (
            <li key={c.id}>
              <Link to={`/clientes/${c.id}`} className="tarjeta enlace-tarjeta">
                <strong>{c.nombre}</strong>
                <span className="meta">{causas} {causas === 1 ? 'causa activa' : 'causas activas'}{c.telefono ? ` · ${c.telefono}` : ''}</span>
                {deuda > 0 && <span className="proximo alerta">Debe {pesos(deuda)} vencidos</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Modal titulo="Nuevo cliente" abierto={nuevo} alCerrar={() => setNuevo(false)}>
        <FormCliente alTerminar={(c) => { setNuevo(false); if (c) navegar(`/clientes/${c.id}`); }} />
      </Modal>
    </>
  );
}

export function DetalleCliente() {
  const { id } = useParams();
  const { datos, borrar, avisar } = useDatos();
  const navegar = useNavigate();
  const [modal, setModal] = useState<'editar' | 'causa' | 'mensaje' | null>(null);
  const [mensaje, setMensaje] = useState('');
  const hoy = fhoy();
  const cliente = datos.clientes.find((c) => c.id === id);

  if (!cliente) {
    return <Vacio titulo="No encontramos ese cliente" texto="Puede que se haya borrado." accion={<Link to="/clientes" className="boton">Ver clientes</Link>} />;
  }
  const causas = datos.causas.filter((c) => c.cliente_id === cliente.id);
  const honorarios = datos.honorarios.filter((h) => h.cliente_id === cliente.id);
  const totales = honorarios.reduce((a, h) => {
    const e = estadoHonorario(h, datos.pagos, hoy);
    return { saldo: a.saldo + e.saldo, vencido: a.vencido + e.vencido };
  }, { saldo: 0, vencido: 0 });

  function abrirMensaje() {
    setMensaje(mensajeEstadoCliente(cliente!, datos.causas, datos.eventos, hoy));
    setModal('mensaje');
  }

  async function eliminar() {
    if (!await confirmar(`¿Borrar a ${cliente!.nombre}? Sus causas quedan, pero sin cliente asignado.`)) return;
    await borrar('clientes', cliente!.id);
    avisar('Cliente borrado');
    navegar('/clientes');
  }

  return (
    <>
      <Cabecera titulo={cliente.nombre} subtitulo="Cliente" volver={() => navegar(-1)}
        accion={<button type="button" className="boton secundario" onClick={() => setModal('editar')}><Icono nombre="editar" tam={18} /> Editar</button>} />
      <div className="tarjeta datos-causa">
        <dl>
          <div><dt>Celular</dt><dd>{cliente.telefono ? <a href={`tel:${cliente.telefono}`}>{cliente.telefono}</a> : '—'}</dd></div>
          <div><dt>Email</dt><dd>{cliente.email ? <a href={`mailto:${cliente.email}`}>{cliente.email}</a> : '—'}</dd></div>
          <div><dt>DNI / CUIT</dt><dd>{cliente.documento || '—'}</dd></div>
          <div><dt>Saldo de honorarios</dt><dd>{pesos(totales.saldo)}{totales.vencido > 0 ? ` (${pesos(totales.vencido)} vencidos)` : ''}</dd></div>
        </dl>
        {cliente.notas && <p className="notas">{cliente.notas}</p>}
        <button type="button" className="boton whatsapp" onClick={abrirMensaje}>
          <Icono nombre="whatsapp" tam={18} /> Avisar por WhatsApp cómo va todo
        </button>
      </div>
      <section>
        <div className="titulo-con-accion">
          <h2 className="titulo-seccion">Causas</h2>
          <button type="button" className="boton chico" onClick={() => setModal('causa')}><Icono nombre="mas" tam={16} /> Nueva</button>
        </div>
        {causas.length ? (
          <ul className="lista-tarjetas">
            {causas.map((c) => <li key={c.id}><Link to={`/causas/${c.id}`} className="tarjeta enlace-tarjeta"><strong>{c.caratula}</strong><span className="meta">{c.expediente || 'Sin expediente'} · {c.juzgado || 'Sin juzgado'}</span></Link></li>)}
          </ul>
        ) : <p className="nota">Sin causas.</p>}
      </section>
      <button type="button" className="boton peligro" onClick={eliminar}><Icono nombre="basura" tam={18} /> Borrar cliente</button>

      <Modal titulo="Editar cliente" abierto={modal === 'editar'} alCerrar={() => setModal(null)}>
        <FormCliente inicial={cliente} alTerminar={() => setModal(null)} />
      </Modal>
      <Modal titulo="Nueva causa" abierto={modal === 'causa'} alCerrar={() => setModal(null)}>
        <FormCausa clienteFijo={cliente.id} alTerminar={() => setModal(null)} />
      </Modal>
      <Modal titulo="Mensaje para el cliente" abierto={modal === 'mensaje'} alCerrar={() => setModal(null)}>
        <div className="form">
          <AreaTexto etiqueta="Podés editarlo antes de mandarlo" value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={8} />
          {!cliente.telefono && <p className="nota alerta">Este cliente no tiene celular cargado: WhatsApp te va a pedir elegir el contacto.</p>}
          <div className="acciones-form">
            <button type="button" className="boton secundario" onClick={() => setModal(null)}>Cancelar</button>
            <a className="boton whatsapp" href={enlaceWhatsApp(cliente.telefono, mensaje)} target="_blank" rel="noreferrer" onClick={() => setModal(null)}>
              <Icono nombre="whatsapp" tam={18} /> Abrir WhatsApp
            </a>
          </div>
        </div>
      </Modal>
    </>
  );
}
