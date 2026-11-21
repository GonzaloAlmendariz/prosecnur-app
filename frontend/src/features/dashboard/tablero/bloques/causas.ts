/**
 * Textos de los estados de una cifra (ADR 0151 §7; prototipo aprobado,
 * `bloques.js`: `causaSinCifra`, `causaCorta`, `leyendaEstados`).
 *
 * Una celda llega de R en uno de tres estados y aquí solo se decide qué texto
 * la acompaña. Los umbrales salen de `minimo_casos` del documento, nunca de un
 * número escrito a mano. Son textos para un lector externo: sin vocabulario del
 * motor ("oculta", "suprimida", "proteger"), sin candados y en lenguaje llano.
 *
 * Supresión complementaria (enmienda P11 y P12 del ADR): sin filtro, una
 * frecuencia o una múltiple no la llevan, así que una opción sin cifra tiene
 * menos casos que el mínimo. Con un filtro, o en un cruce, la opción sin cifra
 * puede ser la que tiene pocos casos o la que permitiría deducirla; el texto
 * dice las dos cosas sin afirmar cuál es.
 *
 * Archivo puro: sin React.
 */

import { formatoCasos } from "../modelo/formato";
import type { Celda, MinimoCasos, Resultado } from "../modelo/tipos";

/** Cómo se dibuja un resultado entero. */
export type Situacion =
  /** Al menos una celda con porcentaje: barras y porcentajes. */
  | "publicable"
  /** Ninguna con porcentaje y alguna con su conteo: base insuficiente, se dibujan casos. */
  | "conteos"
  /** Nada que publicar con este filtro. */
  | "sin_cifra"
  /** El bloque no trae resultado. */
  | "vacio";

export function situacionDelResultado(r: Resultado | null): Situacion {
  if (!r) return "vacio";
  if (r.base === null || !r.celdas.length) return "sin_cifra";
  if (r.celdas.some((c) => c.estado === "publicable")) return "publicable";
  if (r.celdas.some((c) => c.estado === "base_insuficiente")) return "conteos";
  return "sin_cifra";
}

/** ¿El resultado se pidió con algún filtro? Lo dice el corte que R aplicó, no el estado del lector. */
export function conFiltro(r: Resultado | null): boolean {
  return !!r && r.corte.length > 0;
}

/** ¿Una celda sin cifra puede deberse a que permitiría deducir otra? */
function puedeProteger(r: Resultado): boolean {
  return r.corte.length > 0 || r.medida === "cruce";
}

/** Título del estado sin cifra, en el lugar de la cifra. */
export function tituloSinCifra(r: Resultado | null): string {
  return conFiltro(r) ? "Sin cifra con este filtro" : "Sin cifra";
}

const ESTADO_DESCONOCIDO = "Esta versión no reconoce el estado de la cifra.";

/** Causa de que un resultado entero no tenga cifra. */
export function causaDelResultado(r: Resultado | null, minimo: MinimoCasos): string {
  if (!r) return "El bloque no tiene datos.";
  if (r.celdas.some((c) => c.estado === "error")) return ESTADO_DESCONOCIDO;
  if (r.base === null) {
    return conFiltro(r)
      ? `Este filtro tiene menos de ${minimo.suprimir} casos.`
      : `La pregunta tiene menos de ${minimo.suprimir} casos con respuesta.`;
  }
  return puedeProteger(r)
    ? `Las respuestas tienen menos de ${minimo.suprimir} casos o permitirían deducir una que los tiene.`
    : `Cada respuesta tiene menos de ${minimo.suprimir} casos.`;
}

/** Causa de que una celda elegida (una cifra destacada) no tenga cifra. */
export function causaDeCelda(celda: Celda | undefined, r: Resultado, minimo: MinimoCasos): string {
  if (r.base === null) return causaDelResultado(r, minimo);
  if (!celda) return "La opción elegida no figura en el resultado.";
  if (celda.estado === "error") return ESTADO_DESCONOCIDO;
  return puedeProteger(r)
    ? `Una respuesta tiene menos de ${minimo.suprimir} casos y no se publican cifras que permitan deducirla.`
    : `Esta respuesta tiene menos de ${minimo.suprimir} casos.`;
}

/** Texto corto dentro de la pista de una barra sin cifra. */
export function causaCortaDeFila(celda: Celda, r: Resultado, minimo: MinimoCasos): string {
  if (celda.estado === "error") return "Sin cifra";
  return puedeProteger(r) ? "Sin cifra" : `Menos de ${minimo.suprimir} casos`;
}

/** Línea al pie del cuerpo cuando hay filas sin cifra cuyo motivo la pista no dice. */
export function leyendaDeFilasSinCifra(r: Resultado, minimo: MinimoCasos): string | null {
  const sin = r.celdas.filter((c) => c.estado === "suprimida" || c.estado === "error");
  if (!sin.length || !puedeProteger(r)) return null;
  return `Sin cifra: respuestas con menos de ${minimo.suprimir} casos o que permitirían deducir una que los tiene.`;
}

/** Aviso del bloque con base insuficiente, junto al título. */
export function avisoDeConteos(r: Resultado): string {
  return `${formatoCasos(r.base)}: se muestran conteos, sin porcentajes`;
}

/** Explicación de un conteo en una cifra destacada. */
export function notaDeConteo(minimo: MinimoCasos): string {
  return `Conteo, sin porcentaje: menos de ${minimo.insuficiente} casos`;
}

/** Base al pie: "Base: 1,283 casos", con su denominador cuando es una pregunta de varias opciones. */
export function textoDeBase(r: Resultado | null): string {
  if (!r || r.base === null) return "";
  const sufijo = r.medida === "multiple" ? " que marcaron alguna opción" : "";
  return `Base: ${formatoCasos(r.base)}${sufijo}`;
}
