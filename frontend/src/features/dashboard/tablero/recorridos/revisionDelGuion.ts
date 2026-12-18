/**
 * La revisión del guion del recorrido abierto (`modelo/buenasPracticas.ts`), para el armado: se recalcula cuando cambia
 * el tablero o el recorrido, con las listas y las etiquetas de la fuente para revisar los colores. `aplicarArreglo`
 * pasa el arreglo por `editarDocumento`, así deja un paso de deshacer y entra al guardado.
 */

import { useMemo } from "react";

import { editarDocumento } from "../datos/editarDocumento";
import { revisarGuion, type ArregloDeGuion, type AvisoDeGuion } from "../modelo/buenasPracticas";
import { useArmado } from "./armado";

export function useRevisionDelGuion(): AvisoDeGuion[] {
  const { tablero, recorrido, fuente } = useArmado();
  return useMemo(() => revisarGuion(tablero, recorrido, { listas: fuente.listas, categorias: fuente.categorias }), [tablero, recorrido, fuente.listas, fuente.categorias]);
}

export function aplicarArreglo(arreglo: ArregloDeGuion): void {
  editarDocumento(arreglo.aplicar);
}
