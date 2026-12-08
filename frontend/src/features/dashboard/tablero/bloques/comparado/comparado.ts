/**
 * Lo que dibuja un gráfico comparado ("Comparar por", diseño de comparar gráficos, secciones 3.3 y 3.4), armado desde
 * dos resultados del motor: el cruce por la pregunta de comparar (las cifras de cada grupo) y el gráfico sin comparar
 * con el mismo filtro (el Total). Aquí solo se eligen y ordenan cosas que el motor ya publicó:
 *
 * - filas: las del gráfico sin comparar, en su orden, con "Otros" en lugar de las opciones que reúne y el recorte de
 *   "primeras" (`filasDeBarras`); sin el Total, las del cruce en el orden del cuestionario;
 * - grupos: los que tienen casos; con más de 12, los 12 de mayor base en el orden del cuestionario (`gruposElegidos`),
 *   nunca por su cifra; los sin casos se nombran una vez;
 * - base pequeña: un grupo con menos casos que el mínimo del tablero (`minimo_casos.insuficiente`) va con trama;
 * - el Total se llama "Total del estudio" sin filtro y "Total con el filtro" con él.
 *
 * No se resta, suma ni promedia ninguna cifra. Archivo puro: lo prueba `comparado.test.ts`.
 */

import { formatoCasos } from "../../modelo/formato";
import type { Aviso, Bloque, Celda, MinimoCasos, Resultado, SinRespuestaEnCruce } from "../../modelo/tipos";
import { filasDeBarras } from "../Barras";
import { situacionDelResultado } from "../causas";
import { rotuloDeOtrasRespuestas } from "../../modelo/otrasRespuestas";
import { filasConGrupos, ID_OTROS } from "../grupos";
import { gruposConCasos } from "../gruposSinCasos";
import { opcionesDe, segmentosDe, type EscalaDelIndicador, type Segmento } from "../indicador";
import { gruposElegidos, type ContextoDeForma, type TipoDeComparar } from "../../escenas/formaComparada";
import { esMedidaNumerica } from "../../modelo/medidaNumerica";

export type GrupoComparado = Segmento & {
  /** Base menor que el mínimo del tablero: se dibuja con trama y sus casos en aviso. */
  chica: boolean;
};

export type FilaComparada = {
  codigo: string | null;
  etiqueta: string;
  /** La celda del Total (el gráfico sin comparar) para esta fila; `null` sin Total. */
  total: Celda | null;
};

export type TotalDelComparado = { rotulo: string; base: number | null };

export type DatosComparados = {
  filas: FilaComparada[];
  /** Grupos que se dibujan, en el orden del cuestionario. */
  grupos: GrupoComparado[];
  /** Grupos con base 0: se nombran una vez ("Cedros: sin casos."). */
  sinCasos: Segmento[];
  /** Grupos con casos que quedan fuera por el tope de 12. */
  fuera: number;
  /** Grupos con casos en total (los dibujados más los que quedan fuera). */
  conCasos: number;
  total: TotalDelComparado | null;
  /** El gráfico sin comparar (el Total) tal como llegó: de él sale la cifra que compara una cifra o un hallazgo. */
  resultadoTotal?: Resultado | null;
  /** Escala de las cifras de las filas: proporción (de partida) o promedio, en una batería o un radar de promedios. */
  escala?: EscalaDelIndicador;
  /** Todos los grupos de la pregunta de comparar, con y sin casos, en el orden del cuestionario ("Ver como", grupos). */
  todos?: Segmento[];
  /**
   * Notas que el gráfico dice bajo su dibujo, además de las de los grupos: qué se compara en una batería, un radar o
   * una tabla de varias preguntas (M3) y los casos sin respuesta en la pregunta de comparar (M13).
   */
  notas?: string[];
  /**
   * Los casos sin respuesta en la pregunta de comparar tal como los cuenta el motor (F3), copiados del cruce; ausente
   * en un paquete anterior y en las comparaciones que se piden grupo por grupo.
   */
  sinRespuestaEnCruce?: SinRespuestaEnCruce;
};

const TIPOS_DE_OPCIONES = new Set<string>(["barras", "multiple", "ranking", "tabla"]);

