import { stripMarkdown } from "../helpers/markdown";
import { rotuloDeReferencia } from "../helpers/markdownPregunta";
import type { Pieza } from "../reglas/piezas";

// Una sola forma de nombrar una variable en las pestañas de reglas: la etiqueta de la pregunta en texto plano o,
// si no tiene, su código. Nada de `${x}` crudo ni comillas «» alrededor.

export type EtiquetaDe = (name: string) => string | null | undefined;

const REF = /\$\{\s*([^}\s]+)\s*\}/g;

/** Texto plano de una etiqueta: sin markdown, y cada `${x}` dentro cambiado por la etiqueta de x (o x). */
export function etiquetaPlana(texto: string, etiquetaDe?: EtiquetaDe): string {
  return stripMarkdown(texto)
    // La referencia se lee igual que en la Estructura y en Probar: [Texto de la pregunta] (2026-12-08).
    .replace(REF, (_m, n: string) => rotuloDeReferencia(n, etiquetaDe?.(n) ?? undefined))
    .replace(/\s+/g, " ")
    .trim();
}

/** ¿Va un espacio antes de esta pieza? No ante «,», «.», «:», «)» ni después de «(». */
export function espacioAntes(previa: Pieza | undefined, pieza: Pieza): boolean {
  if (!previa) return false;
  const txt = (p: Pieza) => (p.tipo === "texto" || p.tipo === "valor" ? p.texto : "");
  if (/^[,.;:)?!]/.test(txt(pieza))) return false;
  if (/\($/.test(txt(previa))) return false;
  return true;
}

/** Una etiqueta más larga que esto (un enunciado entero) no se cita entera dentro de la frase: va su comienzo, cortado
 *  en una palabra, y el texto completo en el tooltip. Antes iba el código, y una misma frase mezclaba etiquetas y
 *  códigos ("¿Cuántas personas…? entre n_habitaciones", hallazgo 25 del 2026-12-08). */
export const MAX_ETIQUETA_CITADA = 60;

/** El comienzo de una etiqueta larga, cortado en una palabra; la etiqueta tal cual si cabe. */
export function citaDeEtiqueta(plana: string, max = MAX_ETIQUETA_CITADA): string {
  if (plana.length <= max) return plana;
  const corte = plana.slice(0, max - 1);
  const espacio = corte.lastIndexOf(" ");
  return `${(espacio > max / 2 ? corte.slice(0, espacio) : corte).replace(/[\s,;:.¿¡(]+$/, "")}…`;
}

/** Cómo se nombra una pregunta u opción dentro de la frase: su etiqueta plana (su comienzo si es un enunciado largo), o
 *  su código si no tiene etiqueta. */
export function nombreCitado(etiqueta: string, codigo: string, etiquetaDe?: EtiquetaDe): string {
  const plana = etiquetaPlana(etiqueta, etiquetaDe);
  return plana ? citaDeEtiqueta(plana) : codigo;
}

/** La frase en texto plano con las variables nombradas por su etiqueta. */
export function textoLegible(piezas: readonly Pieza[], etiquetaDe?: EtiquetaDe): string {
  return piezas
    .map((p, i) => {
      const t = p.tipo === "pregunta" ? nombreCitado(p.etiqueta, p.name, etiquetaDe) : p.tipo === "opcion" ? nombreCitado(p.etiqueta, p.valor, etiquetaDe) : p.texto;
      return (espacioAntes(piezas[i - 1], p) ? " " : "") + t;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
