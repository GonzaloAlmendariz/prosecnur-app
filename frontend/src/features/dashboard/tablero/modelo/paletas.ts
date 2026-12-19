/**
 * Colores por lista de opciones (plan, etapa E5; prototipo `20-v12-colores`). Cada
 * lista de opciones del cuestionario (`list_name`) tiene su paleta en el documento
 * (capa `paletas`: lista, código y color), y la usan todos los bloques que muestran
 * una pregunta de esa lista.
 *
 * El documento guarda `#RRGGBB` (lo exige el modelo en R). Un color de datos de la casa
 * (`app/tokens-datos.css`) se pinta con su token, que el tema oscuro ajusta; cualquier otro
 * `#RRGGBB` es un color libre (el selector con HEX, el generador, el degradado) y se pinta
 * tal cual. Un texto guardado que no es un color vale el de partida. El catálogo copia los
 * valores de la hoja, y `paletas.test.ts` falla si se separan.
 *
 * La paleta de PARTIDA sigue el criterio del módulo Gráficos de Procesamiento
 * (`api/inst/estandar/estandar_pulso.json`, `ppt.paletas`; `api/R/graficador_paleta.R`),
 * que es el de los informes del equipo:
 *
 * - escala: de lo negativo a lo positivo, lo negativo en naranja (nunca rojo), lo
 *   positivo en verde y, con un número impar de puntos, el del centro en gris;
 * - lista ordenada sin polos (una frecuencia de uso: "No la uso" a "Todos los días"): la secuencial, un solo tono de
 *   claro a oscuro con el azul de la marca en el extremo de "más" (decisión de Gonzalo del 2026-11-27: la categórica
 *   pintaba cada punto de otro color y la lista perdía su orden);
 * - lista sin orden: la categórica del tablero (manual de estética del tablero, 2026-11-26;
 *   `--pulso-tablero-cat-1` a `-6`) y, pasadas seis opciones, su gris residual. Decisión de
 *   Gonzalo del 2026-11-27: la rampa de azules traía celestes que no se distinguían; sigue en
 *   el catálogo como "Azules", y un color ya guardado se respeta;
 * - opción no sustantiva ("No sabe", "Sin información"): gris, fuera de la rampa.
 *
 * Los valores de la escala son los del estándar, que `tokens-datos.css` publica como `--pulso-std-*`.
 * Una escala de siete puntos suma en cada extremo un tono más oscuro de la misma hoja.
 *
 * Puro: sin React ni la app; el visor lo usa igual.
 */

import { empiezaPorElPoloPositivo } from "./polaridadDeEscala";
import type { Escalas, FuenteDelTablero, OpcionDeVariable, PaletasDeBase } from "./tipos";

export type ColorDeDatos = { token: string; hex: string; nombre: string };

/**
 * Secuencia de claro a oscuro: la del tablero (`--pulso-tablero-seq-*`, manual de estética, 3), que termina en el azul
 * de la marca. El primer escalón no se usa como color de partida (se salta, ver `muestrasDePaleta`); la celeste de
 * datos quedó fuera porque su paso claro se perdía sobre el blanco (ítem 20 del checklist del tablero).
 */
export const SECUENCIA: readonly ColorDeDatos[] = [
  { token: "--pulso-data-seq-0", hex: "#dbe8ff", nombre: "Azul 1" },
  { token: "--pulso-tablero-seq-1", hex: "#a3b3d3", nombre: "Azul 2" },
  { token: "--pulso-tablero-seq-2", hex: "#7d95c4", nombre: "Azul 3" },
  { token: "--pulso-tablero-seq-3", hex: "#5273ad", nombre: "Azul 4" },
  { token: "--pulso-tablero-seq-4", hex: "#2d4f8e", nombre: "Azul 5" },
  { token: "--pulso-tablero-seq-5", hex: "#081f5c", nombre: "Azul 6" },
];

