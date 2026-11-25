/**
 * "Foco" y "Presentar desde aquí" en un bloque de la página (prototipo aprobado del foco, `tablero.js`, `.tab-acciones`):
 * dos botones de icono en la cabecera del bloque, junto a Imagen y Pantalla completa, tenues en reposo y plenos con el
 * puntero o el foco en el bloque. El bloque que está en la sala deja su hueco con filete en la página.
 *
 * Van en la cabecera que dibuja el bloque (`.tb-bloque-cab`), por un portal: la cabecera es del marco del bloque y
 * la sala es de la página. Fuera de la imagen exportada (`data-exportar="no"`).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useLayoutEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Presentation, ZoomIn } from "../../../../vendor/lucide-react";
import "./salaDesdeLaPagina.css";

export type AccionesDeSalaProps = {
  celda: RefObject<HTMLDivElement | null>;
  nombre: string;
  alFoco: () => void;
  alPresentar: () => void;
};

export function AccionesDeSalaEnLaPagina({ celda, nombre, alFoco, alPresentar }: AccionesDeSalaProps) {
  // La cabecera del bloque se busca en cada dibujo: el marco puede volver a montarla (otra carga, otro filtro).
  const [destino, setDestino] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const cab = celda.current?.querySelector<HTMLElement>(":scope > .tb-bloque > .tb-bloque-cab") ?? null;
    if (cab !== destino) setDestino(cab);
  });
  if (!destino) return null;
  const quien = nombre.trim() || "este gráfico";
  return createPortal(
    <span className="tb-bloque-sala" data-exportar="no">
      <button type="button" className="tb-lector-boton" aria-label={`Foco: ${quien}`} title="Foco" onClick={alFoco}>
        <ZoomIn size={15} aria-hidden="true" />
      </button>
      <button type="button" className="tb-lector-boton" aria-label={`Presentar desde ${quien}`} title="Presentar desde aquí" onClick={alPresentar}>
        <Presentation size={15} aria-hidden="true" />
      </button>
    </span>,
    destino,
  );
}
