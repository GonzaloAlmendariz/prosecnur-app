/**
 * Puntero de la sala (tecla L): un punto que sigue al cursor, con una estela corta, o un reflector que oscurece la sala
 * salvo un círculo alrededor del cursor. Sirve para señalar una barra o una cifra sin tocar la escena: no cambia nada
 * del recorrido y no se guarda.
 *
 * Solo dibuja: sigue al puntero escribiendo dos variables CSS en su propia caja, sin volver a dibujar React por cada
 * movimiento. No recibe punteros (`pointer-events: none`): los clics siguen llegando a la escena y a los controles.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef } from "react";
import type { PunteroDeSala as Modo } from "./preferenciasDeSala";

export function PunteroDeSala({ modo }: { modo: Exclude<Modo, "apagado"> }) {
  const caja = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = caja.current;
    if (!el) return undefined;
    const alMover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--tb-puntero-x", `${e.clientX - r.left}px`);
      el.style.setProperty("--tb-puntero-y", `${e.clientY - r.top}px`);
      el.dataset.visto = "";
    };
    document.addEventListener("pointermove", alMover);
    return () => document.removeEventListener("pointermove", alMover);
  }, []);
  return (
    <div ref={caja} className="tb-puntero" data-modo={modo} aria-hidden="true">
      {modo === "laser" ? (
        <>
          <i className="tb-puntero-estela" />
          <i className="tb-puntero-punto" />
        </>
      ) : (
        <i className="tb-puntero-reflector" />
      )}
    </div>
  );
}
