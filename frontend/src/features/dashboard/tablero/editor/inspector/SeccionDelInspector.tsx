/**
 * Sección plegable del inspector, con el resumen de su valor a la vista cuando
 * está cerrada (prototipo aprobado, `editor.js`, `seccion`). Junto al título
 * puede decir a qué se refiere (`detalle`) y llevar acciones a la derecha. El botón de la
 * cabecera declara `aria-expanded` y apunta al cuerpo. Cerrada no dibuja su
 * contenido: el cuerpo se desmonta, así ninguna hoja puede dejarlo a la vista.
 */

import { useId, useState, type ReactNode } from "react";
import { useBuscandoAjuste } from "./formato/busquedaDeAjuste";
import { ChevronRight, type LucideIcon } from "../../../../../vendor/lucide-react";

export type SeccionDelInspectorProps = {
  titulo: string;
  /** Ícono de la sección, del mismo trazo y tamaño en todo el panel. */
  icono?: LucideIcon;
  resumen?: ReactNode;
  /** A qué se refiere la sección (el bloque, la página), junto al título y siempre a la vista. */
  detalle?: string;
  /** Acciones de la sección (restablecer), a la derecha de la cabecera y fuera de su botón. */
  acciones?: ReactNode;
  abierta?: boolean;
  children: ReactNode;
};

export function SeccionDelInspector({ titulo, icono: Icono, resumen, detalle, acciones, abierta = true, children }: SeccionDelInspectorProps) {
  const [abiertaAMano, setOn] = useState(abierta);
  // Mientras se busca un ajuste, la sección que queda a la vista está abierta: lo buscado se ve sin otro clic.
  const buscando = useBuscandoAjuste();
  const on = abiertaAMano || buscando;
  const id = useId();
  return (
    <section className={`tablero-insp-sec${on ? " is-abierta" : ""}${acciones ? " con-acciones" : ""}`}>
      <button type="button" className="tablero-insp-sec-cab" aria-expanded={on} aria-controls={id} onClick={() => setOn((x) => !x)}>
        {Icono ? <Icono className="tablero-insp-sec-icono" size={15} strokeWidth={1.75} aria-hidden="true" /> : null}
        <span className="tablero-insp-sec-tit">{titulo}</span>
        {detalle ? <span className="tablero-insp-sec-detalle" title={detalle}>{detalle}</span> : null}
        {resumen && !on ? <span className="tablero-insp-sec-res">{resumen}</span> : null}
        <ChevronRight className="tablero-insp-sec-flecha" size={14} aria-hidden="true" />
      </button>
      {acciones ? <span className="tablero-insp-sec-acciones">{acciones}</span> : null}
      <div
        className="tablero-insp-sec-cuerpo"
        id={id}
        hidden={!on}
        data-qa-geometry-group={`tablero/inspector/${titulo}`}
        data-qa-geometry-contract="intrinsic"
      >
        {on ? children : null}
      </div>
    </section>
  );
}
