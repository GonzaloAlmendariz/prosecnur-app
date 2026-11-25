/**
 * Un gráfico comparado cuyas cifras no salen de un solo cruce (tanda 6 del diseño de comparar gráficos, secciones 2.2
 * y 5): se piden por partes y se juntan para dibujarlas.
 *
 * - `grupos` (F): la consulta del gráfico una vez por grupo, con el filtro del grupo, todas en un solo pedido (ids
 *   `bloque@codigo`). La media y el conteo, las líneas, la dispersión y los paneles de un cruce o de un mapa de calor.
 * - `items` (C por ítem): una fila de cifras con cada ítem partido por la pregunta de comparar (ids `bloque#item`). Sus
 *   medias y conteos, si los trae, grupo por grupo con solo esos ítems (ids `bloque@codigo`, claves `@codigo`).
 * - `mapas` (M): el mapa o las áreas pedidos por id con el grupo como filtro declarado, un grupo de carga por grupo.
 *
 * Los grupos son los que enumera el motor para la pregunta de comparar (las categorías con casos de la fuente). Con
 * más de 12 se piden los 12 de mayor base, nunca por su cifra (`gruposElegidos`).
 *
 * Aquí no se calcula ninguna cifra: se eligen, se ordenan y se juntan resultados que publicó el motor. Archivo puro:
 * lo prueba `porPartes.test.ts`.
 */

import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { AreaDelResultado, Celda, EstadoCelda, MinimoCasos, Resultado, TerritorioDelResultado } from "../../modelo/tipos";
import { gruposElegidos } from "../../escenas/formaComparada";
import type { GrupoComparado } from "./comparado";

/** Una categoría de la pregunta de comparar, como la enumera el motor (`CategoriaDeCorte` de la fuente). */
export type GrupoEnumerado = { codigo: string; etiqueta: string | null; n: number };

/** Lo que se pide por partes: un grupo (F, M) o un ítem (C por ítem). */
export type ParteDelPedido = { clave: string; etiqueta: string; lugar: { grupo: string; bloque: string } };

export type ViaPorPartes = "grupos" | "items" | "mapas";

/** Un grupo sin casos, como lo nombran las notas ("Cedros: sin casos."). */
export type GrupoSinCasos = { codigo: string; etiqueta: string; base: number | null };

export type PedidoPorPartes = {
  via: ViaPorPartes;
  /** La pregunta de comparar. */
  comparar: string;
  partes: ParteDelPedido[];
  /**
   * Fila de cifras mixta (`items`): los ítems de media o conteo, que se piden grupo por grupo (partes con clave
   * `claveDeGrupoEnFila`). Ausente si todos salen del cruce.
   */
  itemsPorGrupo?: string[];
  /** Grupos que el motor enumera sin casos: se nombran una vez. */
  sinCasos: GrupoSinCasos[];
  /** Grupos con casos que no se piden por el tope de 12 o porque el lector no los eligió. */
  fuera: number;
  conCasos: number;
  /** Todos los grupos que enumera el motor, con y sin casos, en el orden del cuestionario ("Ver como", grupos). */
  todos?: GrupoSinCasos[];
};

/** Grupo de carga que reúne lo pedido por partes: no existe en el motor, lo arma quien junta las cargas. */
export const GRUPO_POR_PARTES = "~por-partes";

export const idDelGrupo = (bloque: string, codigo: string): string => `${bloque}@${codigo}`;
export const idDelItem = (bloque: string, item: string): string => `${bloque}#${item}`;
/** Clave de la parte de un grupo en una fila de cifras mixta: no choca con la de un ítem. */
export const claveDeGrupoEnFila = (codigo: string): string => `@${codigo}`;

const etiquetaDe = (g: GrupoEnumerado): string => (g.etiqueta ?? "").trim() || g.codigo;

/**
 * Los grupos que se piden: los que tienen casos, hasta 12 de mayor base en el orden del cuestionario; y los sin casos.
 * `pedidos`: los que eligió el lector en la ficha de grupos (dos o más con casos); sin ellos, los de partida.
 *
 * Pendiente del motor (revisión metodológica del 2026-11-24, M9): la base de cada grupo es la de la fuente
 * (`GET /fuente`, `categorias[].n`), sin el filtro de la escena, porque el motor no enumera los grupos con un corte. El
 * cruce elige sus 12 con la base con filtro: con más de 12 grupos y un filtro, las dos vías pueden elegir grupos
 * distintos. Cuando el motor acepte el corte al enumerar, `OpcionesEnVivo.gruposDe` lo pasa y esto no cambia.
 */
/**
 * El parámetro de consulta con que `GET /fuente` contará las categorías con el filtro de la escena (M9): el motor ya
 * sabe contarlas (`.tablero_fuente_respuesta(filtro =)`), la ruta HTTP todavía no lo recibe. Vacío sin filtro, para
 * que la llamada de hoy no cambie. Lo añade `apiTableroFuente` (`src/api/dashboardTablero.ts`) cuando la ruta exista.
 */
