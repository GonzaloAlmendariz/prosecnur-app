import { Check } from "lucide-react";

import { Panel } from "../../../components/Panel";
import type { PasoDeSeccion } from "./modeloPestanas";
import "./pasosDeSeccion.css";

/**
 * Indicador de pasos de la sección (3.5, 4.12, 5.5): dónde está la pestaña
 * dentro de su sección y cuáles ya tienen su contenido. Lo usan la mesa de
 * Muestra general y Barridos por grupo y la cabecera de pestaña de aulas.
 *
 * Con `onElegir` cada paso abre su pestaña, lo mismo que el rail (Gonzalo,
 * 09-12-2026: la barra se lee como pestañas y hacer clic no cambiaba la vista).
 * Sin él es solo indicador.
 */
export function PasosDeSeccion({ titulo, pasos, onElegir }: { titulo: string; pasos: readonly PasoDeSeccion[]; onElegir?: (id: string) => void }) {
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
            aria-current={!onElegir && p.actual ? "step" : undefined}
            data-qa-geometry-member
          >
            {onElegir ? (
              <button type="button" className="cmg-paso-boton" onClick={() => onElegir(p.id)} aria-current={p.actual ? "step" : undefined}>
                <ContenidoPaso paso={p} />
              </button>
            ) : (
              <ContenidoPaso paso={p} />
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function ContenidoPaso({ paso: p }: { paso: PasoDeSeccion }) {
  return (
    <>
      <span className="cmg-paso-numero" aria-hidden="true">
        {p.hecho ? <Check size={12} strokeWidth={3} /> : p.n}
      </span>
      <span className="cmg-paso-rotulo">{p.rotulo}</span>
      {p.hecho && <span className="pulso-sr-only">, hecho</span>}
    </>
  );
}
