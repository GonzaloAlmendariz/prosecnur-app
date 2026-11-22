/**
 * Lo que lista un desplegable de preguntas del editor (`SelectorDePregunta`):
 * las opciones con su rótulo corto sin repetir, su enunciado completo, su tipo
 * y su sección, la búsqueda y las filas de la lista con sus cabeceras.
 *
 * Archivo puro: sin React.
 */

import { NOMBRE_DE_PREGUNTA } from "../../modelo/catalogo";
import { rotulosSinRepetir } from "../../modelo/rotulos";
import type { Tablero, TipoPregunta, VariableDeFuente, RotulosDeBase } from "../../modelo/tipos";
import { normalizarBusqueda, SIN_SECCION } from "../biblioteca/modeloBiblioteca";

export type OpcionDePregunta = {
  valor: string;
  /** Lo que se lee en el disparador: el rótulo del analista o el recorte del enunciado, en una línea. */
  rotulo: string;
  /** Enunciado completo, para la lista y para el `title` del disparador. */
  enunciado?: string;
  tipo?: TipoPregunta;
  /** Sección del cuestionario; las opciones sin sección no llevan cabecera. */
  seccion?: string;
  /** Causa por la que no se puede elegir; con causa, la opción sale apagada. */
  causa?: string | null;
  /** Dato de la opción bajo su rótulo (los casos de una base). No la apaga. */
  detalle?: string | null;
};

/** A partir de cuántas opciones el desplegable ofrece buscador. */
export const OPCIONES_CON_BUSCADOR = 8;

/** Opciones de un conjunto de preguntas, en su orden, con rótulos cortos que no se repiten entre sí. */
export function opcionesDePreguntas(
  variables: readonly VariableDeFuente[],
  rotulos: RotulosDeBase,
  causaDe?: (variable: string) => string | null,
): OpcionDePregunta[] {
  const cortos = rotulosSinRepetir(variables.map((v) => ({ clave: v.variable, propio: rotulos[v.variable] ?? null, enunciado: v.etiqueta })));
  // Como en la biblioteca: las preguntas fuera de toda sección van al final.
  const enOrden = [...variables.filter((v) => v.seccion_raiz?.id), ...variables.filter((v) => !v.seccion_raiz?.id)];
  return enOrden.map((v) => ({
    valor: v.variable,
    rotulo: cortos.get(v.variable) || v.etiqueta.trim() || v.variable,
    enunciado: v.etiqueta.trim() || undefined,
    tipo: v.tipo,
    seccion: v.seccion_raiz?.etiqueta?.trim() || SIN_SECCION,
    causa: causaDe?.(v.variable) ?? null,
  }));
}

/** La búsqueda no distingue tildes ni mayúsculas y mira el rótulo, el enunciado, la sección y el tipo. */
export function filtrarOpciones(opciones: readonly OpcionDePregunta[], consulta: string): OpcionDePregunta[] {
  const b = normalizarBusqueda(consulta);
  if (!b) return [...opciones];
  return opciones.filter((o) => normalizarBusqueda(`${o.rotulo} ${o.enunciado ?? ""} ${o.seccion ?? ""} ${o.tipo ? NOMBRE_DE_PREGUNTA[o.tipo] : ""}`).includes(b));
}

export type FilaDeLista = { clase: "cabecera"; seccion: string } | { clase: "opcion"; opcion: OpcionDePregunta; indice: number };

/** Filas de la lista: una cabecera cada vez que cambia la sección. `indice` cuenta solo las opciones. */
export function filasDeLista(opciones: readonly OpcionDePregunta[]): FilaDeLista[] {
  const filas: FilaDeLista[] = [];
  let anterior: string | undefined;
  opciones.forEach((opcion, indice) => {
    if (opcion.seccion && opcion.seccion !== anterior) filas.push({ clase: "cabecera", seccion: opcion.seccion });
    anterior = opcion.seccion;
    filas.push({ clase: "opcion", opcion, indice });
  });
  return filas;
}

/** Siguiente opción que se puede elegir desde `desde`, en el sentido `paso`; `desde` si no hay otra. */
export function siguienteElegible(opciones: readonly OpcionDePregunta[], desde: number, paso: 1 | -1): number {
  const n = opciones.length;
  for (let k = 1; k <= n; k += 1) {
    const i = (desde + paso * k + n * k) % n;
    if (!opciones[i]?.causa) return i;
  }
  return desde;
}