/** El tipo de la regla de formas para un bloque comparado; `null` si su tipo no tiene datos que comparar. */
export function tipoDeComparar(b: Pick<Bloque, "tipo" | "consulta">): TipoDeComparar | null {
  const q = b.consulta;
  const varias = (q?.variables.length ?? 0) > 1;
  // Los mapas, las áreas y la fila de cifras son lo que son, sea cual sea su medida (la cobertura y la fila piden un conteo).
  if (b.tipo === "mapa_resultado") return "mapa";
  if (b.tipo === "mapa_cobertura") return "cobertura";
  if (b.tipo === "areas") return "areas";
  if (b.tipo === "fila_cifras") return "fila";
  // Varias preguntas: su tipo manda sobre la medida (un radar de promedios es un radar).
  if (varias && b.tipo === "radar") return "radar";
  if (varias && b.tipo === "escala") return "bateria";
  if (varias && b.tipo === "tabla") return "tablaBateria";
  // Las líneas y la dispersión dibujan promedios o medias por naturaleza: son líneas y dispersión, no una cifra.
  if (b.tipo === "lineas") return "lineas";
  if (b.tipo === "dispersion") return "dispersion";
  if (q?.medida === "promedio") return "promedio";
  if (esMedidaNumerica(q?.medida) || q?.medida === "conteo") return "media";
  switch (b.tipo) {
    case "cifra":
      return "cifra";
    case "hallazgo":
      return "hallazgo";
    case "dona":
      return "dona";
    case "escala":
      return varias ? "bateria" : "escala";
    case "barras":
      return q?.medida === "multiple" ? "multiple" : "barras";
    case "multiple":
      return "multiple";
    case "ranking":
      return "ranking";
    case "tabla":
      return varias ? "tablaBateria" : "tabla";
    case "radar":
      return "radar";
    case "mapa_calor":
      return "mapaCalor";
    case "cruce":
      return "cruce";
    default:
      return null;
  }
}

/** La celda de una fila en un resultado: entre las opciones y las agrupaciones ("Otros"), por código y grupo. */
export function celdaDe(r: Resultado, codigo: string | null, segmento: string | null, etiqueta?: string): Celda | undefined {
  return [...r.celdas, ...r.grupos].find((c) => c.codigo === codigo && c.segmento_codigo === segmento && (codigo !== null || c.etiqueta === etiqueta));
}

/** Filas del cruce sin el Total: las opciones en el orden del cuestionario, con "Otros" en lugar de las que reúne. */
function filasDelCruce(r: Resultado): FilaComparada[] {
  const otros = r.grupos.find((g) => g.codigo === ID_OTROS);
  const reunidos = new Set(otros?.codigos ?? []);
  const filas: FilaComparada[] = opcionesDe(r)
    .filter((o) => !(o.codigo !== null && reunidos.has(o.codigo)))
    .map((o) => ({ codigo: o.codigo, etiqueta: o.etiqueta, total: null }));
  return otros ? [...filas, { codigo: ID_OTROS, etiqueta: rotuloDeOtrasRespuestas(otros.etiqueta), total: null }] : filas;
}

/** Filas del Total, en el orden y con el recorte del gráfico sin comparar. */
function filasDelTotal(original: Bloque, total: Resultado): FilaComparada[] {
  const celdas = TIPOS_DE_OPCIONES.has(original.tipo) ? filasDeBarras(original, total, situacionDelResultado(total)) : filasConGrupos(total).opciones;
  return celdas.map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta || "Sin rótulo", total: c }));
}

/**
 * `pedidos`: los grupos que eligió el lector en la ficha de grupos (dos o más con casos); sin ellos, los de partida.
 */
export function armarComparado(r: Resultado, total: Resultado | null, original: Bloque, minimo: Pick<MinimoCasos, "insuficiente">, pedidos: readonly string[] | null = null): DatosComparados {
  const { con, sin } = gruposConCasos(r);
  // Un grupo sin base conocida (paquete anterior) cuenta como con casos y queda al final al elegir.
  const elegidos = new Set(gruposElegidos(con.map((s) => ({ cod: s.codigo, base: s.base ?? 0.5 })), pedidos).map((x) => x.cod));
  const dibujados = elegidos.size ? con.filter((s) => elegidos.has(s.codigo)) : con;
  return {
    filas: total ? filasDelTotal(original, total) : filasDelCruce(r),
    grupos: dibujados.map((s) => ({ ...s, chica: s.base !== null && s.base > 0 && s.base < minimo.insuficiente })),
    sinCasos: sin,
    fuera: con.length - dibujados.length,
    conCasos: con.length,
    total: total ? { rotulo: total.corte.length ? "Total con el filtro" : "Total del estudio", base: total.base } : null,
    resultadoTotal: total,
    todos: segmentosDe(r),
    ...(r.sin_respuesta_en_cruce ? { sinRespuestaEnCruce: r.sin_respuesta_en_cruce } : {}),
  };
}

