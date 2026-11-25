/**
 * El reparto entre gráfico y tabla en la sala (diseño de comparar gráficos, "Reparto entre gráfico y tabla"; prototipo
 * `reparto.js`): si el gráfico comparado que se ve lo ofrece, según lo que dice de sí (`OfertaDeForma`), con la regla de
 * los bloques (`motivoSinReparto`). Lo usan la ficha de tres pasos (`FichasDeComparado.tsx`) y la esfera.
 *
 * Archivo puro: no pide cifras. Lo prueba `repartoDeLaSala.test.ts`.
 */

import { motivoSinReparto } from "../../bloques/comparado/reparto/reparto";
import type { OfertaDeForma } from "./modeloDeForma";

/** Por qué el gráfico comparado no ofrece el reparto; `null` si lo ofrece. Sin oferta, no está comparado. */
export function motivoDelReparto(oferta: Pick<OfertaDeForma, "dibujada" | "contexto" | "grupos" | "vistos"> | null | undefined): string | null {
  if (!oferta) return motivoSinReparto(null, null);
  const vistos = new Set(oferta.vistos);
  const nombres = oferta.grupos.filter((g) => vistos.has(g.codigo)).map((g) => g.etiqueta);
  return motivoSinReparto(oferta.dibujada, oferta.contexto.tipo, nombres);
}
