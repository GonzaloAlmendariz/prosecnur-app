// Carga › Variables (C-13 de la segunda pasada): las columnas fuera del
// formulario que no traen ningún dato. Una columna vacía no pide decisión: por
// defecto queda fuera de "Por incorporar" y de "Incorporar las N", con el
// interruptor "Dejar fuera las vacías" para verlas y elegirlas a mano.

import type { BaseVariables } from "../../../../api/baseVariables";
import { formatoConteo } from "../../../../lib/formatoNumero";
import type { FilaDeVariable, GrupoConFilas } from "./variablesModel";

/** Una columna de la base sin ningún caso con dato. Una calculada sin cuenta (`null`) no es vacía. */
export function esColumnaVacia(f: Pick<FilaDeVariable, "origen" | "conDato">): boolean {
  return f.origen === "columna" && f.conDato === 0;
}

export type GruposSinVacias = {
  grupos: GrupoConFilas[];
  /** Columnas por incorporar vacías, se vean o no. */
  vacias: number;
  /** Las que el filtro deja fuera de la tabla. */
  fuera: number;
};

/**
 * Los grupos con las columnas por incorporar vacías fuera si `dejarFuera`. El
 * grupo "Por incorporar" se conserva aunque quede sin filas: su cabecera lleva
 * el interruptor y dice por qué no hay nada que incorporar.
 */
export function gruposSinVacias(grupos: readonly GrupoConFilas[], dejarFuera: boolean): GruposSinVacias {
  const pendientes = grupos.find((g) => g.grupo === "pendientes");
  const vacias = pendientes ? pendientes.filas.filter(esColumnaVacia).length : 0;
  if (!dejarFuera || vacias === 0) return { grupos: [...grupos], vacias, fuera: 0 };
  return {
    grupos: grupos.map((g) => (g.grupo === "pendientes" ? { ...g, filas: g.filas.filter((f) => !esColumnaVacia(f)) } : g)),
    vacias,
    fuera: vacias,
  };
}

/** Columnas por incorporar con al menos un dato: las que piden decisión. */
export function porIncorporarConDatos(datos: Pick<BaseVariables, "extras">): number {
  return datos.extras.filter((c) => !c.declarada && c.n_validos > 0).length;
}

/** "Las 22 columnas por incorporar no tienen datos." */
export function textoTodasVacias(n: number): string {
  return n === 1
    ? "La columna por incorporar no tiene datos."
    : `Las ${formatoConteo(n)} columnas por incorporar no tienen datos.`;
}