/** Divergente con centro tintado: ocres hacia el extremo bajo, azules hacia el alto (`--pulso-nse-*`). */
export const DIVERGENTE: readonly ColorDeDatos[] = [
  { token: "--pulso-nse-5", hex: "#97621f", nombre: "Ocre oscuro" },
  { token: "--pulso-nse-4", hex: "#cf9445", nombre: "Ocre" },
  { token: "--pulso-nse-3", hex: "#c4bfb5", nombre: "Gris cálido" },
  { token: "--pulso-nse-2", hex: "#86a2cb", nombre: "Azul claro" },
  { token: "--pulso-nse-1", hex: "#3d5f96", nombre: "Azul medio" },
];

/** Categórica apta para daltonismo (Paul Tol, `--pulso-mapa-tono-*`). */
export const CATEGORICA: readonly ColorDeDatos[] = [
  { token: "--pulso-mapa-tono-0", hex: "#44aa99", nombre: "Verde azulado" },
  { token: "--pulso-mapa-tono-1", hex: "#aa4499", nombre: "Morado" },
  { token: "--pulso-mapa-tono-2", hex: "#332288", nombre: "Índigo" },
  { token: "--pulso-mapa-tono-3", hex: "#117733", nombre: "Verde" },
  { token: "--pulso-mapa-tono-4", hex: "#999933", nombre: "Oliva" },
  { token: "--pulso-mapa-tono-5", hex: "#882255", nombre: "Vino" },
  { token: "--pulso-mapa-tono-6", hex: "#88ccee", nombre: "Celeste" },
  { token: "--pulso-mapa-tono-7", hex: "#ddcc77", nombre: "Arena" },
];

/** Centro de una escala con número impar de puntos: gris claro (Gráficos: `likert_neutro`, #D9D9D9). */
export const CENTRO: ColorDeDatos = { token: "--pulso-std-neutro", hex: "#d9d9d9", nombre: "Gris claro" };

/**
 * Gris de las opciones que quedan fuera de una escala ("No sabe", "No responde"; contrato E3, 14.1): no ocupan
 * un punto de la rampa, así que no llevan un color de ella. Gráficos: el gris de "Sin información" (#BFBFBF).
 */
export const RESIDUAL: ColorDeDatos = { token: "--pulso-std-sin-informacion", hex: "#bfbfbf", nombre: "Gris" };

/**
 * Escala de partida, de lo negativo a lo positivo (Gráficos: `likert`, #F4B183, #FFD965, #ADD493 y #70AD47).
 * El lado negativo, del extremo al centro; el positivo, del centro al extremo.
 */
export const ESCALA_NEGATIVA: readonly ColorDeDatos[] = [
  { token: "--pulso-nse-4", hex: "#cf9445", nombre: "Ocre" },
  { token: "--pulso-std-escala-1", hex: "#f4b183", nombre: "Naranja" },
  { token: "--pulso-std-escala-2", hex: "#ffd965", nombre: "Amarillo" },
];
export const ESCALA_POSITIVA: readonly ColorDeDatos[] = [
  { token: "--pulso-std-escala-3", hex: "#add493", nombre: "Verde claro" },
  { token: "--pulso-std-escala-4", hex: "#70ad47", nombre: "Verde" },
  { token: "--pulso-mapa-tono-3", hex: "#117733", nombre: "Verde oscuro" },
];
export const ESCALA: readonly ColorDeDatos[] = [...ESCALA_NEGATIVA, CENTRO, ...ESCALA_POSITIVA];

/** Lista de dos opciones (Gráficos: `dicotomica`, #081F5C y #9DC3E6). */
export const DICOTOMICA: readonly ColorDeDatos[] = [
  { token: "--pulso-sig-capsula-texto", hex: "#081f5c", nombre: "Azul marino" },
  { token: "--pulso-std-celeste", hex: "#9dc3e6", nombre: "Celeste" },
];

/**
 * Rampa de azules de la marca para listas sin orden (Gráficos: `categorica`, #081F5C, #4F7FAF, #8E9DBD,
 * #B9C5DC y #8A93A8; pasadas cinco opciones interpola sus azules). Los cinco primeros siguen ese orden; los
 * tres últimos completan la rampa para listas largas.
 */
