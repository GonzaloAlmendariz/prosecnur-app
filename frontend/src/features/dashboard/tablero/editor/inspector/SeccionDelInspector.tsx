/**
 * Sección plegable del inspector, con el resumen de su valor a la vista cuando
 * está cerrada (prototipo aprobado, `editor.js`, `seccion`). El botón de la
 * cabecera declara `aria-expanded` y apunta al cuerpo. Cerrada no dibuja su
 * contenido: el cuerpo se desmonta, así ninguna hoja puede dejarlo a la vista.
 */

import { useId, useState, type ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "../../../../../vendor/lucide-react";

export type SeccionDelInspectorProps = {
  titulo: string;
  /** Ícono de la sección, del mismo trazo y tamaño en todo el panel. */
  icono?: LucideIcon;
  resumen?: ReactNode;
  abierta?: boolean;
  children: ReactNode;
};

export function SeccionDelInspector({ titulo, icono: Icono, resumen, abierta = true, children }: SeccionDelInspectorProps) {
  const [on, setOn] = useState(abierta);
  const id = useId();
  return (
    <section className={`tablero-insp-sec${on ? " is-abierta" : ""}`}>
      <button type="button" className="tablero-insp-sec-cab" aria-expanded={on} aria-controls={id} onClick={() => setOn((x) => !x)}>
        {Icono ? <Icono className="tablero-insp-sec-icono" size={15} strokeWidth={1.75} aria-hidden="true" /> : null}
        <span className="tablero-insp-sec-tit">{titulo}</span>
        {resumen && !on ? <span className="tablero-insp-sec-res">{resumen}</span> : null}
        <ChevronRight className="tablero-insp-sec-flecha" size={14} aria-hidden="true" />
      </button>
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
