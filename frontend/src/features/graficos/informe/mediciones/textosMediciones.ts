// Rótulos de Mediciones anteriores.

import type { EstadoComparacion, OrigenMedicion } from "../../../../api/graficosMediciones";

/** Nombre de la medición actual mientras no se escriba otro (el mismo que usa el motor en la lámina). */
export const ROTULO_ACTUAL = "Actual";

export const ROTULO_ESTADO: Readonly<Record<EstadoComparacion, string>> = {
  comparable: "Comparable", sin_verificar: "Sin verificar", revisar: "Por revisar", no_comparable: "No comparable",
};

export const ROTULO_ORIGEN: Readonly<Record<OrigenMedicion, string>> = {
  escrita: "Escrita", pulso: "Leída de otro estudio", sav: "Leída de SPSS", estudio: "Leída de otra base",
};
