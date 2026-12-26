/**
 * ¿Una lista de opciones son tramos de una cantidad ("18 a 29 años", "Hasta 5 minutos", "Más de 10 km")? Van de menos a
 * más y ningún extremo es mejor que el otro: se pintan con un solo tono y no llevan Top Two Box. La usan el Dashboard
 * (`paletas.ts`) y las combinaciones de Gráficos; el motor tiene la misma regla en `graficador_paleta_tramos.R`, y las
 * dos pruebas comparten los casos.
 *
 * Puro: sin React ni la app; el visor lo usa igual.
 */

type Opcion = { etiqueta?: string | null; no_sustantiva?: boolean | null };

const NUMERO = "\\d+([.,]\\d+)*";
const UNIDAD = "(minutos?|horas?|dias?|semanas?|mes(es)?|anos?)";
/** Un rango, una cota con número, un número con su cota o una cota escrita en palabras ("Menos de un año"). */
const DE_TRAMO = new RegExp(
  [
    `(^|[^\\d.,])${NUMERO}( ?%| ?${UNIDAD})? ?(a|al|-|–|y|hasta) (menos de )?(s/ ?)?${NUMERO}`,
    `\\b(hasta|menos de|mas de|desde|mayor(es)? (de|a|que)|menor(es)? (de|a|que)|entre) (los |las )?(s/ ?)?${NUMERO}`,
    `${NUMERO}( ?%| ?[a-z]+)? (o|a|y) (mas|menos)\\b`,
    `\\b(hasta|menos de|mas de) (un|una|medio|media) ${UNIDAD}\\b`,
  ].join("|"),
);

const comparable = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/(\d)\s*[-–]\s*(\d)/g, "$1 - $2")
    .trim();

/** Al menos tres opciones sustantivas y, de ellas, la mitad o más nombra un tramo. */
export function esListaDeTramos(opciones: readonly Opcion[]): boolean {
  const enRampa = opciones.filter((o) => o.no_sustantiva !== true);
  if (enRampa.length < 3) return false;
  const conTramo = enRampa.filter((o) => DE_TRAMO.test(comparable(o.etiqueta ?? ""))).length;
  return conTramo >= 2 && conTramo * 2 >= enRampa.length;
}
