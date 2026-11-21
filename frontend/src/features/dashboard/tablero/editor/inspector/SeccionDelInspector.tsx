/**
 * Sección plegable del inspector, con el resumen de su valor a la vista cuando
 * está cerrada (prototipo aprobado, `editor.js`, `seccion`). El botón de la
 * cabecera declara `aria-expanded` y apunta al cuerpo.
 */

import { useId, useState, type ReactNode } from "react";
import { ChevronRight } from "../../../../../vendor/lucide-react";

export function SeccionDelInspector({ titulo, resumen, abierta = true, children }: { titulo: string; resumen?: ReactNode; abierta?: boolean; children: ReactNode }) {
  const [on, setOn] = useState(abierta);
  const id = useId();
  return (
    <section className={`tablero-insp-sec${on ? " is-abierta" : ""}`}>
      <button type="button" className="tablero-insp-sec-cab" aria-expanded={on} aria-controls={id} onClick={() => setOn((x) => !x)}>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="tablero-insp-sec-tit">{titulo}</span>
        {resumen && !on ? <span className="tablero-insp-sec-res">{resumen}</span> : null}
      </button>
      <div
        className="tablero-insp-sec-cuerpo"
        id={id}
        hidden={!on}
        data-qa-geometry-group={`tablero/inspector/${titulo}`}
        data-qa-geometry-contract="intrinsic"
      >
        {children}
      </div>
    </section>
  );
}
