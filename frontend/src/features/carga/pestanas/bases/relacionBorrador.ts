// El borrador de la relación entre las bases (C-06): en el panel se elige y
// se aplica con "Aplicar" del pie. Mientras no se aplica, la elección vive
// aquí y no se escribe en el estudio. Lo fijado por el estudio (modo o
// estrategia bloqueados) no lo cambia el borrador.

import type { CargaTopologyIntent, CargaTopologyResolution } from "../../CargaTopologyModel";
import type { MultiBaseStrategy } from "../../store";

function estrategiaDe(intencion: CargaTopologyIntent): MultiBaseStrategy | null {
  return intencion === "separate" || intencion === "integrated" || intencion === "independent" ? intencion : null;
}

/** La resolución que se muestra con el borrador encima; sin borrador, la del estudio. */
export function resolucionConBorrador(
  resolucion: CargaTopologyResolution,
  borrador: CargaTopologyIntent,
): CargaTopologyResolution {
  if (borrador === null) return resolucion;
  const mode = resolucion.modeLocked ? resolucion.mode : borrador === "single" ? "single" : "multi";
  const strategy = mode !== "multi" ? null : resolucion.strategyLocked ? resolucion.strategy : estrategiaDe(borrador);
  return { ...resolucion, mode, strategy };
}

/** La intención vigente: lo que el estudio resolvió y, si no resolvió nada, lo elegido antes. */
export function intencionVigente(resolucion: CargaTopologyResolution, intencion: CargaTopologyIntent): CargaTopologyIntent {
  if (resolucion.strategy) return resolucion.strategy;
  if (resolucion.mode === "single") return "single";
  if (resolucion.mode === "multi") return estrategiaDe(intencion) ?? "multi";
  return intencion;
}

/** Hay algo que aplicar: un borrador distinto de lo vigente. */
export function hayCambioPorAplicar(
  resolucion: CargaTopologyResolution,
  intencion: CargaTopologyIntent,
  borrador: CargaTopologyIntent,
): boolean {
  return borrador !== null && borrador !== intencionVigente(resolucion, intencion);
}
