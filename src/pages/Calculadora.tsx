import { useState } from 'react';
import { useDatos } from '../state/datos';
import { ANIOS_CON_CALENDARIO_OFICIAL, calcularPlazo, desdeFecha, esFechaValida, fechaCorta, fechaLarga, hoy } from '../lib/fechas';
import { JURISDICCIONES, type Jurisdiccion } from '../lib/types';
import { Cabecera, Campo, Modal, Selector } from '../components/ui';
import { FormEvento } from '../components/formularios';

export default function Calculadora() {
  const { calendario } = useDatos();
  const [notificado, setNotificado] = useState(hoy());
  const [dias, setDias] = useState('5');
  const [jurisdiccion, setJurisdiccion] = useState<Jurisdiccion>('nacional');
  const [agendar, setAgendar] = useState(false);

  const n = Number(dias);
  const valido = esFechaValida(notificado) && Number.isInteger(n) && n >= 1 && n <= 365;
  const r = valido ? calcularPlazo(notificado, n, calendario(jurisdiccion)) : null;
  const anioSinCalendario = r && !ANIOS_CON_CALENDARIO_OFICIAL.includes(desdeFecha(r.vence).getUTCFullYear());

  return (
    <>
      <Cabecera titulo="Calculadora de plazos" subtitulo="Días hábiles judiciales" />
      <div className="tarjeta form">
        <div className="fila-campos">
          <Campo etiqueta="Notificado el" type="date" value={notificado} onChange={(e) => setNotificado(e.target.value)} />
          <Campo etiqueta="Días hábiles" type="number" min={1} max={365} inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </div>
        <Selector etiqueta="Jurisdicción" value={jurisdiccion} onChange={(e) => setJurisdiccion(e.target.value as Jurisdiccion)}
          ayuda="Se usan los días inhábiles que cargaste en Ajustes para esa jurisdicción.">
          {JURISDICCIONES.map((j) => <option key={j.valor} value={j.valor}>{j.nombre}</option>)}
        </Selector>
        {!valido && <p className="nota alerta">Completá una fecha válida y entre 1 y 365 días.</p>}
        {r && (
          <>
            <div className="resultado grande" aria-live="polite">
              <span>Vence el</span>
              <strong>{fechaLarga(r.vence)}</strong>
              <small>Empieza a correr el {fechaLarga(r.empieza)}. Plazo de gracia (cargo): primeras horas del {fechaLarga(r.diaDeGracia)}.</small>
            </div>
            {anioSinCalendario && (
              <p className="nota alerta">El vencimiento cae en un año sin calendario oficial cargado: los feriados trasladables pueden cambiar. Revisalo cuando se publique el decreto.</p>
            )}
            {r.salteados.length > 0 && (
              <details className="detalle-salteados">
                <summary>Se saltearon {r.salteados.length} días inhábiles</summary>
                <ul>{r.salteados.map((s) => <li key={s.fecha}><span>{fechaCorta(s.fecha)}</span> {s.motivo}</li>)}</ul>
              </details>
            )}
            <button type="button" className="boton" onClick={() => setAgendar(true)}>Agendar este plazo</button>
          </>
        )}
        <p className="nota">El día de la notificación no se cuenta. Se saltean sábados, domingos, feriados nacionales, la feria de enero y los días inhábiles que cargues. Verificá siempre el cómputo con el código procesal aplicable.</p>
      </div>
      <Modal titulo="Agendar plazo" abierto={agendar} alCerrar={() => setAgendar(false)}>
        <FormEvento key={`${notificado}-${dias}`} alTerminar={() => setAgendar(false)}
          prefill={{ tipo: 'plazo', fecha: r?.vence, notificado_el: notificado, dias_habiles: n }} />
      </Modal>
    </>
  );
}