/**
 * Casos que no respondieron la pregunta de comparar (revisión metodológica del 2026-11-24, M13): por eso los grupos
 * no suman el Total. Si el cruce trae `sin_respuesta_en_cruce` (F3), manda el motor: su número si es publicable y
 * mayor que cero; si está suprimido o no se cuenta, ninguna nota, aunque las bases a la vista dieran otra cosa.
 *
 * Sin ese campo (un paquete anterior o una comparación pedida grupo por grupo), la regla de antes: el número que trae
 * el aviso de dos bases (`sin_respuesta`) o, sin él, el que se deduce de las bases que el gráfico ya muestra (Total
 * menos la suma de los grupos). `null` cuando no se puede decir así:
 * - el Total o algún grupo sin base, o un grupo con rango de bases (varias preguntas);
 * - grupos con casos que no se dibujan (tope de 12 o elección del lector): la suma está incompleta;
 * - un promedio de escala (su base cuenta solo respuestas sustantivas, con otra regla que el Total);
 * - sin el aviso, si los grupos no suman el Total por otra causa que el motor avisa (otra base, valores sin columna).
 * Resta dos bases publicadas para decir un hueco; no es una cifra del gráfico.
 */
export function casosSinRespuestaDeComparar(datos: Pick<DatosComparados, "grupos" | "total" | "fuera" | "escala" | "sinRespuestaEnCruce">, avisos: readonly Aviso[]): number | null {
  const motor = datos.sinRespuestaEnCruce;
  if (motor) return motor.estado === "publicable" && motor.casos !== null && motor.casos > 0 ? motor.casos : null;
  const dos = avisos.find((a) => a.codigo === "grupos_sobre_otra_base");
  if (dos) return typeof dos.sin_respuesta === "number" && dos.sin_respuesta > 0 ? dos.sin_respuesta : null;
  if (avisos.some((a) => a.codigo === "segmento_sin_columna")) return null;
  const total = datos.total?.base;
  if (typeof total !== "number" || datos.fuera > 0 || datos.escala?.tipo === "promedio" || !datos.grupos.length) return null;
  if (datos.grupos.some((g) => g.base === null || (g.baseHasta !== undefined && g.baseHasta !== null))) return null;
  const suma = datos.grupos.reduce((acc, g) => acc + (g.base ?? 0), 0);
  return suma < total ? total - suma : null;
}

/** "12 casos no respondieron Sexo." */
export function notaDeSinRespuesta(n: number, pregunta: string): string {
  return `${formatoCasos(n)} no ${n === 1 ? "respondió" : "respondieron"} ${pregunta}.`;
}

const palabras = (s: string): number[] => s.split(/\s+/).map((p) => p.length);

/**
 * El contexto de la regla de formas: grupos, filas y largo de sus rótulos, en el lugar del gráfico. En una batería o
 * un radar las filas son sus preguntas (`items`) y `k` el número de respuestas de su escala (`respuestas`).
 */
export function contextoDeComparado(tipo: TipoDeComparar, d: Pick<DatosComparados, "filas" | "grupos">, lugar: { w: number; h: number }, multiple: boolean, respuestas?: number): ContextoDeForma {
  const grupos = d.grupos.map((g) => g.etiqueta);
  const opciones = d.filas.map((f) => f.etiqueta);
  return {
    tipo,
    g: d.grupos.length,
    k: d.filas.length,
    w: lugar.w,
    h: lugar.h,
    multiple,
    letras: grupos.map((s) => s.length),
    palabra: Math.max(0, ...grupos.flatMap(palabras)),
    opLetras: Math.max(0, ...opciones.map((s) => s.length)),
    palabraOp: Math.max(0, ...opciones.flatMap(palabras)),
    ...(tipo === "bateria" || tipo === "radar" ? { items: d.filas.length, k: respuestas ?? d.filas.length } : {}),
  };
}

/** "Mujer, 655 casos" en la leyenda; sin base, solo el nombre. */
export const conSusCasos = (etiqueta: string, base: number | null): string => (base !== null ? `${etiqueta}, ${formatoCasos(base)}` : etiqueta);

/** "12 de 16 grupos", o `null` si se dibujan todos. */
export const gruposDeTodos = (d: Pick<DatosComparados, "grupos" | "fuera" | "conCasos">): string | null => (d.fuera > 0 ? `${d.grupos.length} de ${d.conCasos} grupos` : null);
