/**
 * Páginas del tablero como pestañas, tal como las ve el lector (prototipo aprobado, `v14-lector.css`,
 * `.tb-lector-paginas` y `.tb-mov-pestana-ind`): subrayado que pasa de la pestaña anterior a la nueva, sin
 * cuenta de bloques ni menú. Son pestañas reales: cada una controla el panel de la página y se recorren con las
 * flechas, Inicio y Fin. Con una sola página no hay lista de pestañas: queda su nombre si quien monta lo pide.
 *
 * Las usan la Vista previa de la app (con los id de su panel) y el tablero publicado. No usan `GlidingTabList`
 * del kit: el tablero publicado no importa `src/components` (ADR 0151 §11).
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Pagina } from "../modelo/tipos";
import { useExtremoDePestanas } from "./ExtremoDePestanas";
import { destinoDeTecla } from "./recorridos";
import { LARGO_PESTANA_DOS_LINEAS, recortarPorPalabra } from "./recortarNombre";
import { TodasLasPestanas } from "./TodasLasPestanas";
import { useActivaALaVista, useDesborde } from "./useFilaDePestanas";
import "./envoltura.css";

export type PestanasDelTableroProps = {
  paginas: readonly Pick<Pagina, "id" | "nombre">[];
  activa: string;
  alElegir: (id: string) => void;
  /** Id del botón de cada página: el panel de la página lo cita en `aria-labelledby`. */
  idDePestana: (pagina: string) => string;
  /** Id del panel que muestran las pestañas. */
  idDelPanel: string;
  /** Con una sola página, su nombre a la vista (si el título del tablero ya no es ese nombre). */
  nombreSolo?: boolean;
  /**
   * Al final de la fila, si cabe (la entrada a los recorridos); si no, pasa debajo. Sin él, el del contexto
   * (`ConExtremoDePestanas`).
   */
  extremo?: ReactNode;
};

const nombre = (p: Pick<Pagina, "nombre">) => p.nombre || "Página sin nombre";

export function PestanasDelTablero(props: PestanasDelTableroProps) {
  const delContexto = useExtremoDePestanas();
  const extremo = props.extremo ?? delContexto;
  // Siempre dentro de la franja de navegación, con o sin extremo: es la que se une a la cabecera y a la barra de
  // filtros en un solo panel (`envoltura.css`). Sin ella, en la Vista previa los filtros quedaban sueltos bajo las
  // pestañas y pegados a la primera tarjeta.
  if (!hayPestanas(props) && !extremo) return null;
  return (
    <div className="tb-env-nav">
      <Pestanas {...props} />
      {extremo ? <div className="tb-env-nav-extremo">{extremo}</div> : null}
    </div>
  );
}

/** Lo mismo que decide `Pestanas` para no dibujar nada: una sola página sin su nombre a la vista. */
const hayPestanas = ({ paginas, nombreSolo = false }: PestanasDelTableroProps) => paginas.length > 1 || (paginas.length === 1 && nombreSolo);

function Pestanas({ paginas, activa, alElegir, idDePestana, idDelPanel, nombreSolo = false }: PestanasDelTableroProps) {
  const lista = useRef<HTMLDivElement>(null);
  const [subrayado, setSubrayado] = useState<{ x: number; ancho: number } | null>(null);
  const varias = paginas.length > 1;
  const desborda = useDesborde(lista, paginas);
  useActivaALaVista(lista, activa, ".tb-env-pestana.is-activa");
  // El subrayado se mide por layout (offsetLeft), no con getBoundingClientRect: no lee una entrada en curso.
  useLayoutEffect(() => {
    const el = lista.current?.querySelector<HTMLElement>(".tb-env-pestana.is-activa");
    if (!el) return;
    const medido = { x: el.offsetLeft, ancho: el.offsetWidth };
    setSubrayado((antes) => (antes && antes.x === medido.x && antes.ancho === medido.ancho ? antes : medido));
  });
  if (!varias) {
    const sola = paginas[0];
    return sola && nombreSolo ? (
      <div className="tb-env-pestanas">
        <h2 className="tb-env-pagina-sola" id={idDePestana(sola.id)}>
          {nombre(sola)}
        </h2>
      </div>
    ) : null;
  }
  const actual = Math.max(0, paginas.findIndex((p) => p.id === activa));
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino = destinoDeTecla(e.key, actual, paginas.length);
    if (destino === null) return;
    e.preventDefault();
    const id = paginas[destino].id;
    alElegir(id);
    lista.current?.querySelector<HTMLButtonElement>(`#${CSS.escape(idDePestana(id))}`)?.focus();
  };
  return (
    <div className="tb-env-fila">
    <div
      ref={lista}
      className="tb-env-pestanas"
      role="tablist"
      aria-label="Páginas del tablero"
      onKeyDown={alTeclear}
      data-gliding-opt-out="Pestañas de página del lector: las dibuja la envoltura que comparten la Vista previa y el tablero publicado, que no importa el kit de la app (ADR 0151 §11)."
    >
      {paginas.map((p) => {
        const esActiva = p.id === activa;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={idDePestana(p.id)}
            aria-selected={esActiva}
            aria-controls={idDelPanel}
            tabIndex={esActiva ? 0 : -1}
            className={`tb-env-pestana${esActiva ? " is-activa" : ""}`}
            onClick={() => alElegir(p.id)}
            aria-label={nombre(p)}
            data-gliding-opt-out="Pestaña de página del lector; ver su lista."
          >
            <PestanaRecortada nombre={nombre(p)} />
          </button>
        );
      })}
      {subrayado ? (
        <i
          className="tb-env-subrayado"
          aria-hidden="true"
          style={{ "--tb-env-x": `${subrayado.x}px`, "--tb-env-ancho-n": String(subrayado.ancho) } as CSSProperties}
        />
      ) : null}
    </div>
    {desborda ? <TodasLasPestanas elementos={paginas.map((p) => ({ id: p.id, nombre: nombre(p) }))} activa={activa} alElegir={alElegir} etiqueta="Todas las páginas" /> : null}
    </div>
  );
}

/**
 * Nombre en hasta dos líneas, recortado por palabra solo si no cabe en ellas; el marcador de recorte lo pone el CSS y el
 * nombre entero va en el nombre accesible del botón. Sin `title`: el globo del sistema tapaba la pestaña de al lado.
 */
function PestanaRecortada({ nombre }: { nombre: string }) {
  const { texto, recortado } = recortarPorPalabra(nombre, LARGO_PESTANA_DOS_LINEAS);
  return <span className={`tb-env-pestana-nombre${recortado ? " es-recortado" : ""}`}>{texto}</span>;
}
