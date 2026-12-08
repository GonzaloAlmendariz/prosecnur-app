/**
 * Partes de un resultado: una por pregunta (Escala, Tabla) o una por cifra
 * (Fila de cifras), tal como las escribe R en
 * `api/R/dashboard_tablero_resolver_partes.R` (etapa E2).
 *
 * Forma: con partes, el resultado de arriba no trae cifras (`celdas` vacío,
 * `base` nula) y cada parte es el resultado de su pregunta suelta, con su
 * base, sus celdas y sus avisos. Un bloque de una sola pregunta llega sin
 * partes y con sus celdas arriba: aquí se lee como una sola parte.
 *
 * Si el bloque pide partes (varias preguntas o cifras) y el resultado no las
 * trae, la versión de R que respondió todavía no las calcula: el bloque lo
 * dice en lugar de dibujar algo incompleto.
 *
 * Archivo puro: sin React. No calcula cifras.
 */

import type { Bloque, ObjetoLibre, ParteDeResultado, Resultado } from "../modelo/tipos";

/** Aviso de R: la parte es de la misma pregunta que un filtro activo y se calculó sin ese filtro. */
export const AVISO_SIN_SU_FILTRO = "sin_su_propio_filtro";

/** Aviso de R en el contenedor: las preguntas no comparten lista de opciones. */
export const AVISO_OTRA_LISTA = "partes_con_otra_lista";

/**
 * Nota de una parte calculada sin el filtro de su propia pregunta (aviso
 * `sin_su_propio_filtro`, contrato E3, H4). Lee el `corte` de la PARTE, que es
 * el que se aplicó de verdad:
 * - sin otro filtro: "Sin el filtro de Sexo: total del estudio (1,283 casos)";
 * - con otro filtro todavía aplicado: "Sin el filtro de Sexo; con el filtro de
 *   Distrito: San Martín de Porres (222 casos)". Los 222 son de ese filtro, no
 *   del estudio, y la nota lo dice.
 * La base es la que trae el aviso o, sin ella, la de la parte. Los nombres son
 * rótulos cortos (`null` si solo hay nombre interno, que no se muestra).
 */
export function notaSinSuFiltro(
  r: Resultado,
  propia: string,
  nombre: (variable: string) => string | null,
  categoria: (variable: string, codigo: string) => string | null,
  formatoCasos: (n: number) => string,
): string | null {
  const aviso = r.avisos.find((a) => a.codigo === AVISO_SIN_SU_FILTRO);
  if (!aviso) return null;
  const quitado = aviso.filtro?.variable ?? aviso.variables?.[0] ?? propia;
  const base = aviso.base ?? r.base;
  const casos = base !== null && base !== undefined ? ` (${formatoCasos(base)})` : "";
  const sin = `Sin el filtro de ${nombre(quitado) ?? "esta pregunta"}`;
  const otros = r.corte.filter((f) => f.variable !== quitado);
  if (!otros.length) return `${sin}: total del estudio${casos}`;
  const nombrados = otros.map((f) => {
    const n = nombre(f.variable);
    const c = categoria(f.variable, f.codigo);
    return n && c ? `${n}: ${c}` : n;
  });
  // Sin el nombre del otro filtro (solo se conoce su nombre interno), se dice que sigue activo, sin nombrarlo.
  if (nombrados.some((x) => !x)) return `${sin}; con ${otros.length === 1 ? "el otro filtro activo" : "los otros filtros activos"}${casos}`;
  return `${sin}; con el filtro de ${nombrados.join(" y ")}${casos}`;
}

/** ¿Las preguntas del contenedor tienen listas de opciones distintas? */
export function conOtraLista(r: Resultado): boolean {
  return r.avisos.some((a) => a.codigo === AVISO_OTRA_LISTA);
}

/** ¿El bloque necesita partes para dibujarse? */
export function pidePartes(bloque: Bloque): boolean {
  const c = bloque.consulta;
  return !!c && (c.items.length > 0 || c.variables.length > 1);
}

export type LecturaDePartes =
  | { estado: "partes"; partes: ParteDeResultado[] }
  /** El bloque pide partes y R no las trajo. */
  | { estado: "sin_partes" };

/** Partes del resultado, o una sola con el resultado entero cuando el bloque es de una pregunta. */
export function partesDe(bloque: Bloque, r: Resultado): LecturaDePartes {
  if (r.partes.length) return { estado: "partes", partes: r.partes };
  if (pidePartes(bloque)) return { estado: "sin_partes" };
  return { estado: "partes", partes: [{ clave: bloque.consulta?.variables[0] ?? r.variables[0] ?? "", resultado: r }] };
}

