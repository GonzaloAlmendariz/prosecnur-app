/**
 * Un solo estado de guardado en la barra del tablero (auditoría del editor, E17). Antes la barra decía "Cambios
 * aplicados" (el tablero ya estaba en la sesión) mientras la ficha del proyecto decía "sin guardar" (el archivo
 * .pulso todavía no tenía el cambio): dos frases con sentidos distintos a la vez. Ahora la barra dice lo mismo que la
 * ficha del proyecto: "Guardado" solo cuando el archivo tiene todo y "Sin guardar" mientras falte algo, incluido un
 * cambio del tablero que todavía va camino de la sesión. Guardar el proyecto espera ese cambio
 * (`registerPendingFlush` en `TableroModulo`), así que no hay un tercer estado que el usuario deba distinguir.
 *
 * Los dos estados que piden algo al usuario se quedan: el conflicto con otra ventana y el error al escribir, con su
 * aviso debajo de la barra.
 *
 * Puro: lo prueba `estadoDeGuardado.test.ts`.
 */

import type { EstadoDeGuardado } from "../estado/useTableroStore";

export type ClaveDelEstado = "guardado" | "sin-guardar" | "conflicto" | "error";

export type EstadoEnLaBarra = { clave: ClaveDelEstado; texto: string };

export const TEXTO_DEL_ESTADO: Readonly<Record<ClaveDelEstado, string>> = {
  guardado: "Guardado",
  // Dice dónde falta guardar: el tablero se guarda con el proyecto, no aparte (mapa de módulos, 2026-12-10).
  "sin-guardar": "Sin guardar en el proyecto",
  conflicto: "El tablero cambió",
  error: "No se pudo guardar",
};

/**
 * El estado que dice la barra. `proyectoSinGuardar`: la ficha del proyecto dice "sin guardar", o el tablero cambió
 * después del último guardado del proyecto y la ficha todavía no se enteró. `null`: no hay proyecto que mirar (una
 * prueba o una vista suelta); entonces solo cuenta el tablero.
 */
export function estadoEnLaBarra(tablero: EstadoDeGuardado, proyectoSinGuardar: boolean | null): EstadoEnLaBarra {
  const clave: ClaveDelEstado =
    tablero === "conflicto" || tablero === "error"
      ? tablero
      : tablero === "pendiente" || tablero === "guardando" || proyectoSinGuardar
        ? "sin-guardar"
        : "guardado";
  return { clave, texto: TEXTO_DEL_ESTADO[clave] };
}
