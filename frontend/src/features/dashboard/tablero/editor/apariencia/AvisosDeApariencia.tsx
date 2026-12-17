/**
 * Avisos de buenas prácticas sobre el formato, el modo y la paleta del tablero, bajo la galería. Sin avisos no se
 * dibuja nada: la galería no anuncia que todo está bien.
 */

import { AlertTriangle, Lightbulb } from "../../../../../vendor/lucide-react";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import { avisosDeApariencia } from "./fuentes";

export function AvisosDeApariencia({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero | null }) {
  const avisos = avisosDeApariencia(tablero, fuente);
  if (!avisos.length) return null;
  return (
    <section className="tablero-apa-sec" aria-labelledby="tablero-apa-avisos">
      <h3 id="tablero-apa-avisos" className="tablero-apa-tit">Buenas prácticas</h3>
      <ul className="tablero-apa-avisos">
        {avisos.map((a) => (
          <li key={a.texto} data-nivel={a.nivel}>
            {a.nivel === "aviso" ? <AlertTriangle size={14} aria-hidden="true" /> : <Lightbulb size={14} aria-hidden="true" />}
            <span>{a.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
