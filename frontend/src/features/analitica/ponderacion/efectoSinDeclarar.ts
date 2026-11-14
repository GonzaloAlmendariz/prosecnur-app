// "Efecto de ponderar" con la ponderación activada y nada que aplicar.
//
// Recién activada, sin peso base ni variables de ajuste, el panel esperaba la
// vista previa del motor y mostraba el esqueleto de las cuatro cifras mientras
// tanto (H21 de la segunda pasada): una espera que solo podía terminar en "sin
// efecto". Con la config sola ya se sabe; el motor responde lo mismo
// (`rake_applied` y `design_applied` en falso). No se calcula ningún peso aquí.

import { origenPesoBase } from "../ponderacionConfigModel";
import type { PonderacionConfig } from "../store";
import { variablesQueAjustan } from "./cifrasDePonderacion";
import { pesoBaseDeclarado } from "./pasosDelRecorrido";

/** Activada para calcular pesos, sin peso base declarado ni variables de ajuste con metas. */
export function efectoSinDeclarar(pond: PonderacionConfig): boolean {
  if (!pond.enabled || pond.modo === "columna") return false;
  if (variablesQueAjustan(pond) > 0) return false;
  const conPesoBase = origenPesoBase(pond) !== "ninguno" && pesoBaseDeclarado(pond);
  return !conPesoBase;
}
