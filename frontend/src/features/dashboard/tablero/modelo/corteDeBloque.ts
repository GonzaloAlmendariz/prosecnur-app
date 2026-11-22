/**
 * Qué filtro pide cada bloque (prototipo aprobado, `bloques.js`: `fijosDe`,
 * `segmentoDe`, `corteDe`, `filtrosDelBloque`, `notaFiltros`; ADR 0151 §7).
 *
 * Un bloque recibe el filtro del lector (hasta dos) y lo cruza con sus filtros
 * fijos (de bloque y de página). De ahí salen tres listas:
 *
 * - `aplica`: los filtros con que se pide su resultado, como mucho dos.
 * - `ignorados`: los del lector que el bloque no aplica y tiene que decir.
 * - `propios`: los del lector que caen sobre la variable del propio bloque. No
 *   lo parten: el bloque muestra el total y marca la categoría elegida.
 *
 * Reglas:
 *
 * - `consulta.cortes = false`: no responde a los filtros del lector y muestra el
 *   total del estudio. Sus filtros fijos sí valen.
 * - Un filtro sobre una variable de la consulta, sobre el segmento del cruce o,
 *   en un mapa, sobre la variable territorial, no parte el bloque.
 * - Los fijos van primero y cuentan para el tope de dos variables.
 * - Un bloque partido por un segmento admite un solo filtro: con dos serían tres
 *   variables y no se calcula.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import { CATALOGO } from "./catalogo";
import type { FiltroActivo } from "./contratoVista";
import type { Bloque, Filtro, Pagina, Territorio, TipoBloque } from "./tipos";

/** Tope de variables de filtro por cifra (ADR 0151 §7). */
export const TOPE_DE_FILTROS = 2;

export type NivelDeFiltroFijo = "bloque" | "pagina";
export type FiltroFijo = Filtro & { nivel: NivelDeFiltroFijo };

/** Por qué un filtro del lector no se aplica a un bloque. */
export type CausaDeIgnorado = "no_responde" | "tope" | "sin_datos";
export type FiltroIgnorado = Filtro & { causa: CausaDeIgnorado };

export type CorteDelBloque = {
  /** Filtros con que se pide el resultado del bloque, en orden: fijos primero. */
  aplica: Filtro[];
  /** Filtros fijos (de bloque o de página) que están en `aplica`. */
  fijos: FiltroFijo[];
  /** Filtros del lector que el bloque no aplica, con su causa. */
  ignorados: FiltroIgnorado[];
  /** Filtros del lector sobre una variable del propio bloque: muestra el total y marca la categoría. */
  propios: Filtro[];
  /** El bloque está partido por un segmento (cruce y parecidos). */
  conSegmento: boolean;
};

/** Tipos que no piden cifras: ningún filtro los toca. */
const SIN_DATOS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["texto", "imagen", "ficha_tecnica", "corte", "comparar"]);
/** Tipos partidos por un segmento (`consulta.cruce`). */
const CON_SEGMENTO: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cruce", "mapa_calor", "lineas", "dispersion"]);

/**
 * Variable que parte el bloque en segmentos, o `null`. Además de los tipos partidos por naturaleza, cuenta la
 * medida, como el resolver de R: un bloque de otro tipo con medida `cruce` o `promedio` y su `cruce` (unas
 * barras por segmento) también está partido (contrato E8, 13.3). Los mapas y las áreas no: su segmento es la
 * pregunta territorial, que ya es suya (`variablesPropias`).
 */
export function segmentoDe(bloque: Bloque): string | null {
  const cruce = bloque.consulta?.cruce ?? null;
  if (CON_SEGMENTO.has(bloque.tipo)) return cruce;
  if (CATALOGO[bloque.tipo].territorio) return null;
  const medida = bloque.consulta?.medida;
  return medida === "cruce" || medida === "promedio" ? cruce : null;
}

/** ¿El bloque responde a los filtros del lector? Solo `consulta.cortes = false` dice que no. */
export function respondeAlLector(bloque: Bloque): boolean {
  return bloque.consulta !== null && bloque.consulta.cortes !== false && !SIN_DATOS.has(bloque.tipo);
}

/** Variables que el propio bloque muestra: sus preguntas, su segmento y, en un mapa, la territorial. */
export function variablesPropias(bloque: Bloque, territorio: Territorio | null = null): Set<string> {
  const out = new Set<string>(bloque.consulta?.variables ?? []);
  const seg = segmentoDe(bloque);
  if (seg) out.add(seg);
  if (territorio && CATALOGO[bloque.tipo].territorio) out.add(territorio.variable);
  return out;
}

/** Filtros fijos del bloque y de la página que no caen sobre una variable propia, sin repetir variable. */
export function fijosDe(bloque: Bloque, pagina: Pick<Pagina, "filtro"> | null, territorio: Territorio | null = null): FiltroFijo[] {
  if (!bloque.consulta || SIN_DATOS.has(bloque.tipo)) return [];
  const propias = variablesPropias(bloque, territorio);
  const out: FiltroFijo[] = [];
  const candidatos: [Filtro | null, NivelDeFiltroFijo][] = [
    [bloque.consulta.filtro, "bloque"],
    [pagina?.filtro ?? null, "pagina"],
  ];
  for (const [f, nivel] of candidatos) {
    if (!f || propias.has(f.variable) || out.some((x) => x.variable === f.variable)) continue;
    out.push({ variable: f.variable, codigo: f.codigo, nivel });
  }
  return out;
}