export const AZULES: readonly ColorDeDatos[] = [
  DICOTOMICA[0],
  { token: "--pulso-std-azul-2", hex: "#4f7faf", nombre: "Azul" },
  { token: "--pulso-sig-trama", hex: "#8e9dbd", nombre: "Azul grisáceo" },
  { token: "--pulso-std-azul-4", hex: "#b9c5dc", nombre: "Gris azulado" },
  { token: "--pulso-std-residual", hex: "#8a93a8", nombre: "Gris pizarra" },
  { token: "--pulso-mapa-viv-6", hex: "#253f7a", nombre: "Azul profundo" },
  DICOTOMICA[1],
  { token: "--pulso-mapa-viv-1", hex: "#b7c9ec", nombre: "Celeste claro" },
];

/**
 * Categórica del tablero (`--pulso-tablero-cat-*`, manual de estética del tablero): azul de marca, ocre, verde azulado,
 * violeta, mostaza y coral, en ese orden fijo, con su valor oscuro en el tema del tablero. Lo que pasa de seis va en el
 * gris residual. Es la de partida de una lista sin orden.
 */
export const TABLERO: readonly ColorDeDatos[] = [
  { token: "--pulso-tablero-cat-1", hex: "#081f5c", nombre: "Azul" },
  { token: "--pulso-tablero-cat-2", hex: "#c8742b", nombre: "Ocre" },
  { token: "--pulso-tablero-cat-3", hex: "#2a9d8f", nombre: "Verde azulado" },
  { token: "--pulso-tablero-cat-4", hex: "#7b5ba6", nombre: "Violeta" },
  { token: "--pulso-tablero-cat-5", hex: "#b0921a", nombre: "Mostaza" },
  { token: "--pulso-tablero-cat-6", hex: "#be4b4b", nombre: "Coral" },
];
/** Gris de lo que pasa de seis en la categórica del tablero. */
export const RESIDUAL_DEL_TABLERO: ColorDeDatos = { token: "--pulso-tablero-cat-residual", hex: "#a3a9b3", nombre: "Gris" };

export type TipoDePaleta = "tablero" | "azules" | "escala" | "secuencial" | "divergente" | "categorica";

export const PALETAS: Readonly<Record<TipoDePaleta, { nombre: string; uso: string; colores: readonly ColorDeDatos[] }>> = {
  tablero: { nombre: "Tablero", uso: "Opciones sin orden", colores: TABLERO },
  azules: { nombre: "Azules", uso: "Opciones sin orden", colores: AZULES },
  escala: { nombre: "Escala", uso: "De lo negativo a lo positivo", colores: ESCALA },
  secuencial: { nombre: "Secuencial", uso: "Cantidades, de menos a más", colores: SECUENCIA },
  divergente: { nombre: "Divergente", uso: "Dos polos con centro", colores: DIVERGENTE },
  categorica: { nombre: "Categórica", uso: "Opciones sin orden, apta para daltonismo", colores: CATEGORICA },
};

/** En el orden en que se ofrecen: primero las dos de partida. */
export const TIPOS_DE_PALETA: readonly TipoDePaleta[] = ["tablero", "escala", "azules", "secuencial", "divergente", "categorica"];

// La del tablero va primero: un hex guardado que ya era de otra paleta (el azul marino) conserva el token que tenía.
const CATALOGO = new Map<string, ColorDeDatos>(
  [...TABLERO, RESIDUAL_DEL_TABLERO, ...SECUENCIA, ...DIVERGENTE, ...CATEGORICA, ...ESCALA, ...AZULES, RESIDUAL].map((c) => [c.hex, c]),
);

/** El color del catálogo para un hex guardado (sin distinguir mayúsculas), o `null`. */
export function colorDelCatalogo(hex: string | undefined): ColorDeDatos | null {
  return hex ? CATALOGO.get(hex.toLowerCase()) ?? null : null;
}

/** Lo que acepta el modelo en R (`.TABLERO_COLOR_REGEX`): `#RRGGBB` o `#RRGGBBAA`. */
const COLOR_GUARDABLE = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

/**
 * Propiedad que nadie declara: `var(--tb-color-libre, #hex)` cae siempre en el respaldo. Así un color libre se pinta
 * por el mismo `var(${token})` que usan los bloques para los del catálogo, sin que cada uno distinga los dos casos.
 */
const SIN_TOKEN = "--tb-color-libre";

