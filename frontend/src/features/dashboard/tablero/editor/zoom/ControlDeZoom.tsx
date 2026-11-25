/**
 * Zoom del lienzo en el extremo derecho de su barra (prototipo, `zoomHtml`): Alejar, la escala vigente, Acercar,
 * "Ajustar al ancho" y "Página entera". Los dos últimos son modos: quedan pulsados (el kit los marca por
 * `aria-pressed`) mientras rigen y siguen a la ventana y a la página.
 */

import { PulsoButton } from "../../../../../components/PulsoButton";
import { Maximize2, Minus, MoveHorizontal, Plus } from "../../../../../vendor/lucide-react";
import { NIVELES, porcentaje } from "./escala";
import { useZoomDelLienzo } from "./useZoomDelLienzo";
import "./zoom.css";

const ICONO = 14;

export function ControlDeZoom({ escala }: { escala: number }) {
  const modo = useZoomDelLienzo((s) => s.modo);
  const { pasar, ajustarAlAncho, paginaEntera } = useZoomDelLienzo.getState();
  const minimo = NIVELES[0];
  const maximo = NIVELES[NIVELES.length - 1];
  return (
    <span className="tablero-zoom" role="group" aria-label="Zoom del lienzo">
      <PulsoButton variant="icon" size="sm" aria-label="Alejar" ayuda="Alejar" disabled={escala <= minimo + 0.001} onClick={() => pasar(escala, "menos")}>
        <Minus size={ICONO} aria-hidden="true" />
      </PulsoButton>
      <output className="tablero-zoom-valor" aria-live="polite" aria-label={`Zoom ${porcentaje(escala)}`}>
        {porcentaje(escala)}
      </output>
      <PulsoButton variant="icon" size="sm" aria-label="Acercar" ayuda="Acercar" disabled={escala >= maximo - 0.001} onClick={() => pasar(escala, "mas")}>
        <Plus size={ICONO} aria-hidden="true" />
      </PulsoButton>
      <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
      <PulsoButton
        variant="icon"
        size="sm"
        aria-label="Ajustar al ancho"
        aria-pressed={modo === "ancho"}
        ayuda="Ajustar al ancho"
        onClick={ajustarAlAncho}
      >
        <MoveHorizontal size={ICONO} aria-hidden="true" />
      </PulsoButton>
      <PulsoButton
        variant="icon"
        size="sm"
        aria-label="Página entera"
        aria-pressed={modo === "pagina"}
        ayuda="Página entera"
        onClick={paginaEntera}
      >
        <Maximize2 size={ICONO} aria-hidden="true" />
      </PulsoButton>
    </span>
  );
}
