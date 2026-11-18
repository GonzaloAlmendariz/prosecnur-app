import { useEffect } from "react";
import { observarLlegadas } from "./llegadaDeDatos";

/**
 * Instala una vez el observador de llegadas sobre la superficie de las rutas (`llegadaDeDatos.ts`). Se busca
 * por selector y no por ref para que Layout solo lo monte: `.pulso-main-inner` no se re-monta entre rutas,
 * mientras que `.pulso-route-surface` sí (cambia de `key` en cada ruta). No pinta nada.
 */
export function ObservadorDeLlegadas({ raiz = ".pulso-main-inner" }: { raiz?: string }) {
  useEffect(() => {
    const nodo = document.querySelector(raiz);
    if (!(nodo instanceof HTMLElement)) return undefined;
    return observarLlegadas(nodo);
  }, [raiz]);
  return null;
}