/** Un color fuera del catálogo: se pinta con su hex y se nombra con él. */
export function colorLibre(hex: string): ColorDeDatos {
  const h = hex.toLowerCase();
  return { token: `${SIN_TOKEN}, ${h}`, hex: h, nombre: h.toUpperCase() };
}

/** ¿Es un color libre (no del catálogo de la casa)? */
export function esColorLibre(c: ColorDeDatos): boolean {
  return c.token.startsWith(SIN_TOKEN);
}

/** El color de un hex guardado: el del catálogo si lo es, libre si es un color válido, `null` si no es un color. */
export function colorGuardado(hex: string | undefined): ColorDeDatos | null {
  if (!hex || !COLOR_GUARDABLE.test(hex)) return null;
  return colorDelCatalogo(hex) ?? colorLibre(hex);
}

/** `k` colores de una paleta, repartidos de punta a punta (la categórica se repite en orden; la del tablero pasa al gris). */
export function muestrasDePaleta(tipo: TipoDePaleta, k: number, invertida = false): ColorDeDatos[] {
  const base = PALETAS[tipo].colores;
  if (k <= 0) return [];
  let salida: ColorDeDatos[];
  if (tipo === "escala") salida = rampaDeEscala(k);
  else if (tipo === "tablero") salida = Array.from({ length: k }, (_, i) => TABLERO[i] ?? RESIDUAL_DEL_TABLERO);
  else if (tipo === "azules") salida = k <= 2 ? DICOTOMICA.slice(0, k) : Array.from({ length: k }, (_, i) => AZULES[i % AZULES.length]);
  else if (tipo === "categorica") salida = Array.from({ length: k }, (_, i) => base[i % base.length]);
  else if (k === 1) salida = [base[base.length - 2]];
  else if (tipo === "secuencial" && k > base.length - 1) salida = rampaInterpolada(base.slice(1), k);
  else {
    // En la secuencial se salta el escalón más claro: sobre el fondo no se distingue.
    const desde = tipo === "secuencial" ? 1 : 0;
    const tramo = base.length - 1 - desde;
    salida = Array.from({ length: k }, (_, i) => base[desde + Math.round((i * tramo) / (k - 1))]);
  }
  return invertida ? salida.reverse() : salida;
}

