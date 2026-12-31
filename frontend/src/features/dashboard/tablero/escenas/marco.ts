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
import { variablesPropias } from "../modelo/corteDeBloque";
import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { Escena, Filtro, Resultado } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";

/** Fichas del estado de la escena: una por filtro y otra por "comparar por". */
export function fichasDelEstado(escena: Escena, rotuloDeFiltro: (f: Filtro) => string, rotuloDeVariable: (v: string) => string): string[] {
  if (escena.clase) return [];
  // En una comparación cada lado dice su filtro; la ficha de arriba es solo la del filtro común.
  const fichas = escena.estado.filtro.map(rotuloDeFiltro);
  const c = escena.estado.comparar;
  // "Comparado por:" y el nombre de la pregunta tal como está escrito (pasarlo a minúscula y pegarlo como
  // complemento rompía la frase: "Comparado por por favor confirmar", revisión del 2026-11-23).
  if (c) fichas.push(`Comparado por: ${nombreEnLaFicha(rotuloDeVariable(c))}`);
  return fichas;
}

/**
 * Los filtros que de verdad aplican a los gráficos a la vista, para las fichas del foco: el de cada lado de una comparación y
 * sin los que caen sobre la propia pregunta del gráfico, que no lo parten (su opción se ve marcada).
 */
export function filtroEfectivo(entradas: readonly Pick<EntradaResuelta, "filtro" | "original">[]): Filtro[] {
  const out: Filtro[] = [];
  for (const x of entradas) {
    const propias = x.original ? variablesPropias(x.original) : new Set<string>();
    for (const f of x.filtro) if (!propias.has(f.variable) && !out.some((y) => y.variable === f.variable && y.codigo === f.codigo)) out.push(f);
  }
  return out;
}

/** Largo del nombre de la pregunta en la ficha de comparar; más largo, se recorta por palabras. */
export const LARGO_DE_LA_FICHA = 48;
/** Palabras que no cierran un recorte por palabras: lo dejarían colgando ("Perfil del estudiante de"). */
export const COLGANTES: ReadonlySet<string> = new Set(["a", "al", "con", "de", "del", "el", "en", "la", "las", "lo", "los", "o", "para", "por", "que", "su", "sus", "u", "un", "una", "y", "e"]);

/**
 * El nombre de la pregunta en la ficha: entero si cabe; si no, las primeras palabras completas sin una palabra
 * colgante al final ni signos de pregunta a medias. Nunca cambia sus mayúsculas.
 */
export function nombreEnLaFicha(nombre: string): string {
  const limpio = nombre.replace(/\s+/g, " ").trim();
  if (limpio.length <= LARGO_DE_LA_FICHA) return limpio;
  const palabras = limpio.replace(/[¿?]/g, "").split(" ");
  const out: string[] = [];
  for (const p of palabras) {
    if ([...out, p].join(" ").length > LARGO_DE_LA_FICHA) break;
    out.push(p);
  }
  while (out.length > 1 && COLGANTES.has(out[out.length - 1].toLocaleLowerCase("es").replace(/[.,;:]$/, ""))) out.pop();
  return out.join(" ").replace(/[.,;:]$/, "");
}

/**
 * La base de un bloque. `pequena` es la marca del motor: el aviso `base_pequena` del resultado (modo aviso,
 * sección 11 del contrato E3, con el umbral `minimo_casos.insuficiente` del tablero). El pie no la calcula.
 */
export type BaseDeBloque = {
  nombre: string;
  base: number;
  pequena?: boolean;
  /** El bloque dibuja su propio pie con su base (todos, salvo una entrada en forma de cifra). Sin dato, sí. */
  enSuPie?: boolean;
};

/**
 * La base en el pie, dicha una sola vez por gráfico (revisión del 2026-11-23): si todos los bloques la comparten, una
 * vez en el pie de la escena (los bloques no la repiten, `data-base-comun`); si difieren, cada gráfico la dice en su pie
 * y el de la escena solo nombra las de los bloques que no tienen pie propio (una entrada en forma de cifra), o el
 * rango con más de tres. Con la marca de base pequeña del motor, una base sola se dice "Base pequeña: 22 casos." (como
 * el pie de un bloque, `baseYAvisos`).
 */
export function textoDeBaseDeEscena(todas: readonly BaseDeBloque[]): string | null {
  if (!todas.length) return null;
  const valores = [...new Set(todas.map((b) => b.base))];
  if (valores.length === 1) return `${todas.some((b) => b.pequena) ? "Base pequeña" : "Base"}: ${formatoCasos(valores[0])}.`;
  const bases = todas.filter((b) => b.enSuPie === false);
  if (!bases.length) return null;
  const pequenas = bases.filter((b) => b.pequena);
  const aviso = pequenas.length ? ` Base pequeña en ${[...new Set(pequenas.map((b) => b.nombre))].join(", ")}.` : "";
  if (bases.length > 3) {
    const menor = Math.min(...bases.map((b) => b.base));
    const mayor = Math.max(...bases.map((b) => b.base));
    return `Base: de ${formatoEntero(menor)} a ${formatoCasos(mayor)}, según el gráfico.${aviso}`;
  }
  return `Base: ${bases.map((b) => `${b.nombre} ${formatoEntero(b.base)}`).join(", ")} casos.${aviso}`;
}

/** La base del total en el pie, junto a su raya. */
export const textoDelTotal = (base: number): string => `Total: ${formatoCasos(base)}.`;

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
export const ESCALONES_DEL_TITULAR = [38, 34, 30, 26] as const;
export const INTERLINEA_DEL_TITULAR = 1.16;

/** ¿Un texto de `alto` px con letra de `letra` px cabe en `lineas` líneas del titular? */
export const caberEnLineas = (alto: number, letra: number, lineas: number): boolean => alto <= Math.ceil(letra * INTERLINEA_DEL_TITULAR * lineas) + 2;

/** Escala del titular en cada estilo (`--lam-tit-escala`, `estilosDeLamina.css`), para reservar su alto. Las menores a 1 no cuentan. */
export const escalaDelTitular = (estilo: string): number => (estilo === "titular" ? 1.3 : 1);

/**
 * La base de un resultado. Un gráfico de varias preguntas (una escala) no trae una base suya: si todas sus preguntas
 * tienen la misma, es esa; si no, `null` y el gráfico la dice en su pie.
 */
export function baseDelResultado(r: Pick<Resultado, "base" | "partes">): number | null {
  if (r.base !== null) return r.base;
  const bases = new Set(r.partes.map((p) => p.resultado.base));
  const unica = bases.size === 1 ? [...bases][0] : null;
  return unica && unica > 0 ? unica : null;
}

/** El escalón del titular que cabe en dos líneas, o `null` si ni el menor cabe (entonces se corta en dos líneas). */
export function tamanoDelTitular(cabe: (escalon: number) => boolean): number | null {
  for (const t of ESCALONES_DEL_TITULAR) if (cabe(t)) return t;
  return null;
}
