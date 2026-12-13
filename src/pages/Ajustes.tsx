import { useRef, useState, type FormEvent } from 'react';
import { useDatos } from '../state/datos';
import { useSesion } from '../state/sesion';
import { RepositorioLocal } from '../lib/repo';
import { datosDeEjemplo } from '../lib/demo';
import { descargarPlantilla, exportarTodo, leerCausasDeExcel, type FilaImportada } from '../lib/excel';
import { avisosActivados, avisosDisponibles, pedirPermisoAvisos } from '../lib/avisos';
import { diferenciaDias, esFechaValida, fechaCorta, feriadosDelAnio, hoy, sumarDias } from '../lib/fechas';
import { JURISDICCIONES, type Jurisdiccion } from '../lib/types';
import { Cabecera, Campo, Icono, Selector, confirmar } from '../components/ui';

export default function Ajustes() {
  const { repo, datos, crearVarios, borrar, recargar, avisar } = useDatos();
  const { usuario, salir } = useSesion();
  const [avisosOn, setAvisosOn] = useState(avisosActivados());
  const [importando, setImportando] = useState<{ filas: FilaImportada[]; avisos: string[] } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const [inhabil, setInhabil] = useState({ desde: hoy(), hasta: '', motivo: '', jurisdiccion: 'todas' as Jurisdiccion | 'todas' });
  const anio = Number(hoy().slice(0, 4));

  async function activarAvisos() {
    const ok = await pedirPermisoAvisos();
    setAvisosOn(ok);
    avisar(ok ? 'Avisos activados' : 'El navegador no dio permiso para avisos', ok ? 'ok' : 'error');
  }

  async function elegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setOcupado(true);
    try {
      setImportando(await leerCausasDeExcel(f));
    } catch (err) {
      avisar(err instanceof Error ? err.message : 'No se pudo leer el archivo', 'error');
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarImportacion() {
    if (!importando) return;
    setOcupado(true);
    // Reutiliza clientes existentes con el mismo nombre y crea los nuevos de una vez.
    const porNombre = new Map(datos.clientes.map((c) => [c.nombre.trim().toLowerCase(), c.id]));
    const nuevosClientes = new Map<string, NonNullable<FilaImportada['cliente']>>();
    for (const f of importando.filas) {
      const k = f.cliente?.nombre.trim().toLowerCase();
      if (f.cliente && k && !porNombre.has(k) && !nuevosClientes.has(k)) nuevosClientes.set(k, f.cliente);
    }
    const creados = await crearVarios('clientes', [...nuevosClientes.values()]);
    creados.forEach((c) => porNombre.set(c.nombre.trim().toLowerCase(), c.id));
    const causas = await crearVarios('causas', importando.filas.map((f) => ({
      ...f.causa,
      cliente_id: f.cliente ? porNombre.get(f.cliente.nombre.trim().toLowerCase()) ?? null : null,
    })));
    setOcupado(false);
    setImportando(null);
    avisar(`Se importaron ${causas.length} causas y ${creados.length} clientes nuevos`);
  }

  async function agregarInhabil(e: FormEvent) {
    e.preventDefault();
    if (!esFechaValida(inhabil.desde) || !inhabil.motivo.trim()) return;
    const hasta = esFechaValida(inhabil.hasta) && inhabil.hasta >= inhabil.desde ? inhabil.hasta : inhabil.desde;
    const n = diferenciaDias(inhabil.desde, hasta);
    if (n > 60) {
      avisar('El rango no puede superar los 60 días', 'error');
      return;
    }
    const filas = Array.from({ length: n + 1 }, (_, i) => ({ fecha: sumarDias(inhabil.desde, i), motivo: inhabil.motivo.trim(), jurisdiccion: inhabil.jurisdiccion }));
    await crearVarios('dias_inhabiles', filas);
    avisar(n ? `Se cargaron ${n + 1} días inhábiles` : 'Día inhábil cargado');
    setInhabil({ ...inhabil, hasta: '', motivo: '' });
  }

  async function cargarEjemplo() {
    if (!(repo instanceof RepositorioLocal)) return;
    if (datos.causas.length && !await confirmar('Esto reemplaza tus datos locales por datos de ejemplo. ¿Seguir?')) return;
    repo.reemplazarTodo(datosDeEjemplo());
    await recargar();
    avisar('Datos de ejemplo cargados');
  }

  async function borrarTodoLocal() {
    if (!(repo instanceof RepositorioLocal)) return;
    if (!await confirmar('¿Borrar todos los datos guardados en este dispositivo? Exportá un Excel antes si los querés conservar.')) return;
    repo.reemplazarTodo({ clientes: [], causas: [], eventos: [], honorarios: [], pagos: [], dias_inhabiles: [] });
    await recargar();
    avisar('Datos borrados');
  }

  const inhabilesFuturos = datos.dias_inhabiles.filter((d) => d.fecha >= sumarDias(hoy(), -30)).sort((a, b) => a.fecha.localeCompare(b.fecha));

  return (
    <>
      <Cabecera titulo="Ajustes" />

      <section className="tarjeta">
        <h2>Tu cuenta</h2>
        {repo.modo === 'nube' ? (
          <>
            <p>Entraste como <strong>{usuario?.email}</strong>. Tus datos se guardan en la nube, cifrados en tránsito, y sólo los ve tu estudio.</p>
            <button type="button" className="boton secundario" onClick={salir}><Icono nombre="salir" tam={18} /> Cerrar sesión</button>
          </>
        ) : (
          <p>Estás usando la app en <strong>modo local</strong>: los datos quedan sólo en este dispositivo. Exportá a Excel seguido para tener una copia.</p>
        )}
      </section>

      <section className="tarjeta">
        <h2>Avisos de vencimientos</h2>
        <p>Te avisamos 3 días antes, el día anterior y el mismo día de cada plazo y audiencia.</p>
        {!avisosDisponibles() ? <p className="nota">Este navegador no permite avisos. Instalá la app en el celular desde el menú del navegador.</p>
          : avisosOn ? <p className="nota ok"><Icono nombre="check" tam={16} /> Avisos activados en este dispositivo.</p>
            : <button type="button" className="boton" onClick={activarAvisos}><Icono nombre="campana" tam={18} /> Activar avisos</button>}
      </section>

      <section className="tarjeta">
        <h2>Excel</h2>
        <p>Traé tus causas desde una planilla o llevate todos tus datos cuando quieras.</p>
        <div className="fila-botones">
          <button type="button" className="boton" onClick={() => archivo.current?.click()} disabled={ocupado}><Icono nombre="subir" tam={18} /> Importar causas</button>
          <button type="button" className="boton secundario" onClick={() => exportarTodo(datos)}><Icono nombre="descargar" tam={18} /> Exportar todo</button>
          <button type="button" className="boton secundario" onClick={descargarPlantilla}>Descargar plantilla</button>
        </div>
        <input ref={archivo} type="file" accept=".xlsx" hidden onChange={elegirArchivo} aria-label="Archivo de Excel" />
        {importando && (
          <div className="vista-previa">
            <p><strong>{importando.filas.length} causas</strong> listas para importar.</p>
            {importando.filas.length > 0 && (
              <ul>{importando.filas.slice(0, 5).map((f, i) => <li key={i}>{f.causa.caratula}{f.cliente ? ` · ${f.cliente.nombre}` : ''}</li>)}</ul>
            )}
            {importando.avisos.length > 0 && <details><summary>{importando.avisos.length} filas con problemas</summary><ul>{importando.avisos.slice(0, 50).map((a) => <li key={a}>{a}</li>)}</ul></details>}
            <div className="fila-botones">
              <button type="button" className="boton secundario" onClick={() => setImportando(null)}>Cancelar</button>
              <button type="button" className="boton" onClick={confirmarImportacion} disabled={ocupado || importando.filas.length === 0}>Importar</button>
            </div>
          </div>
        )}
      </section>

      <section className="tarjeta">
        <h2>Días inhábiles</h2>
        <p>Cargá la feria de invierno, los días que declare una acordada o una caída del sistema. Los plazos los saltean.</p>
        <form className="form" onSubmit={agregarInhabil}>
          <div className="fila-campos">
            <Campo etiqueta="Desde" type="date" value={inhabil.desde} onChange={(e) => setInhabil({ ...inhabil, desde: e.target.value })} required />
            <Campo etiqueta="Hasta (opcional)" type="date" value={inhabil.hasta} onChange={(e) => setInhabil({ ...inhabil, hasta: e.target.value })} />
          </div>
          <div className="fila-campos">
            <Campo etiqueta="Motivo" value={inhabil.motivo} onChange={(e) => setInhabil({ ...inhabil, motivo: e.target.value })} required placeholder="Feria de invierno" />
            <Selector etiqueta="Jurisdicción" value={inhabil.jurisdiccion} onChange={(e) => setInhabil({ ...inhabil, jurisdiccion: e.target.value as Jurisdiccion | 'todas' })}>
              <option value="todas">Todas</option>
              {JURISDICCIONES.map((j) => <option key={j.valor} value={j.valor}>{j.nombre}</option>)}
            </Selector>
          </div>
          <button type="submit" className="boton secundario">Agregar</button>
        </form>
        {inhabilesFuturos.length > 0 && (
          <ul className="lista-simple">
            {inhabilesFuturos.map((d) => (
              <li key={d.id}>
                <span>{fechaCorta(d.fecha)} · {d.motivo}{d.jurisdiccion !== 'todas' ? ` (${JURISDICCIONES.find((j) => j.valor === d.jurisdiccion)?.nombre})` : ''}</span>
                <button type="button" className="boton-icono" aria-label={`Quitar ${d.fecha}`} onClick={() => borrar('dias_inhabiles', d.id)}><Icono nombre="basura" tam={16} /></button>
              </li>
            ))}
          </ul>
        )}
        <details>
          <summary>Feriados nacionales {anio} que ya están cargados</summary>
          <ul className="lista-simple">{feriadosDelAnio(anio).map((f) => <li key={f.fecha}><span>{fechaCorta(f.fecha)} · {f.nombre}</span></li>)}</ul>
          <p className="nota">También se saltea toda la feria judicial de enero.</p>
        </details>
      </section>

      {repo.modo === 'local' && (
        <section className="tarjeta">
          <h2>Probar la app</h2>
          <div className="fila-botones">
            <button type="button" className="boton secundario" onClick={cargarEjemplo}>Cargar datos de ejemplo</button>
            <button type="button" className="boton peligro" onClick={borrarTodoLocal}>Borrar todo</button>
          </div>
        </section>
      )}

      <section className="tarjeta">
        <h2>Tus datos son tuyos</h2>
        <p>No usamos tus causas para entrenar inteligencia artificial ni las compartimos. Podés exportar todo a Excel en cualquier momento.</p>
      </section>
    </>
  );
}
