import { Check } from "lucide-react";

import { Panel } from "../../../components/Panel";
import type { PasoDeSeccion } from "./modeloPestanas";
import "./pasosDeSeccion.css";

/**
 * Indicador de pasos de la sección (3.5, 4.12, 5.5): dónde está la pestaña
 * dentro de su sección y cuáles ya tienen su contenido. No navega: elegir
 * pestaña es del rail, y una segunda navegación de la misma dimensión la
 * duplicaría. Lo usan la mesa de Muestra general y Barridos por grupo y la
 * cabecera de pestaña de aulas.
 */
export function PasosDeSeccion({ titulo, pasos }: { titulo: string; pasos: readonly PasoDeSeccion[] }) {
  return (
    <Panel noPadding className="cmg-pasos-marco">
      <ol
        className="cmg-pasos"
        aria-label={`Pasos de ${titulo}`}
        data-qa-geometry-group="calc-muestra/pasos-de-seccion"
        data-qa-geometry-contract="equal"
      >
        {pasos.map((p) => (
          <li
            key={p.id}
            className="cmg-paso"
            data-actual={p.actual || undefined}
            data-hecho={p.hecho || undefined}
            aria-current={p.actual ? "step" : undefined}
            data-qa-geometry-member
          >
            <span className="cmg-paso-numero" aria-hidden="true">
              {p.hecho ? <Check size={12} strokeWidth={3} /> : p.n}
            </span>
            <span className="cmg-paso-rotulo">{p.rotulo}</span>
            {p.hecho && <span className="pulso-sr-only">, hecho</span>}
          </li>
        ))}
      </ol>
    </Panel>
  );
}