export function parametroDeFiltroDeLaFuente(filtro: readonly { variable: string; codigo: string }[]): string {
  return filtro.length ? `filtro=${encodeURIComponent(JSON.stringify(filtro.map((f) => ({ variable: f.variable, codigo: f.codigo }))))}` : "";
}

export function gruposQueSePiden(enumerados: readonly GrupoEnumerado[], pedidos: readonly string[] | null = null): { elegidos: { codigo: string; etiqueta: string }[]; sinCasos: GrupoSinCasos[]; conCasos: number; todos: GrupoSinCasos[] } {
  const con = enumerados.filter((g) => g.n > 0);
  const dentro = new Set(gruposElegidos(con.map((g) => ({ cod: g.codigo, base: g.n })), pedidos).map((g) => g.cod));
  return {
    elegidos: con.filter((g) => dentro.has(g.codigo)).map((g) => ({ codigo: g.codigo, etiqueta: etiquetaDe(g) })),
    sinCasos: enumerados.filter((g) => g.n <= 0).map((g) => ({ codigo: g.codigo, etiqueta: etiquetaDe(g), base: 0 })),
    conCasos: con.length,
    todos: enumerados.map((g) => ({ codigo: g.codigo, etiqueta: etiquetaDe(g), base: Math.max(0, g.n) })),
  };
}

const listo = (c: CargaDeBloque | { estado: "no_publicado" } | undefined): c is { estado: "listo"; resultado: Resultado | null; esperando?: boolean } => c?.estado === "listo";

type CargaJunta = CargaDeBloque | { estado: "no_publicado"; causa?: "filtro" };

/**
 * La carga de lo pedido por partes: cargando mientras falte una; el error o la ausencia de una es la de todo el gráfico
 * (nada se parte hasta tener todas las cifras); con todas, un resultado cuyas `partes` son las de cada grupo o ítem,
 * por su clave. Su base es la del Total (`baseDelTotal`), la que la escena escribe en su pie; nunca la de un grupo.
 */
export function cargaJunta(partes: readonly { clave: string; carga: CargaJunta | undefined }[], baseDelTotal: number | null = null): CargaJunta {
  if (!partes.length) return { estado: "cargando" };
  for (const p of partes) if (!p.carga || p.carga.estado === "cargando") return { estado: "cargando" };
  const error = partes.find((p) => p.carga?.estado === "error")?.carga;
  if (error) return error;
  const ausente = partes.find((p) => p.carga?.estado === "no_publicado")?.carga;
  if (ausente) return ausente;
  const resultados = partes.flatMap((p) => (listo(p.carga) && p.carga.resultado ? [{ clave: p.clave, resultado: p.carga.resultado }] : []));
  if (!resultados.length) return { estado: "listo", resultado: null };
  const esperando = partes.some((p) => listo(p.carga) && p.carga.esperando === true);
  // Los avisos de cada parte llegan una vez cada uno: quien espera la respuesta en vivo los lee (un filtro que no entró).
  const avisos = resultados.flatMap((p) => p.resultado.avisos).filter((x, i, todos) => todos.findIndex((y) => y.codigo === x.codigo) === i);
  return { estado: "listo", resultado: { ...resultados[0].resultado, base: baseDelTotal, avisos, partes: resultados }, ...(esperando ? { esperando } : {}) };
}

/** El resultado de cada parte, en el orden del pedido; `null` en la que no llegó. */
export function resultadosDeLasPartes(junta: Resultado | null, pedido: PedidoPorPartes): { parte: ParteDelPedido; r: Resultado | null }[] {
  const porClave = new Map((junta?.partes ?? []).map((p) => [p.clave, p.resultado]));
  return pedido.partes.map((parte) => ({ parte, r: porClave.get(parte.clave) ?? null }));
}

/** Un grupo pedido por su cuenta (F, M), con su resultado. */
export type GrupoConResultado = GrupoComparado & { r: Resultado };

/**
 * Los grupos que se dibujan, con la base que publica su resultado. Un grupo que llega con base cero (sin casos con el
 * filtro de la escena) pasa a los sin casos; uno con menos casos que el mínimo del tablero va con trama (`chica`).
 */
export function gruposConSuResultado(junta: Resultado | null, pedido: PedidoPorPartes, minimo: Pick<MinimoCasos, "insuficiente">): { grupos: GrupoConResultado[]; sinCasos: GrupoSinCasos[] } {
  const grupos: GrupoConResultado[] = [];
  const sinCasos = [...pedido.sinCasos];
  for (const { parte, r } of resultadosDeLasPartes(junta, pedido)) {
    if (!r) continue;
    const base = r.base;
    if (base === 0) {
      sinCasos.push({ codigo: parte.clave, etiqueta: parte.etiqueta, base: 0 });
      continue;
    }
    grupos.push({ codigo: parte.clave, etiqueta: parte.etiqueta, base, chica: base !== null && base > 0 && base < minimo.insuficiente, r });
  }
  return { grupos, sinCasos };
}

/**
 * Las celdas de cada grupo juntas como un cruce (`segmento_codigo` es el grupo): así las dibujan las formas que ya leen
 * un cruce (cifras, lista). La base de cada grupo es la que publicó su resultado. No se suma ni se promedia nada.
 */
