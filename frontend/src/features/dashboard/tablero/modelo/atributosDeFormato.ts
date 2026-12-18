/**
 * Atributos de formato y paleta para el contenedor de una superficie del tablero (`formatosDeTablero.ts`). Vive aparte
 * del catálogo para que el visor publicado, que solo necesita los atributos, no cargue nombres ni descripciones (tope
 * de peso del ADR 0151 §11). `formatosDeTablero.test.ts` comprueba que esta tabla y el catálogo digan lo mismo.
 *
 * Puro y sin la app.
 */

import type { Tablero } from "./tipos";

/** El formato y la paleta de la casa: no ponen atributo. */
export const FORMATO_DE_LA_CASA = "pulso";
export const PALETA_DE_LA_CASA = "pulso";

/** Cada formato con la paleta que trae de partida. */
export const PALETA_DEL_FORMATO: Readonly<Record<string, string>> = {
  pulso: PALETA_DE_LA_CASA,
  informe: "acredita",
  editorial: "grafito",
  ejecutivo: "oceano",
  paneles: "bosque",
  minimo: PALETA_DE_LA_CASA,
  noche: "vibrante",
};

/** Las paletas que existen. */
export const IDS_DE_PALETA: readonly string[] = [PALETA_DE_LA_CASA, "acredita", "oceano", "tierra", "bosque", "ciruela", "grafito", "vibrante", "andino"];

const esFormato = (x: unknown): x is string => typeof x === "string" && Object.hasOwn(PALETA_DEL_FORMATO, x);
const esPaleta = (x: unknown): x is string => typeof x === "string" && IDS_DE_PALETA.includes(x);

/** Id del formato guardado; uno que no existe (o ninguno) vale el de la casa. */
export function idDelFormato(tema: Tablero["tema"]): string {
  return esFormato(tema.formato) ? tema.formato : FORMATO_DE_LA_CASA;
}

/** Id de la paleta guardada; sin paleta propia, la que trae el formato. */
export function idDeLaPaleta(tema: Tablero["tema"]): string {
  return esPaleta(tema.paleta) ? tema.paleta : PALETA_DEL_FORMATO[idDelFormato(tema)];
}

/** Atributos que activan formato y paleta en el contenedor de la superficie (los de la casa no ponen ninguno). */
export function atributosDeFormato(tema: Tablero["tema"]): Record<string, string> {
  const formato = idDelFormato(tema);
  const paleta = idDeLaPaleta(tema);
  const fuera: Record<string, string> = {};
  if (formato !== FORMATO_DE_LA_CASA) fuera["data-tb-formato"] = formato;
  if (paleta !== PALETA_DE_LA_CASA) fuera["data-tb-paleta"] = paleta;
  return fuera;
}
