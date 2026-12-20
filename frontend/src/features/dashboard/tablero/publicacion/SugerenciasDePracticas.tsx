/**
 * "Buenas prácticas" en Publicación, Paquete: las sugerencias del tablero (`modelo/buenasPracticasTablero.ts`), cada una con
 * su página y, si la tiene, el enlace al bloque o a la página en Diseño. No impiden publicar.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { Check, Lightbulb, TriangleAlert } from "../../../../vendor/lucide-react";
import { SeccionDeHoja } from "../editor/controles/Hoja";
import type { Practica } from "../modelo/buenasPracticasTablero";

export type SugerenciasDePracticasProps = {
  practicas: readonly Practica[];
  /** Abre la página en Diseño y elige el bloque. Las sugerencias de una página entera nombran la página y no llevan enlace. */
  onVer?: (paginaId: string, bloqueId: string) => void;
};

/** Lo que comprueba la revisión, para que la lista vacía diga qué se miró y no solo que no hay nada. */
export const COMPROBACIONES = "Apertura con cifras, gráficos por página, valores escritos, decimales, títulos, ficha técnica y filtros del lector.";

export function SugerenciasDePracticas({ practicas, onVer }: SugerenciasDePracticasProps) {
  return (
    <SeccionDeHoja titulo="Buenas prácticas" icono={Lightbulb} cuenta={practicas.length || null} grupo="tablero/publicacion/practicas">
      {practicas.length ? (
        <ul className="tablero-publicacion-lista tablero-publicacion-practicas">
          {practicas.map((p, i) => {
            const { paginaId, bloqueId } = p;
            return (
            <li key={`${p.regla}-${p.bloqueId ?? p.paginaId ?? i}`} data-nivel={p.nivel}>
              {p.nivel === "aviso" ? <TriangleAlert size={14} aria-hidden="true" /> : <Lightbulb size={14} aria-hidden="true" />}
              <span>
                <span className="pulso-sr-only">{p.nivel === "aviso" ? "Aviso: " : "Sugerencia: "}</span>
                {p.texto}
                {onVer && paginaId && bloqueId ? (
                  <PulsoButton variant="secondary" size="sm" nav className="tablero-publicacion-practica-ver" onClick={() => onVer(paginaId, bloqueId)}>
                    Ver el bloque en Diseño
                  </PulsoButton>
                ) : null}
              </span>
            </li>
            );
          })}
        </ul>
      ) : (
        <p className="tablero-publicacion-practicas-vacio">
          <Check size={14} aria-hidden="true" />
          <span><strong>Sin sugerencias.</strong> {COMPROBACIONES}</span>
        </p>
      )}
    </SeccionDeHoja>
  );
}