export function comoCruce(grupos: readonly GrupoConResultado[], comparar: string, base: number | null): Resultado | null {
  if (!grupos.length) return null;
  const conGrupo = (g: GrupoConResultado) => (c: Celda): Celda => ({ ...c, segmento_codigo: g.codigo, segmento_etiqueta: g.etiqueta, denominador: c.denominador ?? g.base });
  const primero = grupos[0].r;
  return {
    ...primero,
    cruce: comparar,
    base,
    celdas: grupos.flatMap((g) => g.r.celdas.map(conGrupo(g))),
    grupos: grupos.flatMap((g) => g.r.grupos.map(conGrupo(g))),
    partes: [],
    total: null,
  };
}

// Un área excluida de los cruces (M4) no tiene cifra: va como estado desconocido, con su causa en `estado_crudo`.
const ESTADO_DEL_AREA = (a: AreaDelResultado): EstadoCelda => (a.estado === null || a.estado === "sin_casos" ? "base_insuficiente" : a.estado === "excluida" ? "error" : a.estado);

/** Las áreas de un territorio como celdas, por su código; con `grupo`, como las de ese grupo de un cruce. */
export function celdasDelTerritorio(t: TerritorioDelResultado, grupo: { codigo: string; etiqueta: string } | null): Celda[] {
  return t.areas.map((a) => ({
    codigo: a.codigo,
    etiqueta: (a.etiqueta ?? "").trim() || a.codigo,
    segmento_codigo: grupo?.codigo ?? null,
    segmento_etiqueta: grupo?.etiqueta ?? null,
    valor: a.estado === "sin_casos" ? null : a.valor,
    n: a.estado === "sin_casos" ? 0 : a.n,
    denominador: a.base,
    estado: ESTADO_DEL_AREA(a),
    estado_crudo: a.estado === "excluida" ? "excluida" : null,
    valor_total: null,
    diferencia: null,
  }));
}

/**
 * Las áreas de cada grupo (M) juntas como un cruce de la pregunta territorial por la de comparar, y las del Total como
 * su frecuencia: así las dibujan los puntos, las barras pegadas y el mapa de calor. La base de cada grupo es la de su
 * resultado. `null` si el Total no trae su territorio.
 */
export function territorioComoCruce(grupos: readonly GrupoConResultado[], total: Resultado | null, comparar: string): { r: Resultado; total: Resultado } | null {
  const t = total?.territorio;
  if (!total || !t) return null;
  const totalComoFrecuencia: Resultado = { ...total, medida: "frecuencia", variables: [t.variable], cruce: null, celdas: celdasDelTerritorio(t, null), grupos: [], partes: [] };
  const celdas = grupos.flatMap((g) => (g.r.territorio ? celdasDelTerritorio(g.r.territorio, g).map((c) => ({ ...c, denominador: c.denominador ?? g.base })) : []));
  return { r: { ...total, medida: "cruce", variables: [t.variable], cruce: comparar, celdas, grupos: [], partes: [], territorio: undefined, total: null }, total: totalComoFrecuencia };
}

// --- Por qué no se compara en vivo ------------------------------------------------------------------------------

/** Por qué un gráfico que se compara en vivo no puede hacerlo en esta escena. */
export type CausaSinComparar =
  | { tipo: "filtro" }
  | { tipo: "estricta" }
  | { tipo: "sin_grupos" }
  | { tipo: "un_grupo"; grupo: string }
  | { tipo: "misma"; variable: string }
  | { tipo: "mapa_sin_declarar"; variable: string }
  | { tipo: "mapa_tope"; maximo: number };

/** La causa dicha en el gráfico. `rotulo`: el nombre corto de una pregunta. */
export function textoDeLaCausa(c: CausaSinComparar, rotulo: (variable: string) => string): string {
  switch (c.tipo) {
    case "filtro":
      return "Sin comparar: con el filtro puesto no cabe otra pregunta.";
    case "estricta":
      return "Sin comparar: la protección estricta de las cifras no pide este gráfico grupo por grupo.";
    case "sin_grupos":
      return "Sin comparar: la pregunta de comparar no tiene grupos con casos.";
    case "un_grupo":
      return `Sin comparar: solo hay casos en ${c.grupo}.`;
    case "misma":
      return `Sin comparar: ya está partido por ${rotulo(c.variable)}.`;
    case "mapa_sin_declarar":
      return `Sin comparar: declara ${rotulo(c.variable)} como filtro en Datos para comparar el mapa.`;
    case "mapa_tope":
      return `Sin comparar: un mapa se compara con hasta ${c.maximo} grupos.`;
  }
}

/**
 * "Partido por Sexo en lugar de Nivel educativo.": la sustitución nunca es silenciosa. Con porcentajes, dice además
 * de qué son ("Porcentaje de cada grupo."), como el mapa de calor girado.
 */
export const textoDeLaSustitucion = (s: { antes: string; ahora: string }, rotulo: (variable: string) => string, porcentajes = true): string =>
  `Partido por ${rotulo(s.ahora)} en lugar de ${rotulo(s.antes)}.${porcentajes ? " Porcentaje de cada grupo." : ""}`;
