// Cómo se mira la estructura del informe en la pestaña Láminas (GI3, 19-12): en lista, junto a la lámina abierta, o en
// mosaico, con todas las láminas como tarjetas por capítulo (antes, la pestaña Informe). Es un estado de la pestaña y no
// una pestaña: viaja en la dirección como `vista=mosaico`, igual que `vista=previa` en el tablero, para que un enlace
// abra el mosaico. La lista es lo de siempre y no se escribe.

import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { conNivel, parsearDireccion } from "../../../lib/navegacion/direccion";

export type VistaEstructura = "lista" | "mosaico";

export const PARAM_VISTA_ESTRUCTURA = "vista";

/**
 * Un enlace viejo a Vista general abre el mosaico. `informe` ya no: desde GI1 (frente C) es la pestaña Informe, con lo
 * que se declara una vez para todo el informe.
 */
const PESTANAS_MOSAICO = new Set(["vista-general"]);

export function leerVistaEstructura(search: string): VistaEstructura {
  // La gramática la resuelve lib/navegacion: la pestaña con sus alias y `vista` como parámetro de alcance (extra).
  const direccion = parsearDireccion("/procesamiento", search);
  if (PESTANAS_MOSAICO.has(direccion?.pestana ?? "")) return "mosaico";
  return direccion?.extra?.[PARAM_VISTA_ESTRUCTURA] === "mosaico" ? "mosaico" : "lista";
}

/** El `search` con la vista puesta, siempre en la pestaña Láminas. La lista quita el parámetro: es la de fábrica. */
export function searchConVistaEstructura(search: string, vista: VistaEstructura): string {
  const conPestana = conNivel(search, "pestana", "laminas");
  const p = new URLSearchParams(conPestana.startsWith("?") ? conPestana.slice(1) : conPestana);
  if (vista === "mosaico") p.set(PARAM_VISTA_ESTRUCTURA, "mosaico");
  else p.delete(PARAM_VISTA_ESTRUCTURA);
  const q = p.toString();
  return q ? `?${q}` : "";
}

/** Cuándo se cambió de vista por última vez: la vista que monta justo después entra con el gesto de las rutas. */
let cambioDeVistaEn = Number.NEGATIVE_INFINITY;

/** La vista que monta ahora llega desde la otra (y no al abrir la pestaña): entonces entra con el gesto común. */
export function vieneDeCambioDeVista(ahora: number = performance.now()): boolean {
  return ahora - cambioDeVistaEn < 600;
}

export function useVistaEstructura(): [VistaEstructura, (v: VistaEstructura) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const vista = leerVistaEstructura(location.search);
  const cambiar = useCallback((v: VistaEstructura) => {
    if (v === leerVistaEstructura(location.search)) return;
    cambioDeVistaEn = performance.now();
    // Una entrada nueva del historial: "Atrás" vuelve a la vista anterior, como al cambiar de pestaña.
    navigate({ pathname: location.pathname, search: searchConVistaEstructura(location.search, v) });
  }, [location.pathname, location.search, navigate]);
  return [vista, cambiar];
}