/** Qué filtros aplica el bloque, cuáles ignora y cuáles caen sobre él mismo. */
export function corteDelBloque(
  bloque: Bloque,
  pagina: Pick<Pagina, "filtro"> | null,
  filtroLector: FiltroActivo,
  territorio: Territorio | null = null,
): CorteDelBloque {
  const lector = filtroLector.slice(0, TOPE_DE_FILTROS).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  if (!bloque.consulta || SIN_DATOS.has(bloque.tipo)) {
    return { aplica: [], fijos: [], ignorados: lector.map((f) => ({ ...f, causa: "sin_datos" })), propios: [], conSegmento: false };
  }
  const fijos = fijosDe(bloque, pagina, territorio);
  const propias = variablesPropias(bloque, territorio);
  const propios = lector.filter((f) => propias.has(f.variable));
  const ignorados: FiltroIgnorado[] = [];
  const aplica: Filtro[] = fijos.map((f) => ({ variable: f.variable, codigo: f.codigo }));
  for (const f of lector) {
    if (propias.has(f.variable) || aplica.some((a) => a.variable === f.variable)) continue;
    if (!respondeAlLector(bloque)) ignorados.push({ ...f, causa: "no_responde" });
    else if (aplica.length >= TOPE_DE_FILTROS) ignorados.push({ ...f, causa: "tope" });
    else aplica.push(f);
  }
  // Un bloque partido por un segmento con dos filtros serían tres variables: no se calcula con el segundo.
  if (segmentoDe(bloque) && aplica.length >= 2) {
    const fuera = aplica.splice(1);
    for (const f of fuera) {
      if (fijos.some((x) => x.variable === f.variable)) continue;
      ignorados.push({ ...f, causa: "tope" });
    }
  }
  return {
    aplica,
    fijos: fijos.filter((f) => aplica.some((a) => a.variable === f.variable)),
    ignorados,
    propios,
    conSegmento: segmentoDe(bloque) !== null,
  };
}

/** Clave estable de un corte, para pedir o guardar un resultado: "E2_sex=1+M3_edu=2"; sin filtro, "". */
export function claveDeCorte(filtros: readonly Filtro[]): string {
  return filtros.map((f) => `${f.variable}=${f.codigo}`).join("+");
}

/** Código elegido en el filtro del lector para una variable, o `null`. */
export function codigoElegido(filtroLector: FiltroActivo, variable: string): string | null {
  return filtroLector.find((f) => f.variable === variable)?.codigo ?? null;
}

/**
 * Lo que el pie del bloque dice sobre los filtros, o `null` si no hay nada que
 * decir. `rotulo` da el rótulo corto del filtro (el del documento o el recorte
 * del enunciado) o `null` si no tiene uno: entonces la nota no nombra la
 * pregunta, porque el nombre interno de la variable nunca se muestra.
 * `categoria` da el rótulo de la categoría de un filtro fijo, o `null`.
 */
export function notaDeFiltros(
  corte: CorteDelBloque,
  rotulo: (variable: string) => string | null,
  categoria: (variable: string, codigo: string) => string | null = () => null,
): string | null {
  const partes: string[] = [];
  for (const f of corte.fijos) {
    const nombre = rotulo(f.variable);
    const cat = categoria(f.variable, f.codigo);
    const donde = f.nivel === "pagina" ? "de la página" : "del bloque";
    // "Con el filtro fijo del bloque: Sexo, Hombre". Sin nombre, la categoría sola; sin ninguno, nada más.
    const que = nombre && cat ? `${nombre}, ${cat}` : (nombre ?? cat);
    partes.push(que ? `Con el filtro fijo ${donde}: ${que}` : `Con el filtro fijo ${donde}`);
  }
  const noResponde = corte.ignorados.filter((f) => f.causa === "no_responde");
  const tope = corte.ignorados.filter((f) => f.causa === "tope");
  if (noResponde.length) {
    partes.push(`No responde ${listaDeFiltros(noResponde.map((f) => rotulo(f.variable)))}: muestra el total del estudio`);
  }
  if (tope.length) {
    const motivo = corte.conSegmento ? "con su segmento serían tres variables, que no se calculan" : "una cifra admite hasta dos filtros";
    partes.push(`No responde ${listaDeFiltros(tope.map((f) => rotulo(f.variable)))}: ${motivo}`);
  }
  return partes.length ? partes.join(". ") : null;
}

function listaDeFiltros(nombres: (string | null)[]): string {
  const conNombre = nombres.filter((n): n is string => !!n);
  if (conNombre.length !== nombres.length) return nombres.length === 1 ? "a ese filtro" : "a esos filtros";
  if (conNombre.length === 1) return `al filtro ${conNombre[0]}`;
  return `a los filtros ${conNombre.slice(0, -1).join(", ")} y ${conNombre[conNombre.length - 1]}`;
}
