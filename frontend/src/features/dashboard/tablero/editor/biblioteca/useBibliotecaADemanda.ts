/**
 * En escritorio compacto la biblioteca es un cajón sobre el lienzo y se abre a pedido. Al entrar a ese ancho
 * (la ventana se achica, o Diseño se abre ya en compacto con la biblioteca abierta de antes) se cierra: nunca
 * aparece sola tapando el lienzo. Abrirla después con su botón no la vuelve a cerrar.
 */

import { useEffect } from "react";
import { useSeleccionStore } from "../../estado/useSeleccionStore";

export function useBibliotecaADemanda(compacto: boolean): void {
  useEffect(() => {
    if (compacto) useSeleccionStore.getState().alternarBiblioteca(false);
  }, [compacto]);
}
