import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { EncuadreLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { NivelDelRecorrido } from "./modeloRecorrido";

/**
 * El encuadre de cada nivel del recorrido. El lienzo vuela sólo cuando cambia
 * la clave del encuadre, así que la clave lleva la VISITA del nivel: cada vez
 * que se entra a un nivel (por clic, miga, selector o la dirección, también
 * con "atrás" del navegador) la visita sube y la cámara vuela a la caja del
 * nivel nuevo, aunque esa caja y su clave ya se hubieran usado antes.
 */

export function claveDelNivel(nivel: NivelDelRecorrido): string {
  if (nivel.tipo === "distrito") return `distrito:${nivel.ubigeo}`;
  if (nivel.tipo === "ump") return `ump:${nivel.ump}`;
  return "campo";
}

export type VisitaDeNivel = { clave: string; visita: number };

/** La visita sube cuando cambia el nivel; si es el mismo, se conserva. */
export function siguienteVisita(previa: VisitaDeNivel | null, nivel: NivelDelRecorrido): VisitaDeNivel {
  const clave = claveDelNivel(nivel);
  if (previa && previa.clave === clave) return previa;
  return { clave, visita: (previa?.visita ?? 0) + 1 };
}

export function encuadreDelNivel({
  visita,
  caja,
  pad,
  franjas,
  detalle = "",
}: {
  visita: VisitaDeNivel;
  caja: Caja | null;
  pad: number;
  franjas?: { arriba: number; abajo: number };
  /** Lo que, dentro del mismo nivel, también pide volver a encuadrar (vista de manzana, datos que llegan). */
  detalle?: string;
}): EncuadreLienzo | null {
  if (!caja) return null;
  return { caja, pad, franjas, clave: `${visita.clave}:v${visita.visita}${detalle ? `:${detalle}` : ""}` };
}
