// Entrega › Ficha técnica, sin React: cómo se dice en "Se construye con" cada
// fuente que el motor declara. El motor redacta su detalle para el registro
// ("Sin contexto de rutas en la sesión"); la app lo dice sin jerga y sin
// anteponer "Sin dato:" a una frase que ya empieza por "Sin".
//
// Pendiente del motor (H20, P1, no se toca aquí): "Base longitudinal" cuenta
// como mediciones la base principal y sus grupos repetibles; debe contarlas solo
// entre bases declaradas como serie.

import type { AnaliticaFichaTecnicaSource } from "../../../api/analitica";

/** Texto de una fuente conocida que falta. */
const SIN_FUENTE: Readonly<Record<string, string>> = {
  hojas_ruta: "Sin hojas de ruta en el proyecto",
  calc_muestra: "Sin cálculo de muestra en el proyecto",
};

/** Una frase del motor sin el "en la sesión" del registro ni el punto final. */
function sinJerga(texto: string): string {
  return texto
    .replace(/\s+en la sesi[oó]n\b/gi, " en el proyecto")
    .replace(/\bconsolidable\b\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/\.$/, "");
}

export function detalleDeFuente(fuente: AnaliticaFichaTecnicaSource): string {
  const detalle = sinJerga(fuente.detail ?? "");
  if (fuente.available) return detalle;
  const propia = SIN_FUENTE[fuente.key];
  if (propia) return propia;
  if (!detalle) return "Sin dato";
  return /^sin\b/i.test(detalle) ? detalle : `Sin dato: ${detalle}`;
}
