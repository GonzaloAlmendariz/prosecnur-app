/**
 * "Presentar" en la cabecera del armado: la acción principal de la vista. El botón presenta desde la primera escena,
 * como el de PowerPoint (al terminar de armar, la escena elegida es la última y la sala abría en el cierre); la flecha
 * de al lado abre de dónde y cómo: desde el inicio, desde esta escena o con la vista del expositor
 * (`?panel=expositor`, la misma dirección que abre la sala).
 *
 * El menú es el del módulo (`editor/MenuFlotante`): se abre con un clic, se recorre con las flechas y Esc devuelve el
 * foco a la flecha. No lleva `?panel=` propio, como los demás menús de la app.
 */

import { useRef, useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { ChevronDown, Monitor, Play, Presentation } from "../../../../vendor/lucide-react";
import { MenuFlotante } from "../editor/MenuFlotante";

/** De dónde parte la presentación que se pide desde el armado. */
export type ComoPresentar = "inicio" | "escena" | "expositor";

export type PresentarElRecorridoProps = {
  /** Número de la escena elegida, desde 1: "Desde esta escena" lo dice. */
  numero: number;
  alPresentar: (como: ComoPresentar) => void;
};

export function PresentarElRecorrido({ numero, alPresentar }: PresentarElRecorridoProps) {
  const flecha = useRef<HTMLButtonElement | null>(null);
  const [lugar, setLugar] = useState<DOMRect | null>(null);
  return (
    <span className="tablero-arm-presentar" role="group" aria-label="Presentar">
      <PulsoButton variant="primary" size="sm" className="tablero-arm-presentar-boton" ayuda="Presentar desde la primera escena" onClick={() => alPresentar("inicio")}>
        <Play size={14} aria-hidden="true" />
        Presentar
      </PulsoButton>
      <PulsoButton
        ref={flecha}
        variant="primary"
        size="sm"
        className="tablero-arm-presentar-flecha"
        aria-label="Opciones para presentar"
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        onClick={() => setLugar(flecha.current?.getBoundingClientRect() ?? null)}
      >
        <ChevronDown size={14} aria-hidden="true" />
      </PulsoButton>
      {lugar ? (
        <MenuFlotante
          lugar={lugar}
          ariaLabel="Presentar"
          alCerrar={(devolver) => {
            setLugar(null);
            if (devolver) flecha.current?.focus({ preventScroll: true });
          }}
          grupos={[
            {
              id: "desde",
              opciones: [
                { id: "inicio", texto: "Desde el inicio", icono: Presentation, alElegir: () => alPresentar("inicio") },
                { id: "escena", texto: `Desde esta escena (${numero})`, icono: Play, alElegir: () => alPresentar("escena") },
              ],
            },
            { id: "expositor", opciones: [{ id: "expositor", texto: "Con vista del expositor", icono: Monitor, alElegir: () => alPresentar("expositor") }] },
          ]}
        />
      ) : null}
    </span>
  );
}
