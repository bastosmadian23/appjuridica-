import { useEffect, useId, useRef, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

// ---------------------------------------------------------------- Íconos (trazo, sin emojis)

const TRAZOS: Record<string, ReactNode> = {
  hoy: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  causas: <><path d="M3 7h18v13H3z" /><path d="M8 7V4h8v3" /></>,
  agenda: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  clientes: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  honorarios: <path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6" />,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  calculadora: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  buscar: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  whatsapp: <path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2L9.5 8z" />,
  check: <path d="m5 12 5 5L20 7" />,
  basura: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  editar: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13 7 4 4" /></>,
  volver: <path d="M15 5l-7 7 7 7" />,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  campana: <><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  descargar: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
  subir: <><path d="M12 20V9M7 14l5-5 5 5" /><path d="M5 4h14" /></>,
  salir: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  ubicacion: <><path d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
};

export function Icono({ nombre, tam = 20 }: { nombre: keyof typeof TRAZOS | string; tam?: number }) {
  return (
    <svg aria-hidden="true" width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[nombre]}
    </svg>
  );
}

// ---------------------------------------------------------------- Formularios

interface BaseCampo {
  etiqueta: string;
  ayuda?: string;
}

export function Campo({ etiqueta, ayuda, ...props }: BaseCampo & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} {...props} />
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

export function Selector({ etiqueta, ayuda, children, ...props }: BaseCampo & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} {...props}>{children}</select>
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

export function AreaTexto({ etiqueta, ayuda, ...props }: BaseCampo & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <textarea id={id} rows={3} {...props} />
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

// ---------------------------------------------------------------- Modal accesible con <dialog>

export function Modal({ titulo, abierto, alCerrar, children }: { titulo: string; abierto: boolean; alCerrar(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className="modal" onClose={alCerrar} onCancel={alCerrar} aria-labelledby={`${titulo}-t`}>
      <div className="modal-cabecera">
        <h2 id={`${titulo}-t`}>{titulo}</h2>
        <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar">
          <Icono nombre="cerrar" />
        </button>
      </div>
      {abierto && children}
    </dialog>
  );
}

// ---------------------------------------------------------------- Varios

export function Vacio({ titulo, texto, accion }: { titulo: string; texto: string; accion?: ReactNode }) {
  return (
    <div className="vacio">
      <h3>{titulo}</h3>
      <p>{texto}</p>
      {accion}
    </div>
  );
}

export function Cabecera({ titulo, subtitulo, accion, volver }: { titulo: string; subtitulo?: string; accion?: ReactNode; volver?: () => void }) {
  return (
    <header className="cabecera">
      <div className="cabecera-texto">
        {volver && (
          <button type="button" className="boton-icono volver" onClick={volver} aria-label="Volver">
            <Icono nombre="volver" />
          </button>
        )}
        <div>
          {subtitulo && <p className="subtitulo">{subtitulo}</p>}
          <h1>{titulo}</h1>
        </div>
      </div>
      {accion}
    </header>
  );
}

export type Urgencia = 'vencido' | 'hoy' | 'pronto' | 'tranquilo' | 'hecho';

export function urgenciaDe(diasHabilesQueFaltan: number, fecha: string, hoy: string, completado: boolean): Urgencia {
  if (completado) return 'hecho';
  if (fecha < hoy) return 'vencido';
  if (fecha === hoy) return 'hoy';
  if (diasHabilesQueFaltan <= 3) return 'pronto';
  return 'tranquilo';
}

// ---------------------------------------------------------------- Confirmaciones
// Diálogo propio en lugar de window.confirm: se ve igual en todos los dispositivos
// y funciona también cuando la app corre dentro de un marco.

type Pedido = { texto: string; resolver(ok: boolean): void };
let mostrarPedido: ((p: Pedido) => void) | null = null;

export function confirmar(texto: string): Promise<boolean> {
  return new Promise((resolver) => {
    if (mostrarPedido) mostrarPedido({ texto, resolver });
    else resolver(window.confirm(texto));
  });
}

export function Confirmador() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  useEffect(() => {
    mostrarPedido = setPedido;
    return () => { mostrarPedido = null; };
  }, []);
  const cerrar = (ok: boolean) => {
    pedido?.resolver(ok);
    setPedido(null);
  };
  return (
    <Modal titulo="Confirmar" abierto={!!pedido} alCerrar={() => cerrar(false)}>
      <div className="form">
        <p>{pedido?.texto}</p>
        <div className="acciones-form">
          <button type="button" className="boton secundario" onClick={() => cerrar(false)}>Cancelar</button>
          <button type="button" className="boton peligro-lleno" onClick={() => cerrar(true)} autoFocus>Sí, seguir</button>
        </div>
      </div>
    </Modal>
  );
}
