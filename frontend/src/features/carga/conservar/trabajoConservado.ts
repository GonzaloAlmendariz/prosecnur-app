import { create } from "zustand";
import type { EfectoDelUniverso, TrabajoConservado } from "../../../api/cargaTrabajo";
import { formatoConteoDe } from "../../../lib/formatoNumero";

/** Lo que pasó con Validación en el último cambio de archivos de la base única. */
export const useTrabajoConservado = create<{
  trabajo: TrabajoConservado | null;
  guardar: (trabajo: TrabajoConservado | null) => void;
}>((set) => ({ trabajo: null, guardar: (trabajo) => set({ trabajo }) }));

const decisiones = (n: number) => formatoConteoDe(n, "decisión", "decisiones");

/** Las frases del aviso; vacío si no hay nada que decir. */
export function frasesDelTrabajo(t: TrabajoConservado): string[] {
  const frases: string[] = [];
  const quedan = [
    t.reglas_propias > 0 ? formatoConteoDe(t.reglas_propias, "regla propia", "reglas propias") : "",
    t.decisiones_en_lista > 0 ? `${decisiones(t.decisiones_en_lista)} de limpieza` : "",
  ].filter(Boolean);
  if (quedan.length) frases.push(`Validación conserva ${quedan.join(" y ")}.`);
  if (t.decisiones_al_auditar > 0) {
    frases.push(`${decisiones(t.decisiones_al_auditar)} de limpieza ${t.decisiones_al_auditar === 1 ? "vuelve" : "vuelven"} a la lista al auditar, si su regla sigue en el formulario.`);
  }
  if (t.decisiones_retiradas > 0) {
    frases.push(`${decisiones(t.decisiones_retiradas)} de limpieza ${t.decisiones_retiradas === 1 ? "se retiró" : "se retiraron"}: identificaban sus casos por número de fila y esa fila puede ser otro caso.`);
  }
  if (frases.length) frases.push("Hay que auditar otra vez.");
  return frases;
}

export type FilaDeEfecto = { id: string; rotulo: string; conserva: string; cambia: string };

/** La tabla que se muestra antes de aplicar el universo. */
export function filasDelEfecto(e: EfectoDelUniverso): FilaDeEfecto[] {
  const filas: FilaDeEfecto[] = [];
  if (e.reglas_propias > 0) {
    filas.push({ id: "reglas", rotulo: "Reglas propias", conserva: String(e.reglas_propias), cambia: "0" });
  }
  if (e.decisiones > 0) {
    filas.push({
      id: "decisiones",
      rotulo: "Decisiones de limpieza",
      conserva: String(e.decisiones_en_lista),
      cambia: String(e.decisiones_retiradas),
    });
  }
  return filas;
}

/** Lo que hay que rehacer después de aplicar el universo. */
export function rehacerTrasElUniverso(e: EfectoDelUniverso): string {
  const pasos = ["auditar", e.base_cerrada ? "cerrar la limpieza" : "", e.codificacion_aplicada ? "aplicar la codificación" : ""].filter(Boolean);
  const lista = pasos.length > 1 ? `${pasos.slice(0, -1).join(", ")} y ${pasos[pasos.length - 1]}` : pasos[0];
  return `Después hay que ${lista} otra vez.`;
}
