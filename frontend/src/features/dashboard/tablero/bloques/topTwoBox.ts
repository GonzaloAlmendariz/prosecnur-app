/**
 * Top Two Box de una escala: la suma de las proporciones de las dos opciones de código más alto, como la columna del
 * PPT de Pulso ("De acuerdo" + "Totalmente de acuerdo"). No es una medida nueva: suma lo que R ya publicó por opción.
 *
 * - Quedan fuera las no sustantivas de la pregunta, "Otros" y las opciones de "No sabe" o "No responde".
 * - Con códigos numéricos se toman los dos mayores; si alguno no es número, las dos últimas opciones de la lista. Si
 *   la escala va de lo positivo a lo negativo ("Muy satisfecho" = 1), se toman las dos del principio.
 * - "Sin información" tampoco ocupa un punto aunque tenga un código numérico (el 8 o el 99 de muchas bases).
 * - Si alguna de las dos no tiene cifra publicable, la fila no tiene Top Two Box.
 * - Se suman los porcentajes ya redondeados a entero, como el PPT y el recorrido (decisión R3 del revamp de Gráficos,
 *   2026-12-19): 34.5 % + 34.5 % se escriben 35 % y 35 %, y la columna dice 70 %, no 69 %.
 * - Solo en escalas de cuatro opciones o más (D6 de la revisión metodológica). En una de tres la columna es el Top Box:
 *   la opción más alta sola. Con menos de tres no hay columna.
 *
 * Por defecto va encendido en las escalas de polos (acuerdo, satisfacción) y apagado en las de frecuencia, de nivel
 * educativo (`modelo/paletas.ts`) y en los tramos de edad, tiempo o cantidad (`modelo/listaDeTramos.ts`). `aspecto.top_two_box` lo fija por bloque.
 *
 * Puro: sin React.
 */

import { esListaDeTramos } from "../modelo/listaDeTramos";
import { esListaDeFrecuencia, esListaDeNivelEducativo } from "../modelo/paletas";
import type { Bloque, Celda, OpcionDeVariable } from "../modelo/tipos";
import { esResidual } from "./opcionesResiduales";

/** Rótulos que no son un punto de la escala aunque la lista no los marque: "No sabe", "No responde", "No precisa". */
const SIN_OPINION = /^(no sabe|no responde|no precisa|no opina|no aplica|ns\b|nr\b|ns\/nr|sin inf|sin respuesta|sin dato)/;

/** Vocabulario del polo negativo, el mismo de R (`.PALETA_ESCALA_NEGATIVO` en `graficador_paleta.R`). */
const POLO_NEGATIVO = /desacuerdo|insatisf|nada|malo|mala|nunca|improbable|ningun/;

/**
 * ¿La escala va de lo positivo a lo negativo ("Muy satisfecho" en el código 1, "Muy insatisfecho" en el 5)? Se lee como
 * R (`.escala_arm_sentido`): solo el último extremo nombra el polo negativo. Si ninguno o los dos lo nombran, se supone
 * el sentido habitual, de lo negativo a lo positivo.
 */
function vaDePositivoANegativo(ordenados: readonly Celda[]): boolean {
  if (ordenados.length < 2) return false;
  const neg = (c: Celda) => POLO_NEGATIVO.test(comparable(c.etiqueta ?? ""));
  return !neg(ordenados[0]) && neg(ordenados[ordenados.length - 1]);
}

const comparable = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** ¿La opción ocupa un punto de la escala? No, si es residual ("Otros", una no sustantiva) o "No sabe", "Sin información". */
export function esPuntoDeLaEscala(c: Pick<Celda, "codigo" | "etiqueta">, noSustantivas: ReadonlySet<string> = new Set()): boolean {
  return !esResidual(c, noSustantivas) && !SIN_OPINION.test(comparable(c.etiqueta ?? ""));
}

/** Opciones que ocupan un punto de la escala, en el orden de la lista. */
function puntosDeLaEscala(celdas: readonly Celda[], noSustantivas: ReadonlySet<string>): Celda[] {
  return celdas.filter((c) => c.segmento_codigo === null && esPuntoDeLaEscala(c, noSustantivas));
}

/**
 * Las opciones que suma la columna: las dos más altas en una escala de cuatro o más, la más alta sola en una de tres
 * (Top Box) y ninguna con menos. Más alta por código numérico o, si no lo es, al final de la lista.
 */
export function dosMasAltas(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): Celda[] {
  const puntos = puntosDeLaEscala(celdas, noSustantivas);
  if (puntos.length < 3) return [];
  const numericos = puntos.every((c) => c.codigo !== null && c.codigo.trim() !== "" && Number.isFinite(Number(c.codigo)));
  const ordenados = numericos ? [...puntos].sort((a, b) => Number(a.codigo) - Number(b.codigo)) : puntos;
  const cuantas = puntos.length >= 4 ? 2 : 1;
  return vaDePositivoANegativo(ordenados) ? ordenados.slice(0, cuantas) : ordenados.slice(-cuantas);
}

/** "Top Two Box" en una escala de cuatro opciones o más; "Top Box" en una de tres. */
export function nombreDeLaColumna(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): string {
  return puntosDeLaEscala(celdas, noSustantivas).length === 3 ? "Top Box" : "Top Two Box";
}

/** Porcentaje entero de una proporción, redondeado como lo escribe R (`.pulso_round_half_up`, mitades hacia arriba). */
export function porcentajeEntero(proporcion: number): number {
  const u = Math.round(proporcion * 100 * 1e6) / 1e6;
  return u >= 0 ? Math.floor(u + 0.5) : Math.ceil(u - 0.5);
}

/**
 * Proporción del Top Two Box (0 a 1): la suma de los porcentajes enteros que se rotulan, dividida por 100. `null` si
 * alguna de las opciones no tiene cifra publicable.
 */
export function topTwoBox(celdas: readonly Celda[], noSustantivas: ReadonlySet<string> = new Set()): number | null {
  const dos = dosMasAltas(celdas, noSustantivas);
  if (!dos.length) return null;
  if (dos.some((c) => c.estado !== "publicable" || c.valor === null)) return null;
  return dos.reduce((s, c) => s + porcentajeEntero(c.valor ?? 0), 0) / 100;
}

/** ¿La escala lleva Top Two Box por defecto? Sí, salvo una frecuencia, un nivel educativo o unos tramos. */
export function topTwoBoxDePartida(opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[]): boolean {
  return !esListaDeFrecuencia(opciones) && !esListaDeNivelEducativo(opciones) && !esListaDeTramos(opciones);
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