/** La parte se calculó sin el filtro de su propia pregunta. */
export function sinSuFiltro(r: Resultado): boolean {
  return r.avisos.some((a) => a.codigo === AVISO_SIN_SU_FILTRO);
}

/** Texto del objeto libre `aspecto[clave][subclave]`, o `null`. */
function textoAnidado(aspecto: ObjetoLibre, clave: string, subclave: string): string | null {
  const o = aspecto[clave];
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const v = o[subclave];
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Una pregunta por su nombre interno, o la parte del resultado que la trae (con la etiqueta del motor, si vino). */
export type PreguntaDeParte = string | Pick<ParteDeResultado, "clave" | "etiqueta">;

/**
 * Nombre de una pregunta dentro de un bloque de varias, en este orden: el rótulo
 * del documento, el enunciado que el editor guardó en el bloque al añadirla
 * (`aspecto.enunciados`), el texto que el motor entrega con la parte
 * (`etiqueta`, R3 y R4), el enunciado de la fuente y, sin ninguno, el nombre de
 * la variable. Para que se use la etiqueta del motor se pasa la parte entera.
 */
export function nombreDePregunta(
  bloque: Bloque,
  pregunta: PreguntaDeParte,
  rotulos: Readonly<Record<string, string>>,
  /** Enunciado de la fuente, en el editor: así el nombre interno no se ve aunque el bloque no lo guarde. */
  enunciadoDeFuente?: (variable: string) => string | undefined,
): string {
  const variable = typeof pregunta === "string" ? pregunta : pregunta.clave;
  const etiqueta = typeof pregunta === "string" ? null : pregunta.etiqueta?.trim() || null;
  return rotulos[variable] ?? textoAnidado(bloque.aspecto, "enunciados", variable) ?? etiqueta ?? enunciadoDeFuente?.(variable) ?? variable;
}

/**
 * La pregunta con la etiqueta del motor tomada de la primera lista que la trae: en un gráfico comparado el Total y
 * cada grupo llegan en resultados distintos y no todos traen el texto de cada parte.
 */
export function conEtiquetaDe(...listas: readonly (readonly ParteDeResultado[] | null | undefined)[]): (clave: string) => PreguntaDeParte {
  const etiquetas = new Map<string, string>();
  for (const lista of listas)
    for (const p of lista ?? []) {
      const e = p.etiqueta?.trim();
      if (e && !etiquetas.has(p.clave)) etiquetas.set(p.clave, e);
    }
  return (clave) => ({ clave, etiqueta: etiquetas.get(clave) });
}

/** "Edad, promedio"; tras un signo de pregunta, "¿Cuántos años tiene? (promedio)", sin una coma después del signo. */
export function conPromedio(pregunta: string): string {
  return conSuEstadistico(pregunta, "promedio");
}

/** "Horas de estudio, mediana"; tras un signo de pregunta, "¿Cuántas horas estudia? (mediana)". */
export function conMediana(pregunta: string): string {
  return conSuEstadistico(pregunta, "mediana");
}

function conSuEstadistico(pregunta: string, nombre: string): string {
  return /[?!]$/.test(pregunta) ? `${pregunta} (${nombre})` : `${pregunta.replace(/[.:;,]+$/, "")}, ${nombre}`;
}

/** "¿Cuál es su sexo? Mujer" y "Confía en las normas: De acuerdo", sin dos signos seguidos. */
export function conSuOpcion(pregunta: string, opcion: string): string {
  return /[?!]$/.test(pregunta) ? `${pregunta} ${opcion}` : `${pregunta.replace(/[.:;,]+$/, "")}: ${opcion}`;
}

/**
 * Rótulo de una cifra de la fila con el texto que entrega el motor (R4): "{etiqueta}: {etiqueta_opcion}", "{etiqueta},
 * promedio" en un promedio o media, "{etiqueta}, mediana" en una mediana, o solo la pregunta. Sin un signo doble ("¿Cuál es su sexo? Mujer"). `null` si la
 * parte no trae `etiqueta`: entonces se rotula como siempre. El rótulo propio del analista va antes (lo decide quien llama).
 */
export function rotuloDeCifraDelMotor(parte: Pick<ParteDeResultado, "etiqueta" | "etiqueta_opcion"> | null | undefined, medida: string): string | null {
  const pregunta = parte?.etiqueta?.trim();
  if (!pregunta) return null;
  if (medida === "mediana") return conMediana(pregunta);
  if (medida === "media" || medida === "promedio") return conPromedio(pregunta);
  const opcion = parte?.etiqueta_opcion?.trim();
  return opcion ? conSuOpcion(pregunta, opcion) : pregunta;
}

/** Enunciado que el editor guardó en el bloque para una pregunta (`aspecto.enunciados`), o `null`. */
export function enunciadoGuardado(bloque: Bloque, variable: string): string | null {
  return textoAnidado(bloque.aspecto, "enunciados", variable);
}

/** Rótulo propio de una cifra de la fila (`aspecto.rotulos_items[id]`), si el analista lo escribió. */
export function rotuloPropioDeItem(bloque: Bloque, id: string): string | null {
  return textoAnidado(bloque.aspecto, "rotulos_items", id);
}

/** Unidad de una cifra de la fila (`aspecto.unidades_items[id]`: "años", "encuestas"), si el analista la escribió. */
export function unidadDeItem(bloque: Bloque, id: string): string | null {
  return textoAnidado(bloque.aspecto, "unidades_items", id);
}

/** "Base: 1,283 casos" o "Base: de 560 a 1,283 casos" cuando las partes tienen bases distintas. */
export function baseDePartes(bases: readonly number[], formatoCasos: (n: number) => string, formatoEntero: (n: number) => string): string {
  if (!bases.length) return "";
  const min = Math.min(...bases);
  const max = Math.max(...bases);
  return min === max ? `Base: ${formatoCasos(min)}` : `Base: de ${formatoEntero(min)} a ${formatoCasos(max)}`;
}

/**
 * Escalones de la secuencia de datos (`tokens-datos.css`), escritos enteros para que el contrato de tokens los vea.
 * Cada uno pasa por `--tb-seq-*`, que solo define el tema oscuro (`lector/publicado/tema.css`): ahí la secuencia va
 * de un azul medio al más claro, porque el escalón más oscuro es el color del fondo.
 */
export const TONOS_SECUENCIA = [
  "var(--tb-seq-0, var(--pulso-data-seq-0))",
  "var(--tb-seq-1, var(--pulso-data-seq-1))",
  "var(--tb-seq-2, var(--pulso-data-seq-2))",
  "var(--tb-seq-3, var(--pulso-data-seq-3))",
  "var(--tb-seq-4, var(--pulso-data-seq-4))",
  "var(--tb-seq-5, var(--pulso-data-seq-5))",
] as const;

/**
 * Tonos de las opciones y las series sin colores guardados (dona, segmentos de un cruce, líneas): la categórica del
 * tablero en su orden (`--pulso-tablero-cat-1` a `-6`, `app/tokens-datos.css`), la misma de partida de una lista sin
 * orden (`modelo/paletas.ts`, `TABLERO`), y el gris residual para lo que pasa de seis (`tonoCategorico`).
 */
export const TONOS_CATEGORICOS = [
  "var(--pulso-tablero-cat-1)",
  "var(--pulso-tablero-cat-2)",
  "var(--pulso-tablero-cat-3)",
  "var(--pulso-tablero-cat-4)",
  "var(--pulso-tablero-cat-5)",
  "var(--pulso-tablero-cat-6)",
  "var(--pulso-tablero-cat-residual)",
] as const;

/**
 * Tonos de las bases de un gráfico que compara bases: cada público con su color, como la paleta de actores de
 * Gráficos (`estandar_pulso.json`, `ppt.paletas.actores`: #0B4F8C, #2A9D8F, #E9C46A, #8E9DBD, #081F5C y #9DC3E6),
 * con sus mismos valores (`--pulso-std-*` en `tokens-datos.css`). Se asignan por posición de la base en el gráfico.
 */
export const TONOS_DE_BASES = [
  "var(--pulso-std-publico-1)",
  "var(--pulso-std-publico-2)",
  "var(--pulso-std-publico-3)",
  "var(--pulso-sig-trama)",
  "var(--pulso-sig-capsula-texto)",
  "var(--pulso-std-celeste)",
] as const;

/** Segmento con que un gráfico que compara bases nombra el eje de las bases (`CompararBases.tsx`). */
export const EJE_DE_BASES = "base_datos";

/** Tono de una opción en una escala ordenada: escalones 1 a 5 de la secuencia de datos, repartidos. */
export function tonoOrdinal(i: number, k: number): number {
  if (k <= 1) return 4;
  return Math.round(1 + (i * 4) / (k - 1));
}

/** Tono categórico de una opción o una serie: los seis de la categórica en orden y, desde la séptima, el residual. */
export function tonoCategorico(i: number): number {
  return Math.min(Math.max(0, Math.trunc(i)), TONOS_CATEGORICOS.length - 1);
}
