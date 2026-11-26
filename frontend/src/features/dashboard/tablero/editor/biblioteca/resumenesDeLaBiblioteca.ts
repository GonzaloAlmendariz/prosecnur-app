/**
 * Los gráficos de resumen en Bloques de la biblioteca (prueba con el estudio real, D12): los mismos de la galería de
 * tipos (`editor/galeria/resumenes.ts`), con el mismo paso de completar. La galería parte del bloque elegido, que ya
 * tiene su pregunta; desde la biblioteca no hay bloque, así que antes del paso se elige la pregunta de partida (la
 * pregunta filtro, la de la batería o la que se parte por niveles). Cobertura y participación no pide ninguna.
 *
 * Archivo puro: sin React. Lo prueba `resumenesDeLaBiblioteca.test.ts`.
 */

import { CATALOGO_DE_RESUMENES, type Resumen } from "../../modelo/catalogo";
import { variableDaGrupos } from "../../modelo/consultasEnVivo";
import type { Bloque, Consulta, VariableDeFuente } from "../../modelo/tipos";
import { NOMBRES_DE_RESUMEN, ofertaDeResumenes, type EntradaDeResumenes, type OpcionDeResumen } from "../galeria/resumenes";
import { normalizarBusqueda } from "./modeloBiblioteca";

/** Los que se arman desde la biblioteca: los que la galería ofrece con su paso de completar. */
export const RESUMENES_DE_LA_BIBLIOTECA = ["brecha", "salto", "panorama", "fortalezas", "lineas_nivel", "cobertura"] as const satisfies readonly Resumen[];
export type ResumenDeLaBiblioteca = (typeof RESUMENES_DE_LA_BIBLIOTECA)[number];

/** Rótulo de la familia en la biblioteca: el mismo subtítulo de la galería. */
export const FAMILIA_DE_RESUMENES = "Gráficos de resumen";

/** Lo que se pide antes del paso de completar, por resumen: la pregunta de partida. */
export const PREGUNTA_DE_PARTIDA: Readonly<Record<ResumenDeLaBiblioteca, string | null>> = {
  brecha: "Pregunta que se compara",
  salto: "Pregunta filtro",
  panorama: "Primera pregunta de la batería",
  fortalezas: "Primera pregunta de la batería",
  lineas_nivel: "Pregunta",
  cobertura: null,
};

export type EntradaDeLaBiblioteca = { clave: ResumenDeLaBiblioteca; nombre: string; tipo: Bloque["tipo"]; ancho: number; alto: number };

/** Las tarjetas de la familia, con la búsqueda aplicada (por su nombre o por el de la familia). */
export function resumenesDeLaBiblioteca(busqueda: string): EntradaDeLaBiblioteca[] {
  const b = normalizarBusqueda(busqueda);
  return RESUMENES_DE_LA_BIBLIOTECA.map((clave) => {
    const e = CATALOGO_DE_RESUMENES[clave];
    return { clave, nombre: NOMBRES_DE_RESUMEN[clave], tipo: e.tipo, ancho: e.ancho, alto: e.alto };
  }).filter((e) => !b || normalizarBusqueda(`${e.nombre} ${FAMILIA_DE_RESUMENES}`).includes(b));
}

/**
 * Las preguntas que pueden ser la de partida: las del tipo que el resumen acepta, con opciones y con casos en dos o más
 * de ellas (`variableDaGrupos`): la que tiene todos sus casos en una opción, o ninguno, no tiene nada que comparar.
 */
export function preguntasDePartida(clave: ResumenDeLaBiblioteca, variables: readonly VariableDeFuente[]): VariableDeFuente[] {
  const acepta = CATALOGO_DE_RESUMENES[clave].acepta;
  if (!acepta.length) return [];
  return variables.filter((v) => acepta.includes(v.tipo) && v.opciones.length > 0 && variableDaGrupos(v));
}

/** El bloque de partida, sin id ni lugar: el tipo del resumen con la pregunta elegida (o sin preguntas, la cobertura). */
export function bloqueDePartida(clave: ResumenDeLaBiblioteca, variable: string | null): Pick<Bloque, "tipo" | "consulta" | "aspecto"> {
  const e = CATALOGO_DE_RESUMENES[clave];
  const consulta: Consulta = {
    medida: clave === "brecha" || clave === "lineas_nivel" ? "frecuencia" : e.medida,
    variables: variable ? [variable] : [],
    cruce: null,
    cortes: true,
    filtro: null,
    items: [],
    comparar_total: false,
    base_datos: null,
  };
  return { tipo: e.tipo, consulta, aspecto: {} };
}

/** Lo que la galería diría de ese resumen para el bloque de partida: si se puede armar y, si no, por qué. */
export function opcionDePartida(clave: ResumenDeLaBiblioteca, entrada: EntradaDeResumenes): OpcionDeResumen | null {
  return ofertaDeResumenes(entrada).find((o) => o.clave === clave) ?? null;
}
