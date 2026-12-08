// Aviso de un cálculo que lee preguntas de más abajo (H28, 2026-12-08): no se mueve solo; se dice por qué conviene
// moverlo y, si la pantalla puede, se ofrece moverlo justo después de lo que lee.

import { ArrowDown } from "../../../vendor/lucide-react";
import type { BuilderStructure } from "../types";
import type { Reubicacion } from "./ubicacionCalculo";
import { etiquetaPlana, type EtiquetaDe } from "./variablesLegibles";

export function AvisoUbicacionCalculo({ r, structure, etiquetaDe, onMover }: {
  r: Reubicacion;
  structure: BuilderStructure | null;
  etiquetaDe: EtiquetaDe;
  onMover?: () => void;
}) {
  const nombre = r.pregunta.label ? etiquetaPlana(r.pregunta.label, etiquetaDe) : r.pregunta.name;
  const repeticion = r.trasRepeticion ? [...(structure?.sections.values() ?? [])].find((s) => s.kind === "repeat" && s.endRowIndex === r.despuesDeFila) : undefined;
  const nombreRepeticion = repeticion ? etiquetaPlana(repeticion.label, etiquetaDe) || repeticion.name : "";
  const destino = repeticion ? `la repetición "${nombreRepeticion}"` : `"${nombre}"`;
  return (
    <div className="xfp-aviso xfp-aviso--accion" role="status">
      <span>
        {repeticion
          ? <>La fórmula lee la repetición "{nombreRepeticion}", que va más abajo: mientras no se llene, el cálculo no tiene esos datos.</>
          : <>La fórmula lee "{nombre}", que va más abajo: mientras no se responda, el cálculo no tiene ese dato.</>}
        {onMover ? null : <> Muévelo después de {repeticion ? "ella" : "esa pregunta"} en el Constructor.</>}
      </span>
      {onMover ? (
        <button type="button" className="xfp-boton" onClick={onMover}>
          <ArrowDown size={13} aria-hidden="true" /> Mover después de {destino}
        </button>
      ) : null}
    </div>
  );
}
