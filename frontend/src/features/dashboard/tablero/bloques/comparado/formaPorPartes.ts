/**
 * Las cifras y la forma de un gráfico comparado pedido por partes (`porPartes.ts`): los grupos con su resultado, el
 * Total y la forma de la regla (`formaComparada.ts`) con los grupos y las filas que trajo el motor.
 *
 * - Media y conteo: cifras o lista. Fila de cifras: tabla.
 * - Líneas: superpuestas (una serie, hasta 5 grupos), paneles (varias series) o mapa de calor (una serie, 6 o más).
 * - Dispersión: puntos unidos (2 grupos y hasta 12 categorías) o paneles.
 * - Cruce y mapa de calor pedidos grupo por grupo: paneles (la sustitución no llega aquí: sale del cruce).
 * - Mapas: paneles o, si no caben, mapa de calor de área por grupo; áreas ordenadas: puntos, barras pegadas o calor.
 *
 * Elige y ordena lo que publicó el motor; no calcula ninguna cifra. Archivo puro: lo prueba `formaPorPartes.test.ts`.
 */

import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { Bloque, MinimoCasos, Resultado } from "../../modelo/tipos";
import { formaEnLaApp, type FormaComparada, type FormaDeComparar, type TipoDeComparar } from "../../escenas/formaComparada";
import { columnasDelCalor } from "../MapaCalor";
import { tipoDeComparar, type DatosComparados } from "./comparado";
import { gruposConSuResultado, type GrupoConResultado, type GrupoSinCasos, type PedidoPorPartes } from "./porPartes";

type CargaQueLlega = CargaDeBloque | { estado: "no_publicado"; causa?: "filtro" };

/** Lo que dibuja un gráfico pedido por partes, con todas sus cifras. */
export type ListoPorPartes = {
  pedido: PedidoPorPartes;
  /** Lo que llegó junto: sus `partes` son las de cada grupo o ítem (`cargaJunta`). */
  junta: Resultado;
  /** Grupos que se dibujan (F, M), con su resultado; vacío en una fila de cifras por ítem. */
  grupos: GrupoConResultado[];
  sinCasos: GrupoSinCasos[];
  /** El gráfico sin comparar con el mismo filtro. */
  total: Resultado | null;
  /** Notas que el gráfico añade bajo su dibujo (casos sin respuesta en la pregunta de comparar, M13). */
  notas?: string[];
};

/** Con todas las cifras (las partes y el Total), lo que se dibuja; `null` mientras falte alguna. */
export function listoPorPartes(pedido: PedidoPorPartes, carga: CargaQueLlega, cargaTotal: CargaQueLlega | null | undefined, minimo: Pick<MinimoCasos, "insuficiente">): ListoPorPartes | null {
  if (carga.estado !== "listo" || !carga.resultado) return null;
  if (cargaTotal?.estado === "cargando") return null;
  const total = cargaTotal?.estado === "listo" ? cargaTotal.resultado : null;
  const { grupos, sinCasos } = pedido.via === "items" ? { grupos: [], sinCasos: pedido.sinCasos } : gruposConSuResultado(carga.resultado, pedido, minimo);
  return { pedido, junta: carga.resultado, grupos, sinCasos, total };
}

/** El tipo de la regla de un gráfico pedido por partes: las líneas de varias series y las áreas de cobertura aparte. */
export function tipoPorPartes(original: Bloque): TipoDeComparar | null {
  const t = tipoDeComparar(original);
  const q = original.consulta;
  if (t === "lineas" && (q?.variables.length ?? 0) > 1) return "lineasVarias";
  if (t === "areas" && !(q?.variables.length ?? 0)) return "areasCobertura";
  return t;
}

const SIEMPRE_EN_PANELES: ReadonlySet<TipoDeComparar> = new Set<TipoDeComparar>(["cruce", "mapaCalor"]);

/** Cuántos grupos tiene el gráfico: los dibujados o, en una fila por ítem, los del cruce del primer ítem. */
function gruposDe(listo: ListoPorPartes): number {
  if (listo.pedido.via !== "items") return listo.grupos.length;
  const primero = listo.junta.partes.find((p) => !p.clave.startsWith("@"))?.resultado;
  return primero ? new Set(primero.celdas.filter((c) => c.segmento_codigo !== null && c.denominador !== 0).map((c) => c.segmento_codigo)).size : 0;
}

/** Filas del gráfico para la regla: categorías del eje, áreas o segmentos, según el tipo. */
function filasDe(tipo: TipoDeComparar, listo: ListoPorPartes): number {
  const t = listo.total;
  if (!t) return 0;
  if (tipo === "lineas" || tipo === "lineasVarias" || tipo === "dispersion" || tipo === "mapaCalor") return columnasDelCalor(t.partes).length;
  if (tipo === "mapa" || tipo === "cobertura" || tipo === "areas" || tipo === "areasCobertura") return t.territorio?.areas.length ?? t.celdas.length;
  // Una fila mixta pide además partes por grupo (`@codigo`): las filas son los ítems, no las partes.
  if (tipo === "fila") return t.partes.length || listo.pedido.partes.filter((p) => !p.clave.startsWith("@")).length;
  return t.celdas.length;
}

/** La forma del gráfico pedido por partes en su lugar. */
/** `pedida`: la forma que eligió el lector en "Ver como"; la regla la acepta si se puede (si no, la automática). */
export function formaPorPartes(original: Bloque, listo: ListoPorPartes, lugar: { w: number; h: number }, pedida: FormaDeComparar | null = null): FormaComparada | null {
  const tipo = tipoPorPartes(original);
  if (!tipo) return null;
  const g = gruposDe(listo);
  const k = filasDe(tipo, listo);
  const etiquetas = listo.grupos.map((x) => x.etiqueta);
  const contexto = {
    tipo,
    g,
    k,
    w: lugar.w,
    h: lugar.h,
    letras: etiquetas.map((s) => s.length),
    palabra: Math.max(0, ...etiquetas.flatMap((s) => s.split(/\s+/).map((p) => p.length))),
    series: original.consulta?.variables.length ?? 1,
    categorias: k,
    segmentos: k,
    columnas: k,
    items: tipo === "fila" ? k : undefined,
  };
  const f = formaEnLaApp(contexto, pedida);
  // El cruce y el mapa de calor se pidieron grupo por grupo porque caben en paneles (`entradas.ts`): se dibujan así.
  if (SIEMPRE_EN_PANELES.has(tipo) && f.dibujo !== "paneles") return { ...f, forma: "paneles", dibujo: "paneles", respaldo: false, enLaApp: true, motivo: null, tanda: null };
  return f;
}

/** "Total del estudio" sin filtro y "Total con el filtro" con él, como en las demás formas (`comparado.ts`). */
export const rotuloDelTotal = (total: Resultado): string => (total.corte.length ? "Total con el filtro" : "Total del estudio");

/** Lo que las piezas comunes (notas, leyendas) leen de un gráfico comparado, armado con lo pedido por partes. */
export function datosDePartes(listo: ListoPorPartes): DatosComparados {
  return {
    filas: [],
    grupos: listo.grupos,
    sinCasos: listo.sinCasos,
    fuera: listo.pedido.fuera,
    conCasos: listo.pedido.conCasos,
    total: listo.total ? { rotulo: rotuloDelTotal(listo.total), base: listo.total.base } : null,
    resultadoTotal: listo.total,
    ...(listo.notas?.length ? { notas: listo.notas } : {}),
  };
}
