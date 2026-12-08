// El filtro de opciones (`choice_filter`) en "Probar". Lógica pura, sin React.
//
// Dice qué opciones deja ver cada filtro con las respuestas dadas y qué respuestas siguen vigentes: una opción que su
// filtro deja de mostrar deja de estar marcada, como ocurre en la plataforma al cambiar la respuesta de la que depende.
// Vale igual para selección única, selección múltiple y orden (`rank`), con la misma evaluación que la vista previa de
// "Filtros de opciones" (`opcionesVisibles`). Un filtro que esa evaluación no cubre queda fuera: la pregunta sigue
// mostrando toda su lista, nunca se adivina.

import type { XlsformEditorSheet } from "../../../../api/multiIntegrado";
import type { BuilderStructure } from "../../types";
import { esDestinoDeFiltro, filtroParaEvaluar, mapaPorNombre, opcionesVisibles, type FiltroEvaluable } from "../../choiceFilters/modeloFiltros";

/** Respuestas de la prueba por nombre de variable: texto, o lista de códigos en selección múltiple. */
export type ValoresDePrueba = Record<string, string | string[]>;

export type FiltroDePrueba = {
  fila: number;
  nombre: string;
  filtro: FiltroEvaluable;
};

/** Las preguntas cuyo filtro se sabe evaluar, en el orden del formulario. Solo depende del formulario. */
export function filtrosDePrueba(structure: BuilderStructure | null, choices: XlsformEditorSheet): FiltroDePrueba[] {
  if (!structure) return [];
  const porNombre = mapaPorNombre(structure);
  const out: FiltroDePrueba[] = [];
  for (const n of [...structure.outline].sort((a, b) => a.rowIndex - b.rowIndex)) {
    if (!n.name || !n.choiceFilter?.trim() || !esDestinoDeFiltro(n)) continue;
    const filtro = filtroParaEvaluar({ structure, choices }, n.rowIndex, porNombre);
    if (filtro?.evaluable) out.push({ fila: n.rowIndex, nombre: n.name, filtro });
  }
  return out;
}

/**
 * Códigos que cada filtro deja ver con estos valores (respuestas y cálculos), por fila de la pregunta. Una pregunta
 * sin entrada muestra toda su lista: no tiene filtro, o con estos valores no se pudo evaluar.
 */
export function opcionesVisiblesEnPrueba(filtros: readonly FiltroDePrueba[], choices: XlsformEditorSheet, valores: ValoresDePrueba): Map<number, ReadonlySet<string>> {
  const out = new Map<number, ReadonlySet<string>>();
  for (const f of filtros) {
    const visibles = opcionesVisibles(f.filtro, choices, valores);
    if (visibles) out.set(f.fila, new Set(visibles));
  }
  return out;
}

/**
 * Filas cuya pregunta tiene filtro de opciones y Probar no lo aplica con estos valores (una forma que no evalúa, como
 * `starts-with`, o un valor que no puede leer): la pregunta muestra toda su lista y Probar lo avisa, porque el
 * encuestado vería menos opciones.
 */
export function filtrosSinAplicar(structure: BuilderStructure | null, visibles: ReadonlyMap<number, ReadonlySet<string>>): ReadonlySet<number> {
  const out = new Set<number>();
  for (const n of structure?.outline ?? []) {
    if (n.name && n.choiceFilter?.trim() && esDestinoDeFiltro(n) && !visibles.has(n.rowIndex)) out.add(n.rowIndex);
  }
  return out;
}

/** La respuesta sin los códigos que ya no se ven; la misma referencia si no cambia. */
function sinOcultas(dada: string | string[], visibles: ReadonlySet<string>): string | string[] {
  if (Array.isArray(dada)) {
    const quedan = dada.filter((c) => visibles.has(c));
    return quedan.length === dada.length ? dada : quedan;
  }
  // Texto: un código (selección única) o varios en orden separados por espacio (orden).
  const codigos = dada.trim().split(/\s+/).filter(Boolean);
  const quedan = codigos.filter((c) => visibles.has(c));
  return quedan.length === codigos.length ? dada : quedan.join(" ");
}

const RONDAS = 3;

/**
 * Quita de las respuestas las opciones que su filtro ya no muestra. Recorre los filtros en el orden del formulario,
 * así una poda de arriba ya cuenta para el filtro de abajo, y repite si la poda cambió algún cálculo. `calcular` da
 * el valor de cada `calculate` para unas respuestas; al evaluar, el cálculo pisa a la respuesta del mismo nombre, igual
 * que en el resto de la prueba. Devuelve la misma referencia si nada cambia.
 */
export function podarRespuestas(
  filtros: readonly FiltroDePrueba[],
  choices: XlsformEditorSheet,
  respuestas: ValoresDePrueba,
  calcular: (respuestas: ValoresDePrueba) => Record<string, string>,
): ValoresDePrueba {
  if (!filtros.length) return respuestas;
  let actual = respuestas;
  for (let ronda = 0; ronda < RONDAS; ronda += 1) {
    const calculos = calcular(actual);
    const valores: ValoresDePrueba = { ...actual, ...calculos };
    let siguiente = actual;
    for (const f of filtros) {
      const dada = siguiente[f.nombre];
      if (dada == null || (Array.isArray(dada) ? dada.length === 0 : dada.trim() === "")) continue;
      const visibles = opcionesVisibles(f.filtro, choices, valores);
      if (!visibles) continue;
      const podada = sinOcultas(dada, new Set(visibles));
      if (podada === dada) continue;
      if (siguiente === actual) siguiente = { ...actual };
      siguiente[f.nombre] = podada;
      if (!(f.nombre in calculos)) valores[f.nombre] = podada;
    }
    if (siguiente === actual) return actual;
    actual = siguiente;
  }
  return actual;
}
