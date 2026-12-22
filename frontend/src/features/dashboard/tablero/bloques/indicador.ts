/**
 * Lecturas puras para los bloques de comparación (etapa E4): Cruce, Mapa de
 * calor, Radar, Líneas y Dispersión. Ninguna calcula una cifra: ordenan y
 * eligen celdas que R ya publicó.
 *
 * - Un cruce (`medida: "cruce"`) trae una celda por opción y segmento, con
 *   `segmento_codigo` y `segmento_etiqueta`, y el `denominador` de cada
 *   segmento. No trae una columna de total.
 * - El indicador de una pregunta en un bloque de varias (radar, mapa de calor,
 *   líneas, dispersión) es una celda elegida: la del promedio, si la medida es
 *   `promedio`, o la de la opción o agrupación de `aspecto.codigo`.
 *
 * Archivo puro: sin React.
 */

import { formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { codigoDelAspecto } from "./BloqueMarco";

/** `baseHasta` solo existe cuando las preguntas traen bases distintas para el grupo: `base` es la menor y `baseHasta` la mayor. */
export type Segmento = { codigo: string; etiqueta: string; base: number | null; baseHasta?: number | null };

/** Segmentos de un cruce, en el orden en que R los escribe, con la base de cada uno (`denominador`). */
export function segmentosDe(r: Resultado): Segmento[] {
  const out = new Map<string, Segmento>();
  for (const c of [...r.celdas, ...r.grupos]) {
    if (c.segmento_codigo === null) continue;
    const previo = out.get(c.segmento_codigo);
    if (!previo) out.set(c.segmento_codigo, { codigo: c.segmento_codigo, etiqueta: c.segmento_etiqueta ?? c.segmento_codigo, base: c.denominador });
    else if (previo.base === null && c.denominador !== null) previo.base = c.denominador;
  }
  return [...out.values()];
}

/** Opciones (filas) de un cruce, en su orden, sin repetir. */
export function opcionesDe(r: Resultado): { codigo: string | null; etiqueta: string }[] {
  const vistas = new Set<string>();
  const out: { codigo: string | null; etiqueta: string }[] = [];
  for (const c of r.celdas) {
    const clave = `${c.codigo ?? ""}\u0001${c.etiqueta}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    out.push({ codigo: c.codigo, etiqueta: c.etiqueta || "Sin rótulo" });
  }
  return out;
}

/** Celdas de un segmento, en el orden de las opciones. */
export function celdasDelSegmento(r: Resultado, segmento: string | null): Celda[] {
  return r.celdas.filter((c) => c.segmento_codigo === segmento);
}

/**
 * Cómo se dibuja un segmento: con porcentajes, con conteos (base de 5 a 29, modo estricto), sin casos (todas
 * sus celdas publicables y sin valor: el segmento no tiene casos con el filtro) o sin cifra (oculto).
 */
export function situacionDelSegmento(celdas: readonly Celda[]): "publicable" | "conteos" | "sin_casos" | "sin_cifra" {
  if (celdas.some((c) => c.estado === "publicable" && c.valor !== null)) return "publicable";
  if (celdas.some((c) => c.estado === "base_insuficiente")) return "conteos";
  if (celdas.length && celdas.every((c) => c.estado === "publicable")) return "sin_casos";
  return "sin_cifra";
}

/** Línea al pie de un dibujo con huecos: los de una cifra oculta (modo estricto) y los de una categoría sin casos. */
export function leyendaDeHuecos(celdas: readonly (Celda | undefined)[], ocultos: string, sinCasos: string): string | null {
  const conOculto = celdas.some((c) => !!c && c.estado !== "publicable");
  const conSinCasos = celdas.some((c) => !c || (c.estado === "publicable" && c.valor === null));
  return [conOculto ? ocultos : null, conSinCasos ? sinCasos : null].filter(Boolean).join(" ") || null;
}

/** Qué se compara entre preguntas: el promedio o una opción o agrupación por su código. `null`: falta elegirlo. */
export type QueSeCompara = { tipo: "promedio" } | { tipo: "codigo"; codigo: string } | null;

export function queSeCompara(bloque: Bloque): QueSeCompara {
  if (bloque.consulta?.medida === "promedio") return { tipo: "promedio" };
  const codigo = codigoDelAspecto(bloque);
  return codigo ? { tipo: "codigo", codigo } : null;
}

/**
 * La celda del indicador de una parte, para un segmento (o sin segmento). En
 * un promedio, la del promedio; si no, la opción o la agrupación por código.
 */
export function celdaDelIndicador(r: Resultado, que: QueSeCompara, segmento: string | null = null): Celda | undefined {
  if (!que) return undefined;
  const delSegmento = (c: Celda) => c.segmento_codigo === segmento;
  if (que.tipo === "promedio") return r.celdas.find((c) => delSegmento(c)) ?? (segmento === null ? r.celdas[0] : undefined);
  return r.celdas.find((c) => c.codigo === que.codigo && delSegmento(c)) ?? r.grupos.find((g) => g.codigo === que.codigo && delSegmento(g));
}

/**
 * Escala del indicador: proporción de 0 a 1, o promedio entre el menor y el mayor código que entró. Sin los códigos
 * (`origen: "valores"`), entre el menor y el mayor valor publicado, y el nombre lo dice: nunca una escala inventada
 * (revisión metodológica del 2026-11-24, M10).
 * Una suma de porcentajes enteros (`suma_de_enteros`) se escribe sin decimales: "72.0 %" diría una precisión que no tiene.
 */
export type EscalaDelIndicador = { tipo: "proporcion"; min: 0; max: 1; decimales?: 0 } | { tipo: "promedio"; min: number; max: number; origen?: "valores" };

/** Los valores publicados de unos resultados (celdas y agrupaciones con cifra). */
function valoresPublicados(partes: readonly Resultado[]): number[] {
  return partes.flatMap((r) => [...r.celdas, ...r.grupos]).flatMap((c) => (c.estado === "publicable" && c.valor !== null && Number.isFinite(c.valor) ? [c.valor] : []));
}

export function escalaDelIndicador(partes: readonly Resultado[], que: QueSeCompara): EscalaDelIndicador {
  if (que?.tipo !== "promedio") {
    const enteros = que !== null && partes.some((r) => r.grupos.some((g) => g.codigo === que.codigo && g.suma_de_enteros));
    return enteros ? { tipo: "proporcion", min: 0, max: 1, decimales: 0 } : { tipo: "proporcion", min: 0, max: 1 };
  }
  const nums = partes.flatMap((r) => r.codigos.map(Number)).filter((x) => Number.isFinite(x));
  if (nums.length >= 2) return { tipo: "promedio", min: Math.min(...nums), max: Math.max(...nums) };
  const valores = valoresPublicados(partes);
  if (!valores.length) return { tipo: "promedio", min: 0, max: 1, origen: "valores" };
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  // Un solo valor: el eje va de 0 a él (o de él a 0), para que la marca no quede en un rango vacío.
  return min === max ? { tipo: "promedio", min: Math.min(0, min), max: Math.max(0, max) || 1, origen: "valores" } : { tipo: "promedio", min, max, origen: "valores" };
}

/** La cifra del indicador escrita: el promedio con dos decimales, el porcentaje con los de la app o sin ellos en una suma de enteros. */
export function cifraDelIndicador(valor: number, escala: EscalaDelIndicador | null | undefined): string {
  return escala?.tipo === "promedio" ? formatoDecimal(valor, 2) : formatoPorcentaje(valor, escala?.decimales);
}

/** Posición de 0 a 1 de un valor en la escala del indicador. Es geometría del dibujo, no se publica. */
export function posicionEnEscala(valor: number, escala: EscalaDelIndicador): number {
  const rango = escala.max - escala.min;
  return rango <= 0 ? 0 : Math.max(0, Math.min(1, (valor - escala.min) / rango));
}

/** ¿La celda tiene una cifra que se puede dibujar? Solo publicable con valor. */
export function dibujable(c: Celda | undefined): c is Celda & { valor: number } {
  return !!c && c.estado === "publicable" && c.valor !== null;
}

/** Nombre de lo que se compara, para la leyenda y el pie: la etiqueta de la opción o agrupación, o el promedio y su escala. */
export function nombreDelIndicador(partes: readonly Resultado[], que: QueSeCompara): string {
  if (!que) return "";
  if (que.tipo === "promedio") {
    const e = escalaDelIndicador(partes, que);
    if (e.tipo === "promedio" && e.origen === "valores") return "Promedio (eje del menor al mayor valor)";
    return `Promedio, de ${e.min} a ${e.max}`;
  }
  for (const r of partes) {
    const c = r.celdas.find((x) => x.codigo === que.codigo) ?? r.grupos.find((g) => g.codigo === que.codigo);
    if (c?.etiqueta) return c.etiqueta;
  }
  return "";
}

/**
 * Qué se compara, dicho en la vista (revisión metodológica del 2026-11-24, M3): `Porcentaje de "Favorable"` o el
 * promedio con su escala. Sin el rótulo de la opción en ninguna parte, no se nombra (`null`): el código no se muestra.
 */
export function textoDeLoQueSeCompara(partes: readonly Resultado[], que: QueSeCompara): string | null {
  if (!que) return null;
  const nombre = nombreDelIndicador(partes, que);
  if (que.tipo === "promedio") return nombre || null;
  return nombre ? `Porcentaje de "${nombre}"` : null;
}

/** ¿El resultado trae la opción o la agrupación que se compara? Un promedio siempre (si tiene celdas). */
export function traeElIndicador(r: Resultado, que: QueSeCompara): boolean {
  if (!que) return false;
  if (que.tipo === "promedio") return r.celdas.length > 0;
  return r.celdas.some((c) => c.codigo === que.codigo) || r.grupos.some((g) => g.codigo === que.codigo);
}

/**
 * Nombre accesible de un dibujo SVG con sus cifras: el tipo de gráfico, lo que
 * compara y cada par rótulo y cifra, ya escritos por el bloque. El dibujo lo
 * lleva como `role="img"`; la tabla o la lista equivalente sigue alcanzable.
 */
export function nombreAccesibleDelGrafico(grafico: string, indicador: string, pares: readonly (readonly [string, string])[]): string {
  const cabeza = indicador ? `${grafico}, ${indicador}` : grafico;
  const cuerpo = pares.map(([rotulo, cifra]) => `${rotulo.replace(/[.:;,]+$/, "")}: ${cifra}`).join("; ");
  return cuerpo ? `${cabeza}. ${cuerpo}.` : `${cabeza}.`;
}
