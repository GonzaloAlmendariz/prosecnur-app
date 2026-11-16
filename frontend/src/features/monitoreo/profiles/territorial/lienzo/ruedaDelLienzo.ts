import { useEffect, useRef, type RefObject } from "react";

/**
 * La rueda sobre los mapas de Monitoreo (Gonzalo, 2026-11-16): con la rueda
 * sola, la página baja o sube como en cualquier otra parte; el mapa se acerca
 * o se aleja solo con el pellizco del trackpad (llega como rueda con `ctrlKey`),
 * con Ctrl o Cmd más rueda, o con Mayús más rueda. Así el mapa no atrapa el
 * desplazamiento de la página ni esconde la barra de reproducción.
 *
 * El lienzo de Hojas de ruta escucha la rueda en su canvas; este filtro se
 * pone en un ancestro, en fase de captura, y detiene la rueda sola antes de
 * que llegue al canvas, sin `preventDefault`, para que el navegador desplace
 * la página.
 */

export type DestinoDeLaRueda = "pagina" | "mapa" | "mapa-con-mayus";

export function destinoDeLaRueda(ev: Pick<WheelEvent, "ctrlKey" | "metaKey" | "shiftKey">): DestinoDeLaRueda {
  if (ev.ctrlKey || ev.metaKey) return "mapa";
  if (ev.shiftKey) return "mapa-con-mayus";
  return "pagina";
}

/**
 * Con Mayús, el sistema convierte la rueda vertical en horizontal (`deltaX`).
 * El lienzo acerca con `deltaY`, así que se reenvía con el desplazamiento
 * vertical recuperado.
 */
export function desplazamientoConMayus(ev: Pick<WheelEvent, "deltaX" | "deltaY">): number {
  return Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
}

const reenviadas = new WeakSet<Event>();

export function useRuedaDelLienzo(contenedor: RefObject<HTMLElement | null>, alDejarPasar: () => void) {
  const aviso = useRef(alDejarPasar);
  aviso.current = alDejarPasar;
  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo) return;
    const filtrar = (ev: WheelEvent) => {
      if (reenviadas.has(ev)) return;
      const destino = destinoDeLaRueda(ev);
      if (destino === "mapa") return;
      ev.stopPropagation();
      if (destino === "pagina") {
        aviso.current();
        return;
      }
      ev.preventDefault();
      const copia = new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        clientX: ev.clientX,
        clientY: ev.clientY,
        deltaX: 0,
        deltaY: desplazamientoConMayus(ev),
        deltaMode: ev.deltaMode,
      });
      reenviadas.add(copia);
      ev.target?.dispatchEvent(copia);
    };
    nodo.addEventListener("wheel", filtrar, { capture: true, passive: false });
    return () => nodo.removeEventListener("wheel", filtrar, { capture: true });
  }, [contenedor]);
}
