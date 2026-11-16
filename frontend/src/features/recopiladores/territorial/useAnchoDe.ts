// El ancho real de un contenedor, medido con ResizeObserver (no el de la ventana): la tabla de UMP decide sus
// columnas por el espacio que de verdad le queda al lado del inspector. Devuelve el ancho (`null` hasta la
// primera medida) y un ref de callback: si el contenedor aparece más tarde (tras un vacío), se mide igual.

import { useCallback, useRef, useState } from "react";

export function useAnchoDe(): [number | null, (el: HTMLElement | null) => void] {
  const [ancho, setAncho] = useState<number | null>(null);
  const observador = useRef<ResizeObserver | null>(null);
  const medir = useCallback((el: HTMLElement | null) => {
    observador.current?.disconnect();
    observador.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entrada]) => setAncho(Math.round(entrada.contentRect.width)));
    ro.observe(el);
    observador.current = ro;
  }, []);
  // Sin useEffect de limpieza: en modo estricto el efecto se desmonta y se vuelve a montar sin volver a llamar al
  // ref, y desconectaba el observador para siempre. React llama al ref con `null` al desmontar de verdad.
  return [ancho, medir];
}
