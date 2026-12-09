/**
 * Columnas que se leen, con lo que encontró la última lectura (decisión de
 * Gonzalo del 9 dic 2026: "Aviso y mapeo editable").
 *
 * Junta las filas que el contrato espera (`columnasQueSeLeen`) con lo que el
 * motor informa por fuente (`/api/monitoreo/fuentes/columnas`): la columna que
 * se lee por cada dato del barrido y del universo, si la eligió alguien o la
 * encontró el nombre, y si estaba en la última lectura. Esos datos se pueden
 * elegir a mano. La llave, el código de la encuesta y el consentimiento se
 * declaran en otras pestañas, y las variables de cuota vienen del corte.
 */

import type { ColumnasDeFuente } from "../../../../../api/monitoreoMapeoColumnas";
import type { ColumnaQueSeLee } from "./fuentesModel";

export type EstadoDeColumna =
  /** El dato se busca por nombre y la lectura lo trajo. */
  | "encontrada"
  /** Alguien eligió la columna y la lectura la trajo. */
  | "elegida"
  /** La última lectura no trajo la columna (ni por nombre ni la elegida). */
  | "falta"
  /** La fuente aún no se lee: no hay con qué comparar. */
  | "sin-leer"
  /** Se declara en otra pestaña o la trae el corte. */
  | "declarada";

export type FilaDeColumna = ColumnaQueSeLee & {
  estado: EstadoDeColumna;
  /** Fuente que se mapea; vacía si el dato no se elige aquí. */
  sourceId: string;
  /** Columnas que trajo la última lectura, para elegir. */
  opciones: string[];
  /** Dónde se declara, cuando no es aquí. */
  dondeSeDeclara: string;
};

const DECLARADA_EN: Readonly<Record<string, string>> = {
  llave: "Llave y filtros",
  codpulso: "Llave y filtros",
  consentimiento: "Filtro de efectiva",
};

function fuenteDelDato(fuentes: readonly ColumnasDeFuente[], pieza: string, dato: string) {
  const roles = pieza === "Barrido" ? ["barrido"] : pieza === "Universo" ? ["universo", "barrido"] : ["respuestas"];
  for (const rol of roles) {
    const fuente = fuentes.find((item) => item.role === rol && item.datos.some((d) => d.dato === dato));
    if (fuente) return fuente;
  }
  return null;
}

export function filasDeColumnas(esperadas: readonly ColumnaQueSeLee[], fuentes: readonly ColumnasDeFuente[]): FilaDeColumna[] {
  return esperadas.map((fila) => {
    const dato = fila.dato.toLowerCase();
    const base: FilaDeColumna = { ...fila, estado: "declarada", sourceId: "", opciones: [], dondeSeDeclara: DECLARADA_EN[dato] ?? "" };
    if (base.dondeSeDeclara || dato.startsWith("cuota:") || fila.pieza === "Universo y barrido") return base;
    const fuente = fuenteDelDato(fuentes, fila.pieza, dato);
    const informe = fuente?.datos.find((d) => d.dato === dato);
    if (!fuente || !informe) return fila.declarada ? base : { ...base, estado: "sin-leer" };
    const estado: EstadoDeColumna = !fuente.leida ? "sin-leer" : !informe.encontrada ? "falta" : informe.elegida ? "elegida" : "encontrada";
    return {
      ...base,
      columna: informe.columna || fila.columna,
      declarada: informe.elegida,
      estado,
      sourceId: informe.mapeable ? fuente.sourceId : "",
      opciones: informe.mapeable ? fuente.columnas : [],
    };
  });
}

/** "La última lectura no trajo Responsable ni Status del barrido." */
export function avisoDeColumnasQueFaltan(filas: readonly FilaDeColumna[]): string {
  const faltan = filas.filter((fila) => fila.estado === "falta");
  if (!faltan.length) return "";
  const nombres = faltan.map((fila) => `${fila.rotulo} (${fila.pieza.toLowerCase()})`);
  const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} ni ${nombres[nombres.length - 1]}`;
  return `La última lectura no trajo ${lista}. Elige su columna en la tabla: mientras falte, esa cifra sale vacía.`;
}
