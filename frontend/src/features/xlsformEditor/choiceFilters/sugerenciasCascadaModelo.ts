// Cascadas que el formulario ya trae sin declarar (2026-12-09, profundización de Formularios). Pasa mucho con listas
// de lugares: provincia viene después de departamento y cada código de provincia empieza con el de su departamento
// (0101 con 01), o la lista de provincias ya tiene una columna con el departamento de cada una, pero la pregunta no
// lleva `choice_filter` y el encuestado ve las 196 provincias. La pestaña lo propone y lo arma en un paso.
//
// Solo se propone con evidencia: casi todas las opciones de la hija (90 %) empiezan con un código de la madre, o una
// columna de la lista ya las asigna a la madre (columnaYaLlena, 80 %). La madre es la pregunta de selección única más
// cercana antes de la hija que cumple. Lógica pura.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { BuilderNode, BuilderStructure } from "../types";
import { codigosDeRespuestas, columnaSugerida, columnaYaLlena } from "./cascada";
import { asignarCascadaPorCodigo, escribirIntento } from "./escrituraFiltros";
import { esPreguntaDeSeleccion, opcionesDe, tituloDePregunta, mapaPorNombre } from "./modeloFiltros";

export type SugerenciaCascada = {
  /** Fila de la pregunta hija en survey. */
  fila: number;
  hija: string;
  madre: string;
  tituloHija: string;
  tituloMadre: string;
  lista: string;
  /** Columna de choices: la que ya asigna las opciones o una nueva (`filtro_<madre>`). */
  columna: string;
  /** La columna ya existe con las asignaciones hechas. */
  columnaExistente: boolean;
  /** Opciones de la hija que quedan con su respuesta de la madre. */
  cubiertas: number;
  total: number;
};

const UMBRAL_PREFIJO = 0.9;

function esSeleccionUnica(n: BuilderNode): boolean {
  return esPreguntaDeSeleccion(n) && n.typeInfo.base === "select_one";
}

/** Cuántos códigos de `hijos` empiezan con alguno de `madres` y son más largos que él. */
export function cubiertasPorPrefijo(hijos: readonly string[], madres: readonly string[]): number {
  const ms = [...new Set(madres.filter(Boolean))];
  return hijos.filter((c) => ms.some((m) => c.length > m.length && c.startsWith(m))).length;
}

export function sugerirCascadas(structure: BuilderStructure | null, choices: XlsformEditorSheet): SugerenciaCascada[] {
  if (!structure) return [];
  const porNombre = mapaPorNombre(structure);
  const preguntas = structure.outline.filter((n) => n.kind === "question" && n.name);
  const out: SugerenciaCascada[] = [];
  preguntas.forEach((hija, i) => {
    if (!esSeleccionUnica(hija) || (hija.choiceFilter ?? "").trim()) return;
    const listaHija = hija.typeInfo.listName!;
    const codigosHija = opcionesDe(choices, listaHija).map((o) => o.codigo).filter(Boolean);
    if (codigosHija.length < 2) return;
    for (let j = i - 1; j >= 0; j -= 1) {
      const madre = preguntas[j]!;
      if (!esSeleccionUnica(madre) || madre.typeInfo.listName === listaHija) continue;
      const codigosMadre = opcionesDe(choices, madre.typeInfo.listName!).map((o) => o.codigo).filter(Boolean);
      if (codigosMadre.length < 2 || codigosMadre.length >= codigosHija.length) continue;
      const llena = columnaYaLlena(choices, listaHija, codigosMadre);
      const porPrefijo = cubiertasPorPrefijo(codigosHija, codigosMadre);
      const base = {
        fila: hija.rowIndex, hija: hija.name, madre: madre.name, lista: listaHija, total: codigosHija.length,
        tituloHija: tituloDePregunta(hija, porNombre), tituloMadre: tituloDePregunta(madre, porNombre),
      };
      if (llena) {
        out.push({ ...base, columna: llena.columna, columnaExistente: true, cubiertas: llena.asignadas });
        return;
      }
      if (porPrefijo >= codigosHija.length * UMBRAL_PREFIJO) {
        out.push({ ...base, columna: columnaSugerida(choices, madre.name), columnaExistente: false, cubiertas: porPrefijo });
        return;
      }
    }
  });
  return out;
}

/** Escribe la cascada propuesta: la columna con la respuesta de la madre de cada opción y el `choice_filter`. */
export function aplicarSugerencia(wb: XlsformEditorWorkbook, s: SugerenciaCascada): XlsformEditorWorkbook {
  const conFiltro = escribirIntento(wb, s.fila, s.lista, { forma: "cascada", madre: s.madre, columna: s.columna });
  if (s.columnaExistente) return conFiltro;
  return asignarCascadaPorCodigo(conFiltro, s.lista, s.columna, codigosDeRespuestas(conFiltro, s.madre)).wb;
}
