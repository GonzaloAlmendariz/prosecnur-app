/**
 * Top Two Box de una escala: la suma de las proporciones de las dos opciones de código más alto, como la columna del
 * PPT de Pulso ("De acuerdo" + "Totalmente de acuerdo"). No es una medida nueva: suma lo que R ya publicó por opción.
 *
 * - Quedan fuera las no sustantivas de la pregunta, "Otros" y las opciones de "No sabe" o "No responde".
 * - Con códigos numéricos se toman los dos mayores; si alguno no es número, las dos últimas opciones de la lista.
 * - Si la escala empieza por el polo positivo ("1 = Muy satisfecho" ... "5 = Muy insatisfecho"), se toman las dos
 *   primeras: el polo se lee en los rótulos de los extremos, no en el número del código.
 * - Si alguna de las dos no tiene cifra publicable, la fila no tiene Top Two Box.
 * - El PPT suma los porcentajes ya redondeados; aquí se suma el valor exacto y se redondea al escribirlo, así que en
 *   algún caso la cifra difiere en un punto de la del PPT.
 *
 * Por defecto va encendido en las escalas de polos (acuerdo, satisfacción) y apagado en las de frecuencia y de nivel
 * educativo (`modelo/paletas.ts`). `aspecto.top_two_box` lo fija por bloque.
 *
 * Puro: sin React.
 */

import { esListaDeFrecuencia, esListaDeNivelEducativo } from "../modelo/paletas";
import type { Bloque, Celda, OpcionDeVariable } from "../modelo/tipos";
import { esResidual } from "./opcionesResiduales";

/** Rótulos que no son un punto de la escala aunque la lista no los marque: "No sabe", "No responde", "No precisa". */
const SIN_OPINION = /^(no sabe|no responde|no precisa|no opina|no aplica|ns\b|nr\b|ns\/nr)/;

const comparable = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Rótulos de un extremo favorable o desfavorable; sirven para saber si la escala está codificada al revés. */
const POLO_POSITIVO = /^(muy (satisfech|de acuerdo|buen|important|relevante|probable|alt|frecuente)|totalmente (de acuerdo|satisfech)|completamente (de acuerdo|satisfech)|excelente|siempre)/;
const POLO_NEGATIVO = /^(muy (insatisfech|en desacuerdo|mal|poco|baj)|totalmente (en desacuerdo|insatisfech)|completamente (en desacuerdo|insatisfech)|pesim|nada|nunca)/;

/** ¿La escala, ya ordenada por código, empieza por el polo positivo y termina en el negativo? */
function empiezaPorElPoloPositivo(ordenados: readonly Celda[]): boolean {
  const primero = comparable(ordenados[0]?.etiqueta ?? "");
  const ultimo = comparable(ordenados[ordenados.length - 1]?.etiqueta ?? "");
  return POLO_POSITIVO.test(primero) && POLO_NEGATIVO.test(ultimo);
}

/** Opciones que ocupan un punto de la escala, en el orden de la lista. */
function puntosDeLaEscala(celdas: readonly Celda[], noSustantivas: ReadonlySet<string>): Celda[] {
  return celdas.filter((c) => c.segmento_codigo === null && !esResidual(c, noSustantivas) && !SIN_OPINION.test(comparable(c.etiqueta ?? "")));
}

/** Las dos opciones del polo favorable: las de código más alto (o las dos últimas), salvo en una escala invertida. */
export function dosMasAltas(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): Celda[] {
  const puntos = puntosDeLaEscala(celdas, noSustantivas);
  if (puntos.length < 3) return [];
  const numericos = puntos.every((c) => c.codigo !== null && c.codigo.trim() !== "" && Number.isFinite(Number(c.codigo)));
  const ordenados = numericos ? [...puntos].sort((a, b) => Number(a.codigo) - Number(b.codigo)) : puntos;
  return empiezaPorElPoloPositivo(ordenados) ? ordenados.slice(0, 2) : ordenados.slice(-2);
}

/** Proporción exacta del Top Two Box (0 a 1) o `null` si alguna de las dos opciones no tiene cifra publicable. */
export function topTwoBox(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): number | null {
  const dos = dosMasAltas(celdas, noSustantivas);
  if (dos.length < 2) return null;
  if (dos.some((c) => c.estado !== "publicable" || c.valor === null)) return null;
  return dos.reduce((s, c) => s + (c.valor ?? 0), 0);
}

/** ¿La escala lleva Top Two Box por defecto? Sí, salvo una frecuencia o un nivel educativo. */
export function topTwoBoxDePartida(opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[]): boolean {
  return !esListaDeFrecuencia(opciones) && !esListaDeNivelEducativo(opciones);
}

/** Opciones de una fila de resultado como las lee la regla de partida. */
export function opcionesDeCeldas(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[] {
  return celdas.filter((c) => c.segmento_codigo === null).map((c) => ({ etiqueta: c.etiqueta, no_sustantiva: c.codigo !== null && noSustantivas.has(c.codigo) }));
}

/** ¿El bloque muestra la columna? La clave guardada manda; sin ella, la regla de partida. Con un cruce, nunca. */
export function conTopTwoBox(bloque: Pick<Bloque, "tipo" | "aspecto" | "consulta">, opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[]): boolean {
  if (bloque.tipo !== "escala") return false;
  if (bloque.consulta?.cruce) return false;
  const guardado = bloque.aspecto.top_two_box;
  if (typeof guardado === "boolean") return guardado;
  return topTwoBoxDePartida(opciones);
}

/**
 * Top Two Box de un grupo de un gráfico comparado: la misma regla sobre las celdas de ese grupo (`segmento`); con
 * `null`, las del Total. `null` si una de las dos opciones no tiene cifra publicable.
 */
export function topTwoBoxDelGrupo(celdas: readonly Celda[], segmento: string | null, noSustantivas: ReadonlySet<string> = new Set()): number | null {
  return topTwoBox(
    celdas.filter((c) => c.segmento_codigo === segmento).map((c) => ({ ...c, segmento_codigo: null })),
    noSustantivas,
  );
}

/**
 * ¿La escala comparada lleva la columna? La misma decisión que el gráfico sin comparar (`original`, que no tiene cruce):
 * la clave guardada o la regla de partida, y nunca si R publicó su propia columna de resumen (`conExtremo`).
 */
export function conTopTwoBoxComparado(original: Pick<Bloque, "tipo" | "aspecto" | "consulta">, celdasDelTotal: readonly Celda[], noSustantivas: ReadonlySet<string>, conExtremo: boolean): boolean {
  if (conExtremo) return false;
  return conTopTwoBox(original, opcionesDeCeldas(celdasDelTotal, noSustantivas));
}
