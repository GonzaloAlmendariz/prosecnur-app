// Entrega › Formulario final, sin React: qué lleva el XLSForm de la versión que
// se analiza, contado desde la lectura de Variables (`/api/analitica/data-review`).
// Cuenta las preguntas del formulario que tienen columna en la base: las columnas
// 0 y 1 de una múltiple son de su pregunta, y una columna sin tipo es de la base,
// no del formulario. Las notas y los grupos no tienen columna y no entran.
//
// Falta del motor (H19): qué preguntas recodificó la codificación. Sin ese dato
// la vista no las cuenta ni las resalta.

import type { DataReviewVariable } from "../../../api/analitica";
import type { TipoDePregunta } from "../../../components/procesamiento/FichaPregunta";
import { tipoDeVariable } from "../datos/modeloDeVariables";

export type TipoEnElFormulario = { nombre: string; tono: TipoDePregunta | null; preguntas: number };

export type ResumenDelFormulario = {
  preguntas: number;
  /**
   * Listas de opciones distintas entre las preguntas de opción (dos preguntas con
   * los mismos códigos y etiquetas comparten lista) y cuántas opciones suman.
   */
  listas: number;
  opciones: number;
  /** De más a menos preguntas; a igual cantidad, por nombre. */
  porTipo: TipoEnElFormulario[];
};

export function resumenDelFormulario(variables: readonly DataReviewVariable[]): ResumenDelFormulario {
  const tipos = new Map<string, TipoEnElFormulario>();
  let preguntas = 0;
  const listas = new Map<string, number>();
  for (const v of variables) {
    if (v.dummy_parent) continue;
    const tipo = tipoDeVariable(v);
    if (tipo.nombre === "De la base" || tipo.nombre === "Opción de múltiple") continue;
    preguntas += 1;
    if ((tipo.tono === "unica" || tipo.tono === "multiple") && (v.opciones?.length ?? 0) > 0) {
      const firma = v.opciones.map((o) => `${o.code}\u0000${o.label ?? ""}`).join("\u0001");
      listas.set(firma, v.opciones.length);
    }
    const previo = tipos.get(tipo.nombre);
    if (previo) previo.preguntas += 1;
    else tipos.set(tipo.nombre, { nombre: tipo.nombre, tono: tipo.tono, preguntas: 1 });
  }
  const porTipo = Array.from(tipos.values()).sort((a, b) => b.preguntas - a.preguntas || a.nombre.localeCompare(b.nombre, "es"));
  const opciones = Array.from(listas.values()).reduce((suma, n) => suma + n, 0);
  return { preguntas, listas: listas.size, opciones, porTipo };
}