/** `#rrggbb` de un canal por componente. */
const hexDe = (rgb: readonly number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
const rgbDe = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * `k` colores repartidos sobre los tonos de la rampa, interpolando entre los vecinos: una lista de más puntos que tonos
 * no repite ninguno. Los extremos son los de la rampa, así que siguen siendo colores del catálogo.
 */
function rampaInterpolada(tonos: readonly ColorDeDatos[], k: number): ColorDeDatos[] {
  return Array.from({ length: k }, (_, i) => {
    const x = (i * (tonos.length - 1)) / (k - 1);
    const a = Math.floor(x);
    const t = x - a;
    if (t < 1e-9 || a >= tonos.length - 1) return tonos[Math.min(a, tonos.length - 1)];
    const [ra, rb] = [rgbDe(tonos[a].hex), rgbDe(tonos[a + 1].hex)];
    return colorGuardado(hexDe(ra.map((c, j) => c + (rb[j] - c) * t))) as ColorDeDatos;
  });
}

/**
 * `k` puntos de una escala, de lo negativo a lo positivo. Con `k` impar el del centro va en gris y cada lado toma
 * los tonos más cercanos a su extremo; con `k` par no hay centro. Más de siete puntos repiten el extremo.
 */
function rampaDeEscala(k: number): ColorDeDatos[] {
  const m = Math.floor(k / 2);
  const [ocre, naranja, amarillo] = ESCALA_NEGATIVA;
  const [verdeClaro, verde, verdeOscuro] = ESCALA_POSITIVA;
  const repetir = (c: ColorDeDatos, n: number) => Array.from({ length: Math.max(0, n) }, () => c);
  const negativo = m <= 0 ? [] : m === 1 ? [naranja] : m === 2 ? [naranja, amarillo] : [...repetir(ocre, m - 2), naranja, amarillo];
  const positivo = m <= 0 ? [] : m === 1 ? [verde] : m === 2 ? [verdeClaro, verde] : [verdeClaro, verde, ...repetir(verdeOscuro, m - 2)];
  return k % 2 === 1 ? [...negativo, CENTRO, ...positivo] : [...negativo, ...positivo];
}

/** Puntos que admite la paleta de escala; con menos o con más la lista se pinta como una sin orden (Gráficos: de 3 a 7). */
const PUNTOS_DE_ESCALA = { minimo: 3, maximo: 7 } as const;

/**
 * Paleta de partida de una lista: la escala si es una escala de 3 a 7 puntos; la secuencial si es una lista ordenada sin
 * polos (`ordinal`, ver `esListaDeFrecuencia`); la categórica del tablero si no. `puntos` son las opciones que ocupan un
 * punto de la rampa (sin las no sustantivas); sin el dato decide solo `esEscala`.
 */
export function tipoDePartida(esEscala: boolean, puntos?: number, ordinal = false): TipoDePaleta {
  const cabe = puntos === undefined || (puntos >= PUNTOS_DE_ESCALA.minimo && puntos <= PUNTOS_DE_ESCALA.maximo);
  // Un nivel educativo no tiene polos aunque el motor lo marque ordinal: va de menos a más, en la secuencial.
  if (esEscala && cabe && !ordinal) return "escala";
  return ordinal && (puntos === undefined || puntos >= 2) ? "secuencial" : "tablero";
}

/** Rótulos de una frecuencia: cada cuánto se hace algo ("Nunca", "Algunas veces al mes", "Todos los días", "No la uso"). */
const DE_FRECUENCIA =
  /\b(nunca|siempre|casi nunca|casi siempre|a veces|algunas veces|rara vez|raras veces|pocas veces|muchas veces|ocasionalmente|frecuentemente|diariamente|semanalmente|mensualmente|todos los d[ií]as|d[ií]as? (a|por) (la )?semana|veces (a|al|por) (la |el )?(d[ií]a|semana|mes|a[nñ]o)|al (d[ií]a|mes|a[nñ]o)|por (semana|mes)|no (lo|la|los|las) uso|no (lo|la) hago|no uso)\b/i;

/**
 * ¿La lista es una frecuencia? Una lista ordenada sin polos: va de "no lo hace" a "lo hace siempre" y no tiene un lado
 * negativo y otro positivo como el acuerdo o la satisfacción. Lo dice el vocabulario de sus opciones: al menos la mitad
 * de las que ocupan un punto (sin "No sabe" ni "No responde") nombra una frecuencia.
 */
export function esListaDeFrecuencia(opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[]): boolean {
  const enRampa = opciones.filter((o) => o.no_sustantiva !== true);
  if (enRampa.length < 3) return false;
  const conFrecuencia = enRampa.filter((o) => DE_FRECUENCIA.test(o.etiqueta ?? "")).length;
  return conFrecuencia * 2 >= enRampa.length;
}

/** Rótulos de un nivel educativo: de "Sin estudios" a "Posgrado", pasando por primaria, secundaria y superior. */
const DE_NIVEL_EDUCATIVO =
  /\b(sin (estudios|nivel|instrucci[oó]n|escolaridad)|ninguno|inicial|primaria|secundaria|superior|t[eé]cnic[ao]s?|universitari[ao]s?|bachiller(ato)?|posgrado|postgrado|maestr[ií]a|doctorado|educaci[oó]n b[aá]sica)\b/i;
const NIVEL_ESCOLAR = /\b(primaria|secundaria|superior)\b/i;

/**
 * ¿La lista es un nivel educativo? Va de menos a más estudios, sin polos. Lo dice el vocabulario: al menos la mitad
 * de las opciones que ocupan un punto nombra un nivel y alguna nombra primaria, secundaria o superior.
 */
export function esListaDeNivelEducativo(opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[]): boolean {
  const enRampa = opciones.filter((o) => o.no_sustantiva !== true);
  if (enRampa.length < 3) return false;
  const conNivel = enRampa.filter((o) => DE_NIVEL_EDUCATIVO.test(o.etiqueta ?? "")).length;
  return conNivel * 2 >= enRampa.length && enRampa.some((o) => NIVEL_ESCOLAR.test(o.etiqueta ?? ""));
}

/**
 * ¿La lista parte de la secuencial? Un nivel educativo siempre (no tiene polos aunque se marque escala); una frecuencia
 * si no se pinta como escala. La usan el editor (`listasDeLaFuente`) y el visor publicado (`listasDelPaquete`).
 */
export function esListaOrdinalSinPolos(opciones: readonly Pick<OpcionDeVariable, "etiqueta" | "no_sustantiva">[], escala: boolean): boolean {
  return esListaDeNivelEducativo(opciones) || (!escala && esListaDeFrecuencia(opciones));
}

/** Una opción de la lista para pintarla: su código y, si el motor lo dice, si queda fuera de la escala. */
export type OpcionParaColor = Pick<OpcionDeVariable, "codigo" | "no_sustantiva"> & { etiqueta?: string | null };

/**
 * Color de cada opción de una lista, por código: el guardado si es del catálogo, y si
 * no el de la paleta de partida en la posición de la opción. En una escala, una opción
 * que queda fuera ("No sabe") no ocupa un punto de la rampa: va en gris neutro, y la
 * rampa se reparte entre las demás.
 */
export function coloresDeLista(
  paletas: PaletasDeBase,
  lista: string,
  opciones: readonly OpcionParaColor[],
  esEscala: boolean,
  ordinal = false,
  invertida?: boolean,
): Record<string, ColorDeDatos> {
  const enRampa = opciones.filter((o) => !((esEscala || ordinal) && o.no_sustantiva === true));
  const tipo = tipoDePartida(esEscala, enRampa.length, ordinal);
  // Una escala que empieza por el polo favorable ("1 = Muy satisfecho") toma la rampa al revés.
  const alReves = tipo === "escala" && (invertida ?? empiezaPorElPoloPositivo(enRampa.map((o) => o.etiqueta)));
  const partida = muestrasDePaleta(tipo, enRampa.length, alReves);
  const deRampa = new Map(enRampa.map((o, i) => [o.codigo, partida[i]]));
  const guardados = paletas[lista] ?? {};
  return Object.fromEntries(opciones.map((o) => [o.codigo, colorGuardado(guardados[o.codigo]) ?? deRampa.get(o.codigo) ?? RESIDUAL]));
}

/** ¿La lista tiene colores propios guardados? */
export function tieneColoresPropios(paletas: PaletasDeBase, lista: string): boolean {
  return Object.values(paletas[lista] ?? {}).some((hex) => colorGuardado(hex) !== null);
}

/** `paletas` con el color de una opción cambiado. Un texto que no es un color no se guarda. */
export function conColorDeOpcion(paletas: PaletasDeBase, lista: string, codigo: string, hex: string): PaletasDeBase {
  const color = colorGuardado(hex);
  if (!color) return paletas;
  return { ...paletas, [lista]: { ...(paletas[lista] ?? {}), [codigo]: color.hex } };
}

/** `paletas` con una paleta entera aplicada a la lista, en el orden de sus opciones. */
export function conPaletaDeLista(
  paletas: PaletasDeBase,
  lista: string,
  opciones: readonly OpcionParaColor[],
  tipo: TipoDePaleta,
  invertida = false,
): PaletasDeBase {
  const muestras = muestrasDePaleta(tipo, opciones.length, invertida);
  return { ...paletas, [lista]: Object.fromEntries(opciones.map((o, i) => [o.codigo, muestras[i].hex])) };
}

/** `paletas` con la lista invertida: cada opción toma el color de su opuesta. */
export function conListaInvertida(
  paletas: PaletasDeBase,
  lista: string,
  opciones: readonly OpcionParaColor[],
  esEscala: boolean,
  ordinal = false,
): PaletasDeBase {
  const actuales = coloresDeLista(paletas, lista, opciones, esEscala, ordinal);
  const k = opciones.length;
  return { ...paletas, [lista]: Object.fromEntries(opciones.map((o, i) => [o.codigo, actuales[opciones[k - 1 - i].codigo].hex])) };
}

/** `paletas` sin colores propios para la lista: vuelve a la paleta de partida. */
export function sinColoresDeLista(paletas: PaletasDeBase, lista: string): PaletasDeBase {
  if (!(lista in paletas)) return paletas;
  const resto = { ...paletas };
  delete resto[lista];
  return resto;
}

/** Una lista de opciones del cuestionario con las preguntas que la usan. */
export type ListaDeOpciones = {
  lista: string;
  opciones: OpcionDeVariable[];
  /** Enunciados de las preguntas que usan la lista, en el orden del cuestionario. */
  preguntas: string[];
  /**
   * Se pinta como escala (paleta divergente de partida): el analista la confirmó en Datos o, sin decisión suya,
   * la app la detecta como ordenada. Una lista descartada nunca. Solo decide el color de partida; el promedio
   * y los extremos siguen pidiendo la confirmación.
   */
  escala: boolean;
  /** Lista ordenada sin polos (una frecuencia o un nivel educativo) que no se pinta como escala: parte de la secuencial. */
  ordinal: boolean;
};

/**
 * Las listas de opciones de la fuente, en el orden en que aparecen. Solo las que tienen
 * dos o más opciones: con una sola no hay nada que distinguir por color.
 */
export function listasDeLaFuente(fuente: Pick<FuenteDelTablero, "variables">, escalas: Escalas): ListaDeOpciones[] {
  const porLista = new Map<string, ListaDeOpciones>();
  for (const v of fuente.variables) {
    if (!v.lista || v.opciones.length < 2) continue;
    const ya = porLista.get(v.lista);
    if (ya) ya.preguntas.push(v.etiqueta);
    else {
      // Las escalas vienen de Analítica (`escalasDeAnalitica`); el Dashboard ya no confirma ni descarta.
      const escala = escalas.confirmadas.includes(v.lista);
      porLista.set(v.lista, { lista: v.lista, opciones: v.opciones, preguntas: [v.etiqueta], escala, ordinal: esListaOrdinalSinPolos(v.opciones, escala) });
    }
  }
  return [...porLista.values()];
}

/**
 * Lista de opciones de cada pregunta de la fuente, para que los bloques pinten cada opción con el color de su
 * lista. Las opciones son las de la lista (las de su primera pregunta, como en `listasDeLaFuente`): así la
 * misma opción toma el mismo color en todas las preguntas que comparten la lista.
 */
/** Lo que un bloque lee de la lista de su pregunta: colores (lista, escala, opciones) y cómo se nombra su batería. */
export type ListaDePreguntaDeLaFuente = {
  lista: string;
  escala: boolean;
  ordinal?: boolean;
  opciones: string[];
  noSustantivas?: string[];
  /** La escala empieza por el polo favorable ("1 = Muy satisfecho"): su rampa de partida va al revés. */
  invertida?: boolean;
  /** La nota que abre la batería de la pregunta. */
  contexto?: string;
  /** El grupo del cuestionario que contiene la pregunta. */
  seccion?: { id: string; etiqueta: string };
};

export function listasDePreguntas(
  fuente: Pick<FuenteDelTablero, "variables"> | null,
  escalas: Escalas,
): Record<string, ListaDePreguntaDeLaFuente> {
  if (!fuente) return {};
  const porLista = new Map(listasDeLaFuente(fuente, escalas).map((l) => [l.lista, l]));
  const out: Record<string, ListaDePreguntaDeLaFuente> = {};
  for (const v of fuente.variables) {
    const l = v.lista ? porLista.get(v.lista) : undefined;
    if (!l) continue;
    const fuera = l.opciones.filter((o) => o.no_sustantiva === true).map((o) => o.codigo);
    const contexto = v.contexto?.trim() ?? "";
    out[v.variable] = {
      lista: l.lista,
      escala: l.escala,
      ...(l.ordinal ? { ordinal: true } : {}),
      opciones: l.opciones.map((o) => o.codigo),
      ...(fuera.length ? { noSustantivas: fuera } : {}),
      ...(empiezaPorElPoloPositivo(l.opciones.filter((o) => o.no_sustantiva !== true).map((o) => o.etiqueta)) ? { invertida: true } : {}),
      ...(contexto ? { contexto } : {}),
      ...(v.seccion ? { seccion: v.seccion } : {}),
    };
  }
  return out;
}

// --- Aplicar una paleta a varias listas (alcance) ------------------------------------------------------------

/** Una lista con lo que hace falta para pintarla: su nombre, sus opciones y si es escala. */
export type ListaParaColor = Pick<ListaDeOpciones, "lista" | "opciones" | "escala"> & { ordinal?: boolean };

/** Las opciones que ocupan un punto de la rampa: en una escala, sin las no sustantivas ("No sabe"), que van en gris. */
export function opcionesEnRampa(l: ListaParaColor): OpcionDeVariable[] {
  return l.opciones.filter((o) => !((l.escala || l.ordinal === true) && o.no_sustantiva === true));
}

/** Alcance de Colores por lista: la lista elegida, las de su mismo tipo o todas las de su clase. */
export type AlcanceDeColor = "lista" | "tipo" | "tablero";

/**
 * Las listas del alcance, en el orden de la fuente. "Mismo tipo": escala o sin orden, como la elegida, y con el mismo
 * número de opciones en la rampa. "Todo el tablero": todas las escalas o todas las listas sin orden; una paleta de
 * escala no se reparte sobre una lista sin orden ni al revés.
 */
export function listasDelAlcance<L extends ListaParaColor>(listas: readonly L[], elegida: L, alcance: AlcanceDeColor): L[] {
  if (alcance === "lista") return [elegida];
  const puntos = opcionesEnRampa(elegida).length;
  return listas.filter((l) => l.escala === elegida.escala && (alcance === "tablero" || opcionesEnRampa(l).length === puntos));
}

/**
 * `paletas` con una paleta repartida en las listas: `muestras(k)` da los `k` colores de una lista de `k` opciones en la
 * rampa. Las no sustantivas de una escala conservan su color. Un color que no se puede guardar se salta.
 */
export function conMuestrasEnListas(
  paletas: PaletasDeBase,
  listas: readonly ListaParaColor[],
  muestras: (k: number) => readonly string[],
  invertida = false,
): PaletasDeBase {
  let salida = paletas;
  for (const l of listas) {
    const enRampa = opcionesEnRampa(l);
    const colores = [...muestras(enRampa.length)];
    if (invertida) colores.reverse();
    const nuevos: Record<string, string> = {};
    enRampa.forEach((o, i) => {
      const c = colorGuardado(colores[i]);
      if (c) nuevos[o.codigo] = c.hex;
    });
    salida = { ...salida, [l.lista]: { ...(salida[l.lista] ?? {}), ...nuevos } };
  }
  return salida;
}

/** `paletas` con cada lista invertida (ver `conListaInvertida`). */
export function conListasInvertidas(paletas: PaletasDeBase, listas: readonly ListaParaColor[]): PaletasDeBase {
  return listas.reduce((p, l) => conListaInvertida(p, l.lista, l.opciones, l.escala, l.ordinal === true), paletas);
}

/** `paletas` con una paleta del catálogo aplicada a la lista, como la aplica Datos > Paletas (`conMuestrasEnListas`). */
export function conPaletaDelCatalogo(paletas: PaletasDeBase, lista: ListaParaColor, tipo: TipoDePaleta): PaletasDeBase {
  return conMuestrasEnListas(paletas, [lista], (n) => muestrasDePaleta(tipo, n).map((c) => c.hex));
}

/** La paleta del catálogo que la lista muestra ahora (guardada o de partida), o `null` si sus colores no son los de una. */
export function paletaVigente(paletas: PaletasDeBase, lista: ListaParaColor): TipoDePaleta | null {
  const enRampa = opcionesEnRampa(lista);
  const actuales = coloresDeLista(paletas, lista.lista, lista.opciones, lista.escala, lista.ordinal === true);
  const hex = enRampa.map((o) => actuales[o.codigo]?.hex);
  return TIPOS_DE_PALETA.find((t) => muestrasDePaleta(t, enRampa.length).every((c, i) => c.hex === hex[i])) ?? null;
}

/** `paletas` sin colores propios en esas listas. */
export function sinColoresDeListas(paletas: PaletasDeBase, listas: readonly ListaParaColor[]): PaletasDeBase {
  return listas.reduce((p, l) => sinColoresDeLista(p, l.lista), paletas);
}
