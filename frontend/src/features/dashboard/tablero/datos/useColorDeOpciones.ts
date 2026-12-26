/**
 * Color de cada opción en Datos: el mismo que tendrá en sus gráficos (`bloques/colorDeOpcion.ts`), con los colores
 * guardados de la base que se ve. Una pregunta sin lista devuelve `null` y la tira usa el tono de la posición.
 */

import { useCallback } from "react";
import { colorDeOpcion } from "../bloques/colorDeOpcion";
import type { Tablero } from "../modelo/tipos";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDeLaVista } from "../estado/useBases";

export function useColorDeOpciones(tablero: Tablero): (variable: string, codigo: string | null) => string | null {
  const { base_datos: base, paletas } = useCapasVigentes(tablero);
  const listas = useBasesDeLaVista(tablero).listas?.[base];
  return useCallback((variable: string, codigo: string | null) => colorDeOpcion({ listas, paletas }, variable, codigo), [listas, paletas]);
}
