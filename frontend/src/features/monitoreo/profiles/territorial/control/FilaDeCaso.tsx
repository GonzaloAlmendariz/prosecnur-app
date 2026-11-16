import type { MouseEvent } from "react";
import { CAUSA_SIN_MEDIR, SIN_MEDIR, partesDelAplicador, type CasoDeBandeja } from "./bandejaModel";

/** Controles que atienden su propio clic: la fila no lo repite. */
const CONTROLES = "button, a, input, select, textarea, label, summary, [role='button']";

/**
 * ¿El clic en la fila abre el caso? No cuando cae en un control (el botón del código ya lo atiende: abriría y
 * cerraría en el mismo clic) ni cuando termina una selección de texto dentro de la fila.
 */
export function clicDeFilaAbre({ objetivo, fila, seleccion }: { objetivo: EventTarget | null; fila: Element; seleccion: Selection | null }): boolean {
  if (objetivo instanceof Element) {
    const control = objetivo.closest(CONTROLES);
    if (control && fila.contains(control)) return false;
  }
  if (seleccion && !seleccion.isCollapsed && seleccion.toString().trim() !== "") {
    const nodo = seleccion.anchorNode;
    if (nodo && fila.contains(nodo)) return false;
  }
  return true;
}

/**
 * El encuestador en una línea: el código siempre y el nombre solo si cabe entero (N6). El nombre va en su propia
 * pieza; si no cabe junto al código, salta a una segunda línea que la celda no muestra (`bandeja.css`), y con la
 * tabla angosta se manda ahí siempre. Nunca queda medio nombre a la vista; el completo está en el `title` de la celda.
 */
function Aplicador({ aplicador }: { aplicador: string }) {
  const { codigo, nombre } = partesDelAplicador(aplicador);
  if (!codigo) return <>{aplicador}</>;
  return (
    <span className="mon-ban-aplicador">
      <span className="mon-ban-aplicador-codigo">{codigo}</span>
      {nombre ? <span className="mon-ban-aplicador-nombre">, {nombre}</span> : null}
    </span>
  );
}

/**
 * Una fila de Control › Bandeja. Toda la fila abre la ficha del caso; el botón del código sigue siendo el control
 * de teclado (Tab y Enter) y el que anuncia si el caso está abierto (`aria-pressed`).
 */
export function FilaDeCaso({ caso, elegido, onAlternar }: { caso: CasoDeBandeja; elegido: boolean; onAlternar: () => void }) {
  const alClic = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.button !== 0) return;
    if (!clicDeFilaAbre({ objetivo: event.target, fila: event.currentTarget, seleccion: window.getSelection() })) return;
    // La fila reenvía al botón del código: un solo control decide, y su clic vuelve aquí ya dentro de un control.
    event.currentTarget.querySelector<HTMLButtonElement>("th button")?.click();
  };
  return (
    <tr role="row" data-clic-delegado="la fila reenvía al botón del código" className={`is-abrible${elegido ? " is-elegido" : ""}`} title={caso.distrito} onClick={alClic}>
      <th scope="row">
        <button type="button" aria-pressed={elegido} aria-label={`Caso ${caso.etiqueta}: ${caso.rotuloDeMotivo}`} onClick={onAlternar}>
          {caso.etiqueta}
        </button>
      </th>
      <td className="is-dia"><span>{caso.dia}</span>{caso.hora ? <> <span>{caso.hora}</span></> : null}</td>
      <td className="is-distrito" title={caso.distrito}><span className="mon-ban-recorte">{caso.distrito}</span></td>
      <td>{caso.ump || "—"}</td>
      <td className="is-aplicador" title={caso.aplicador}><Aplicador aplicador={caso.aplicador} /></td>
      <td title={caso.rotuloDeMotivo}><span className="mon-ban-recorte">{caso.rotuloDeMotivo}</span></td>
      <td className="is-num" title={caso.distancia === SIN_MEDIR ? CAUSA_SIN_MEDIR : undefined}>{caso.distancia}</td>
      <td className="is-num">{caso.duracion}</td>
    </tr>
  );
}
