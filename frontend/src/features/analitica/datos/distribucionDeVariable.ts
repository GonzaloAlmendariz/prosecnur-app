// El inspector de Analítica › Variables: su título y la distribución de la
// variable elegida. Todo sale de `/api/analitica/data-review`; aquí no se
// recalcula ninguna cifra del motor, solo se ordena y se divide.
//
// Base del porcentaje: los casos con dato de la variable (`n_non_missing`), la
// misma base de la columna "Con dato". El motor cuenta cada opción sobre esos
// casos; en una múltiple un caso puede marcar varias, así que los porcentajes
// suman más de 100 y se dice.

import type { DataReviewVariable } from "../../../api/analitica";
import { textoPlano } from "../../../lib/textoPlano";
import { tipoDeVariable } from "./modeloDeVariables";

/** El título del inspector: la etiqueta de la variable y, debajo, su código. */
export function tituloDelInspector(nombre: string, etiqueta: string): { titulo: string; codigo: string | null } {
  const limpia = textoPlano(etiqueta).trim();
  if (!limpia || limpia === nombre) return { titulo: nombre, codigo: null };
  return { titulo: limpia, codigo: nombre };
}

export type CategoriaFrecuente = {
  code: string;
  etiqueta: string;
  casos: number;
  /** Porcentaje sobre `base`, de 0 a 100. */
  porcentaje: number;
};

export type DistribucionDeVariable =
  /** La variable no trae opciones con conteo (texto, numérica, fecha): el motor no publica su distribución. */
  | { tipo: "sin-opciones" }
  /** Tiene opciones pero ningún caso con dato: no hay porcentaje que dar. */
  | { tipo: "sin-casos" }
  | {
    tipo: "lista";
    categorias: CategoriaFrecuente[];
    /** Casos con dato de la variable: la base de cada porcentaje. */
    base: number;
    /** Opciones con al menos un caso que no entran en las primeras. */
    restantes: number;
    /** Una múltiple: un caso puede marcar varias opciones. */
    multiple: boolean;
  };

export const CATEGORIAS_DEL_INSPECTOR = 5;

/**
 * Las categorías más frecuentes con su porcentaje sobre los casos con dato.
 * Empates por código, para que el orden no dependa del que trae el motor.
 */
export function distribucionDeVariable(
  variable: Pick<DataReviewVariable, "opciones" | "n_non_missing" | "tipo_xlsform" | "dummy_parent">,
  etiquetaDeOpcion: (code: string) => string,
  cuantas = CATEGORIAS_DEL_INSPECTOR,
): DistribucionDeVariable {
  if (variable.opciones.length === 0) return { tipo: "sin-opciones" };
  const base = Math.max(0, variable.n_non_missing ?? 0);
  if (base === 0) return { tipo: "sin-casos" };
  const conCasos = variable.opciones
    .filter((o) => (o.count ?? 0) > 0)
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code, "es", { numeric: true }));
  if (conCasos.length === 0) return { tipo: "sin-casos" };
  const categorias = conCasos.slice(0, cuantas).map((o) => ({
    code: o.code,
    etiqueta: textoPlano(etiquetaDeOpcion(o.code)).trim() || o.code,
    casos: o.count,
    porcentaje: (o.count / base) * 100,
  }));
  return {
    tipo: "lista",
    categorias,
    base,
    restantes: conCasos.length - categorias.length,
    multiple: tipoDeVariable(variable).nombre === "Múltiple",
  };
}

/** "52.6 %": un decimal, punto decimal (es-PE). */
export function formatoPorcentaje(porcentaje: number): string {
  return `${porcentaje.toFixed(1)} %`;
}
