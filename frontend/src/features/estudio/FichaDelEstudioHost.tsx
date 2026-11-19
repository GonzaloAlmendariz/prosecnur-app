import { Suspense, useEffect, useState } from "react";

import { lazyWithReload } from "../../lib/lazyWithReload";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { PANEL_ESTUDIO } from "./panelEstudio";

const FichaDelEstudio = lazyWithReload(() => import("./FichaDelEstudio"), "FichaDelEstudio");

/** Tope de la salida: el diálogo del kit sale en menos de 220 ms (kit-dialog.css); pasado este plazo se desmonta. */
export const SALIDA_FICHA_RESPALDO_MS = 400;

// Montado en el Layout, como la Configuración: `?panel=estudio` abre la ficha
// sobre la vista actual (el Home, Cálculo o Monitoreo) y cerrarla devuelve al
// mismo paso. La ficha sólo se lee del backend mientras está montada. Al cerrar
// el panel sigue montada mientras corre la salida del diálogo (data-state
// "closed" hasta que Radix retira el contenido al terminar la animación) y un
// respaldo por tiempo la desmonta aunque esa animación no llegue a correr.
export function FichaDelEstudioHost() {
  const panel = usePanelDireccionable(PANEL_ESTUDIO);
  const [saliendo, setSaliendo] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(panel.abierto);
  if (panel.abierto !== abiertoAntes) {
    setAbiertoAntes(panel.abierto);
    setSaliendo(!panel.abierto);
  }
  useEffect(() => {
    if (!saliendo) return;
    const id = window.setTimeout(() => setSaliendo(false), SALIDA_FICHA_RESPALDO_MS);
    return () => window.clearTimeout(id);
  }, [saliendo]);
  if (!panel.abierto && !saliendo) return null;
  return (
    <Suspense fallback={null}>
      <FichaDelEstudio />
    </Suspense>
  );
}
