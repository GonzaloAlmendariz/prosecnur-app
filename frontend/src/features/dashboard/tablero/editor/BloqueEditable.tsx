/**
 * Un bloque en el lienzo de Diseño: el bloque publicado (`bloques/registro`) dentro
 * de una celda que se selecciona, se arrastra y se redimensiona (prototipo,
 * `#tb-panel-pagina > .tb-bloque`).
 *
 * - La celda es el control: un botón de alternar (`aria-pressed` = seleccionado) con
 *   la descripción de dnd-kit para moverlo con el teclado. El contenido del bloque
 *   queda inerte: en el editor no se lee ni se pulsa, se mueve.
 * - Clic selecciona; Mayús o Cmd o Ctrl con clic suma o quita. Doble clic o Enter
 *   editan el título; clic derecho, la tecla de menú o Mayús F10 abren el menú.
 * - Con un solo bloque seleccionado aparecen sus ocho asas.
 * - La medida de un gesto y el aviso de un bloque guardado fuera de su límite no van
 *   dentro de la celda: los dibuja el lienzo en su capa de pantalla, a la letra de la
 *   interfaz y sin tapar el contenido (`zoom/CapaDePantalla.tsx`). La celda los nombra
 *   con `aria-describedby` y se marca con `data-fuera-de-limite`.
 */

import { useDraggable } from "@dnd-kit/core";
import { useCallback, type CSSProperties, type KeyboardEvent as EventoDeTeclado, type MouseEvent as EventoDeRaton } from "react";

import { conModificador } from "../../../../lib/teclado";
import { componenteDe } from "../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ASAS, type Asa } from "../modelo/operaciones";
import type { Bloque } from "../modelo/tipos";
import type { PropsDeAsa } from "./useRedimensionar";

export type BloqueEditableProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  /** Título que ve el analista (para el nombre accesible y los avisos). */
  titulo: string;
  seleccionado: boolean;
  /** Único seleccionado: muestra las asas. */
  conAsas: boolean;
  /** Es el bloque que se arrastra: queda como hueco atenuado donde caería. */
  origen: boolean;
  /** Se mueve con el que se arrastra (selección múltiple). */
  enGrupo: boolean;
  /** Se está redimensionando: el lienzo dibuja su medida debajo. */
  redimensionando: boolean;
  /** Id del aviso de límite que describe al bloque (E31), si está guardado fuera de su límite. */
  descritoPor?: string;
  /** Está guardado fuera de su límite, diga o no una frase. */
  fueraDeLimite?: boolean;
  /** Su título se está escribiendo en sitio: el título dibujado se oculta bajo el campo. */
  editandoTitulo: boolean;
  registrar: (id: string, el: HTMLElement | null) => void;
  propsDeAsa: (asa: Asa) => PropsDeAsa;
  alSeleccionar: (id: string, sumar: boolean) => void;
  alEnfocar: (id: string) => void;
  alMenu: (id: string, lugar: { x: number; y: number } | DOMRect) => void;
  alEditarTitulo: (id: string) => void;
  /** Un clic que llega justo después de soltar un arrastre no cambia la selección. */
  ignorarClic: () => boolean;
};

/** El contenido del bloque no recibe foco ni lo anuncia el lector: en el editor la celda es el control. */
function inerte(el: HTMLDivElement | null) {
  el?.setAttribute("inert", "");
}

export function BloqueEditable(props: BloqueEditableProps) {
  const { bloque, carga, contexto, titulo, seleccionado, conAsas, origen, enGrupo, redimensionando, registrar } = props;
  const { setNodeRef, listeners, attributes } = useDraggable({ id: bloque.id, attributes: { roleDescription: "bloque" } });
  const Componente = componenteDe(bloque.tipo);
  const p = bloque.posicion;

  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      setNodeRef(el);
      registrar(bloque.id, el);
    },
    [setNodeRef, registrar, bloque.id],
  );

  const alClic = (e: EventoDeRaton<HTMLDivElement>) => {
    if (props.ignorarClic()) return;
    props.alSeleccionar(bloque.id, e.shiftKey || conModificador(e));
  };

  const alMenuContextual = (e: EventoDeRaton<HTMLDivElement>) => {
    e.preventDefault();
    if (!seleccionado) props.alSeleccionar(bloque.id, false);
    props.alMenu(bloque.id, { x: e.clientX, y: e.clientY });
  };

  const alTeclear = (e: EventoDeTeclado<HTMLDivElement>) => {
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      if (!seleccionado) props.alSeleccionar(bloque.id, false);
      props.alMenu(bloque.id, e.currentTarget.getBoundingClientRect());
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !conModificador(e)) {
      e.preventDefault();
      props.alEditarTitulo(bloque.id);
      return;
    }
    listeners?.onKeyDown?.(e);
  };

  const clases = [
    "tablero-celda",
    seleccionado ? "is-seleccionada" : "",
    origen ? "is-origen" : "",
    enGrupo ? "is-en-grupo" : "",
    redimensionando ? "is-redimensionando" : "",
    props.editandoTitulo ? "is-editando-titulo" : "",
  ].filter(Boolean).join(" ");

  return (
    <div
      ref={ref}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-pressed={seleccionado}
      aria-label={titulo}
      aria-describedby={[attributes["aria-describedby"], props.descritoPor].filter(Boolean).join(" ") || undefined}
      className={clases}
      data-bloque={bloque.id}
      data-fuera-de-limite={props.fueraDeLimite ? "" : undefined}
      style={{ gridColumn: `${p.col + 1} / span ${p.ancho}`, gridRow: `${p.fila + 1} / span ${p.alto}` } as CSSProperties}
      onClick={alClic}
      onDoubleClick={(e) => {
        e.preventDefault();
        props.alEditarTitulo(bloque.id);
      }}
      onContextMenu={alMenuContextual}
      onKeyDown={alTeclear}
      onFocus={(e) => {
        if (e.target === e.currentTarget && e.currentTarget.matches(":focus-visible")) props.alEnfocar(bloque.id);
      }}
    >
      <div ref={inerte} className="tablero-celda-contenido">
        <Componente bloque={bloque} carga={carga} contexto={contexto} resaltado={null} />
      </div>
      {conAsas && !origen ? (
        // Las ocho asas comparten caja de agarre (C2); el dibujo, más chico, va centrado sobre el trazo del marco.
        <span className="tablero-asas" aria-hidden="true" data-qa-geometry-group="tablero/lienzo/asas" data-qa-geometry-contract="equal">
          {ASAS.map((asa) => <span key={asa} className="tablero-asa" data-asa={asa} data-qa-geometry-member {...props.propsDeAsa(asa)} />)}
        </span>
      ) : null}
    </div>
  );
}
