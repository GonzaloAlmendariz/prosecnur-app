/**
 * El panel "Tipo de gráfico" como superficie direccionable: `?panel=tipos` sobre el bloque de `foco`.
 *
 * Quien lo abre desde fuera (el menú del bloque, el atajo de teclado) no escribe la dirección: lo pide aquí
 * (`abrirGaleriaDeTipos`) y el panel, que es quien está conectado a la dirección (`usePanelDireccionable`), se abre.
 * Así el menú del lienzo no depende del enrutador y el panel se abre aunque se monte un instante después.
 *
 * La declaración vive en el catálogo de navegación del módulo (`lib/navegacion/catalogos/dashboard.ts`), que es de
 * donde el manifiesto lista los paneles que recorre el QA.
 */

import { create } from "zustand";

import { abrirPestanaDelInspector } from "../inspector/usePestanaDelInspector";

export { PANEL_TIPOS_DE_GRAFICO } from "../../../../../lib/navegacion/catalogos/dashboard";

/** Tecla que abre el panel con un bloque seleccionado. */
export const ATAJO_DE_TIPOS = "T";

const CADUCA_EL_PEDIDO_MS = 800;

type Estado = {
  /** Alguien pidió abrir el panel, o alternarlo, y todavía no se atendió. */
  pedido: "abrir" | "alternar" | null;
  /** Abierto sin dirección: solo donde no hay enrutador (pruebas, una zona montada suelta). */
  abiertoSinDireccion: boolean;
};

export const useGaleriaStore = create<Estado>(() => ({ pedido: null, abiertoSinDireccion: false }));

/**
 * Pide abrir el panel de tipos del bloque seleccionado. El panel vive con la pestaña Datos del inspector, así que
 * se abre esa pestaña.
 */
export function abrirGaleriaDeTipos(): void {
  abrirPestanaDelInspector("datos");
  useGaleriaStore.setState({ pedido: "abrir" });
  // Si nadie lo atiende (el bloque no tiene panel de tipos), el pedido caduca: no abre el panel de otro bloque después.
  if (typeof window !== "undefined") window.setTimeout(() => useGaleriaStore.setState({ pedido: null }), CADUCA_EL_PEDIDO_MS);
}

/** El botón "Todos los tipos": abre el panel o, si ya está abierto, lo cierra. */
export function alternarGaleriaDeTipos(): void {
  useGaleriaStore.setState({ pedido: "alternar" });
}

export function reiniciarGaleria(): void {
  useGaleriaStore.setState({ pedido: null, abiertoSinDireccion: false });
}
