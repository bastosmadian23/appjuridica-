import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDatos } from '../state/datos';
import { fechaCorta, hoy as fhoy } from '../lib/fechas';
import { cuotasDe, enlaceWhatsApp, estadoHonorario, mensajeRecordatorioPago, pesos } from '../lib/calculos';
import { MEDIOS_PAGO, type Honorario } from '../lib/types';
import { Cabecera, Icono, Modal, Vacio, confirmar } from '../components/ui';
import { FormHonorario, FormPago } from '../components/formularios';

type Filtro = 'con_saldo' | 'atrasados' | 'todos';

export default function Honorarios() {
  const { datos, borrar, avisar } = useDatos();
  const [filtro, setFiltro] = useState<Filtro>('con_saldo');
  const [nuevo, setNuevo] = useState(false);
  const [editando, setEditando] = useState<Honorario | null>(null);
  const [pagando, setPagando] = useState<{ h: Honorario; sugerido: number } | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const hoy = fhoy();

  const filas = useMemo(() => datos.honorarios
    .map((h) => ({ h, e: estadoHonorario(h, datos.pagos, hoy), cliente: datos.clientes.find((c) => c.id === h.cliente_id), causa: datos.causas.find((c) => c.id === h.causa_id) }))
    .filter((x) => filtro === 'todos' || (filtro === 'atrasados' ? x.e.vencido > 0 : x.e.saldo > 0))
    .sort((a, b) => b.e.vencido - a.e.vencido || b.e.saldo - a.e.saldo), [datos, filtro, hoy]);

  const totales = datos.honorarios.reduce((a, h) => {
    const e = estadoHonorario(h, datos.pagos, hoy);
    return { saldo: a.saldo + e.saldo, vencido: a.vencido + e.vencido };
  }, { saldo: 0, vencido: 0 });
  const mesActual = hoy.slice(0, 7);
  const cobradoMes = datos.pagos.filter((p) => p.fecha.startsWith(mesActual)).reduce((a, p) => a + Number(p.monto), 0);

  async function eliminar(h: Honorario) {
    if (!await confirmar(`¿Borrar "${h.concepto}" y sus pagos registrados?`)) return;
    await borrar('honorarios', h.id);
    avisar('Honorarios borrados');
  }

  return (
    <>
      <Cabecera titulo="Honorarios" subtitulo="Cuánto te deben y qué cobraste"
        accion={<button type="button" className="boton" onClick={() => setNuevo(true)}><Icono nombre="mas" tam={18} /> Nuevo</button>} />
      <section className="resumen tres" aria-label="Totales">
        <div className="tarjeta-dato urg-vencido"><strong>{pesos(totales.vencido)}</strong><span>atrasado</span></div>
        <div className="tarjeta-dato urg-info"><strong>{pesos(totales.saldo)}</strong><span>saldo total a cobrar</span></div>
        <div className="tarjeta-dato urg-plata"><strong>{pesos(cobradoMes)}</strong><span>cobrado este mes</span></div>
      </section>
      <div className="filtros">
        <div className="segmentos chico" role="radiogroup" aria-label="Filtro">
          {([['con_saldo', 'Con saldo'], ['atrasados', 'Atrasados'], ['todos', 'Todos']] as [Filtro, string][]).map(([v, t]) => (
            <button key={v} type="button" role="radio" aria-checked={filtro === v} className={filtro === v ? 'activo' : ''} onClick={() => setFiltro(v)}>{t}</button>
          ))}
        </div>
      </div>
      {filas.length === 0 ? (
        <Vacio titulo={datos.honorarios.length ? 'Nada pendiente' : 'Sin honorarios cargados'}
          texto={datos.honorarios.length ? 'No hay honorarios en este filtro.' : 'Cargá lo que acordaste con cada cliente, en una o varias cuotas, y registrá los pagos.'} />
      ) : (
        <ul className="lista-tarjetas">
          {filas.map(({ h, e, cliente, causa }) => {
            const pagos = datos.pagos.filter((p) => p.honorario_id === h.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
            const avance = Number(h.monto_total) > 0 ? Math.min(100, Math.round((e.pagado / Number(h.monto_total)) * 100)) : 100;
            const sugerido = e.vencido > 0 ? e.vencido : e.proximaCuota ? Math.min(e.proximaCuota.monto, e.saldo) : e.saldo;
            return (
              <li key={h.id} className="tarjeta honorario">
                <div className="honorario-cabecera">
                  <div>
                    <strong>{h.concepto}</strong>
                    <span className="meta">{cliente ? <Link to={`/clientes/${cliente.id}`}>{cliente.nombre}</Link> : 'Sin cliente'}{causa ? ` · ${causa.caratula}` : ''}</span>
                  </div>
                  <div className="monto">
                    <strong>{e.saldo > 0 ? pesos(e.saldo) : 'Pagado'}</strong>
                    <small>de {pesos(Number(h.monto_total))}</small>
                  </div>
                </div>
                <div className="barra" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Pagado"><span style={{ width: `${avance}%` }} /></div>
                {e.vencido > 0 && <p className="proximo alerta">Atrasado: {pesos(e.vencido)}</p>}
                {e.vencido === 0 && e.proximaCuota && <p className="meta">Próxima cuota: {pesos(e.proximaCuota.monto)} el {fechaCorta(e.proximaCuota.vence)}</p>}
                <div className="fila-botones">
                  {e.saldo > 0 && <button type="button" className="boton chico" onClick={() => setPagando({ h, sugerido })}>Registrar pago</button>}
                  {e.saldo > 0 && cliente && (
                    <a className="boton chico whatsapp" target="_blank" rel="noreferrer"
                      href={enlaceWhatsApp(cliente.telefono, mensajeRecordatorioPago(cliente, sugerido, e.vencido > 0 ? null : e.proximaCuota?.vence ?? null))}>
                      <Icono nombre="whatsapp" tam={16} /> Recordar
                    </a>
                  )}
                  <button type="button" className="boton chico secundario" onClick={() => setAbierto(abierto === h.id ? null : h.id)} aria-expanded={abierto === h.id}>
                    {abierto === h.id ? 'Ocultar detalle' : 'Detalle'}
                  </button>
                </div>
                {abierto === h.id && (
                  <div className="detalle-honorario">
                    <h3>Cuotas</h3>
                    <ul>{cuotasDe({ ...h, monto_total: Number(h.monto_total) }).map((c) => <li key={c.numero}><span>Cuota {c.numero} · {fechaCorta(c.vence)}</span><span>{pesos(c.monto)}</span></li>)}</ul>
                    <h3>Pagos</h3>
                    {pagos.length ? (
                      <ul>{pagos.map((p) => (
                        <li key={p.id}>
                          <span>{fechaCorta(p.fecha)} · {MEDIOS_PAGO.find((m) => m.valor === p.medio)?.nombre}{p.nota ? ` · ${p.nota}` : ''}</span>
                          <span>{pesos(Number(p.monto))}
                            <button type="button" className="boton-icono" aria-label="Borrar pago"
                              onClick={async () => { if (await confirmar('¿Borrar este pago?')) { await borrar('pagos', p.id); avisar('Pago borrado'); } }}>
                              <Icono nombre="basura" tam={16} />
                            </button>
                          </span>
                        </li>
                      ))}</ul>
                    ) : <p className="nota">Sin pagos todavía.</p>}
                    <div className="fila-botones">
                      <button type="button" className="boton chico secundario" onClick={() => setEditando(h)}>Editar</button>
                      <button type="button" className="boton chico peligro" onClick={() => eliminar(h)}>Borrar</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Modal titulo="Nuevos honorarios" abierto={nuevo} alCerrar={() => setNuevo(false)}>
        <FormHonorario alTerminar={() => setNuevo(false)} />
      </Modal>
      <Modal titulo="Editar honorarios" abierto={!!editando} alCerrar={() => setEditando(null)}>
        {editando && <FormHonorario inicial={editando} alTerminar={() => setEditando(null)} />}
      </Modal>
      <Modal titulo="Registrar pago" abierto={!!pagando} alCerrar={() => setPagando(null)}>
        {pagando && <FormPago honorarioId={pagando.h.id} sugerido={pagando.sugerido} alTerminar={() => setPagando(null)} />}
      </Modal>
    </>
  );
}
