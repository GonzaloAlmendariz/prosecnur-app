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

/**
 * Lo que tapan arriba y abajo los flotantes del lienzo del recorrido: la miga
 * (una fila, 12 px del borde y 36 de alto, con aire) y la leyenda con la
 * escala y el zoom. Las franjas de la vista de distrito de Hojas de ruta
 * (`franjasDistrito`) suben a 96 px arriba en ventanas de hasta 1100 px,
 * porque allí los controles bajan a una segunda fila; aquí la miga no baja, y
 * con esas franjas Los Olivos ocupaba la mitad del alto del lienzo a 1024 px.
 */
export const FRANJAS_DEL_RECORRIDO = { arriba: 52, abajo: 70 } as const;

/** Aire entre lo encuadrado y el borde de arriba de la leyenda. */
export const AIRE_SOBRE_LA_LEYENDA = 8;

/**
 * Las franjas con la de abajo MEDIDA: hasta el borde de arriba de la leyenda
 * (o del pie, si sube sobre ella), más aire. A 1024 x 600 la leyenda de
 * "Todo el campo" baja 61 px del borde y, con el pie encima, más; la franja
 * fija de 70 dejaba la píldora de San Juan de Miraflores bajo la leyenda.
 * Nunca menos que la fija; se redondea a 4 px para que un cambio de un píxel
 * no pida otro vuelo.
 */
export function franjasMedidas(alto: number, libreAbajo: number | undefined): { arriba: number; abajo: number } {
  const fijas = { ...FRANJAS_DEL_RECORRIDO };
  if (libreAbajo == null || !Number.isFinite(libreAbajo) || libreAbajo <= 0 || libreAbajo > alto) return fijas;
  const medida = Math.ceil((alto - libreAbajo + AIRE_SOBRE_LA_LEYENDA) / 4) * 4;
  return { arriba: fijas.arriba, abajo: Math.max(fijas.abajo, medida) };
}

/** Margen relativo por lado del vuelo de la cámara que acompaña la reproducción. */
export const PAD_DE_SEGUIR = 0.2;

/**
 * Margen relativo por lado de cada nivel. El distrito encuadra la caja de sus
 * manzanas en uso: con poco margen llena el lienzo y los marcadores de las
 * UMP quedan más separados.
 */
export const PAD_DEL_NIVEL = { campo: 0.08, distrito: 0.04, ump: 0.08, acercado: 0.12 } as const;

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
