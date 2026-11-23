/**
 * Textos del marco constante de una escena (prototipo aprobado, `escenario.js`, `aplicar`): las
 * fichas del estado sobre el titular, la base en el pie y lo que dice un bloque que no se compara.
 *
 * Ninguna cifra se calcula: la base es la que el motor publica en cada resultado; si los bloques
 * no comparten base, el pie las nombra una por una (o el rango, con más de tres).
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import type { MotivoSinComparar } from "../modelo/consultaComparada";
import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { Escena, Filtro } from "../modelo/tipos";

/** Fichas del estado de la escena: una por filtro y otra por "comparar por". */
export function fichasDelEstado(escena: Escena, rotuloDeFiltro: (f: Filtro) => string, rotuloDeVariable: (v: string) => string): string[] {
  if (escena.clase) return [];
  // En una comparación cada lado dice su filtro; la ficha de arriba es solo la del filtro común.
  const fichas = escena.estado.filtro.map(rotuloDeFiltro);
  const c = escena.estado.comparar;
  if (c) {
    const nombre = rotuloDeVariable(c);
    fichas.push(`Comparado por ${nombre.charAt(0).toLocaleLowerCase("es") + nombre.slice(1)}`);
  }
  return fichas;
}

/**
 * La base de un bloque. `pequena` es la marca del motor: el aviso `base_pequena` del resultado (modo aviso,
 * sección 11 del contrato E3, con el umbral `minimo_casos.insuficiente` del tablero). El pie no la calcula.
 */
export type BaseDeBloque = { nombre: string; base: number; pequena?: boolean };

/**
 * La base en el pie: una sola si todos los bloques la comparten; si no, cada una o el rango. Con la marca de base
 * pequeña del motor, una base sola se dice "Base pequeña: 22 casos." (como el pie de un bloque, `baseYAvisos`);
 * varias, nombrando los bloques con pocos casos.
 */
export function textoDeBaseDeEscena(bases: readonly BaseDeBloque[]): string | null {
  if (!bases.length) return null;
  const valores = [...new Set(bases.map((b) => b.base))];
  const pequenas = bases.filter((b) => b.pequena);
  if (valores.length === 1) return `${pequenas.length ? "Base pequeña" : "Base"}: ${formatoCasos(valores[0])}.`;
  const aviso = pequenas.length ? ` Base pequeña en ${[...new Set(pequenas.map((b) => b.nombre))].join(", ")}.` : "";
  if (bases.length > 3) {
    const menor = Math.min(...valores);
    const mayor = Math.max(...valores);
    return `Base: de ${formatoEntero(menor)} a ${formatoCasos(mayor)}, según el gráfico.${aviso}`;
  }
  return `Base: ${bases.map((b) => `${b.nombre} ${formatoEntero(b.base)}`).join(", ")} casos.${aviso}`;
}

/** Por qué un bloque de la escena se dibuja sin comparar, dicho en el bloque. */
export function sinCompararEnLlano(motivo: MotivoSinComparar): string {
  switch (motivo) {
    case "varias_preguntas":
      return "Sin comparar: muestra varias preguntas.";
    case "con_segmento":
      return "Sin comparar: ya está partido por otra pregunta.";
    case "con_items":
      return "Sin comparar: reúne varias cifras.";
    case "compara_bases":
      return "Sin comparar: compara bases.";
    case "medida":
      return "Sin comparar: esta medida no se parte por grupos.";
    default:
      return "Sin comparar: este tipo de gráfico no se parte por grupos.";
  }
}

/** Escalones del titular: baja de tamaño hasta caber en dos líneas (prototipo, `ajustarTitular`). */
export const ESCALONES_DEL_TITULAR = [38, 34, 30] as const;
export const INTERLINEA_DEL_TITULAR = 1.16;

/** ¿Un texto de `alto` px con letra de `letra` px cabe en dos líneas del titular? */
export const caberEnDosLineas = (alto: number, letra: number): boolean => alto <= Math.ceil(letra * INTERLINEA_DEL_TITULAR * 2) + 2;

/** El escalón del titular que cabe en dos líneas, o `null` si ni el menor cabe (entonces se corta en dos líneas). */
export function tamanoDelTitular(cabe: (escalon: number) => boolean): number | null {
  for (const t of ESCALONES_DEL_TITULAR) if (cabe(t)) return t;
  return null;
}
