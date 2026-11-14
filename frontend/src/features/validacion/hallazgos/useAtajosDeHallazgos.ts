import { useEffect, useRef } from "react";

import { atajoDeTecla, estaEscribiendo, type AtajoDeHallazgos } from "./atajosDeHallazgos";

/**
 * Escucha J, K y las cifras mientras la mesa tiene un hallazgo abierto. No
 * actúa con un diálogo modal o un panel abierto encima, ni si otra pieza ya
 * consumió la tecla.
 */
export function useAtajosDeHallazgos(activo: boolean, alPulsar: (atajo: AtajoDeHallazgos) => void) {
  const ref = useRef(alPulsar);
  ref.current = alPulsar;
  useEffect(() => {
    if (!activo) return undefined;
    const escuchar = (evento: KeyboardEvent) => {
      if (evento.defaultPrevented || evento.repeat) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const atajo = atajoDeTecla({
        key: evento.key,
        // Cualquier modificador anula el atajo: Cmd en macOS y Ctrl en Windows por igual.
        metaKey: evento.metaKey, ctrlKey: evento.ctrlKey,
        altKey: evento.altKey,
        escribiendo: estaEscribiendo(document.activeElement),
      });
      if (!atajo) return;
      evento.preventDefault();
      ref.current(atajo);
    };
    window.addEventListener("keydown", escuchar);
    return () => window.removeEventListener("keydown", escuchar);
  }, [activo]);
}
