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

/**
 * La intención vigente: lo que el estudio resolvió y, si no resolvió nada, lo
 * elegido antes. Sin nada elegido rige una base, como dice la franja
 * (`textoDeRelacion`): el panel la trae marcada.
 */
export function intencionVigente(resolucion: CargaTopologyResolution, intencion: CargaTopologyIntent): CargaTopologyIntent {
  if (resolucion.strategy) return resolucion.strategy;
  if (resolucion.mode === "single") return "single";
  if (resolucion.mode === "multi") return estrategiaDe(intencion) ?? "multi";
  return intencion ?? "single";
}

/**
 * Hay algo que aplicar: un borrador distinto de lo vigente. "Varias bases" sin
 * elegir cómo se relacionan no es una decisión todavía: no se aplica.
 */
export function hayCambioPorAplicar(
  resolucion: CargaTopologyResolution,
  intencion: CargaTopologyIntent,
  borrador: CargaTopologyIntent,
): boolean {
  return borrador !== null && borrador !== "multi" && borrador !== intencionVigente(resolucion, intencion);
}

/** Lo que hace "Aplicar": nada, escribir la relación o preparar el estudio para varias bases. */
export type AccionDeAplicar =
  | { tipo: "ninguna" }
  | { tipo: "relacion"; intencion: CargaTopologyIntent }
  | { tipo: "preparar"; estrategia: MultiBaseStrategy };

/**
 * Una relación de varias bases sobre un estudio que todavía no está preparado
 * para ellas se aplica preparándolo en el mismo paso (antes pedía "Aplicar" y
 * después "Activar varias bases"). Si una preparación anterior quedó a medias
 * (`porActivar`), "Aplicar" sin borrador la reintenta.
 */
export function accionDeAplicar({
  resolucion,
  intencion,
  borrador,
  preparado,
  porActivar,
  estrategiaPorActivar,
}: {
  resolucion: CargaTopologyResolution;
  intencion: CargaTopologyIntent;
  borrador: CargaTopologyIntent;
  /** El estudio ya está preparado para varias bases. */
  preparado: boolean;
  porActivar: boolean;
  estrategiaPorActivar: MultiBaseStrategy | null;
}): AccionDeAplicar {
  if (hayCambioPorAplicar(resolucion, intencion, borrador)) {
    const estrategia = estrategiaDe(borrador);
    return estrategia && !preparado ? { tipo: "preparar", estrategia } : { tipo: "relacion", intencion: borrador };
  }
  if (porActivar && !preparado && estrategiaPorActivar && (borrador === null || borrador === estrategiaPorActivar)) {
    return { tipo: "preparar", estrategia: estrategiaPorActivar };
  }
  return { tipo: "ninguna" };
}
