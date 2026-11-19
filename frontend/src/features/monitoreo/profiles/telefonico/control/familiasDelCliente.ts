/**
 * Familia de cada status de la hoja según el vocabulario que declaró el
 * proyecto (`operational_model.state_rules`), con el mismo emparejamiento que
 * el motor (`monitoreo_status_reglas.R`: clave sin acentos, sin signos).
 *
 * Familias del lenguaje común: Efectiva, Parcial, Rechazo, Reintentable y
 * Terminal. Lo que la regla deja seguir en cola (`pending`, `non_effective`)
 * es Reintentable, igual que la cola de insistencia; lo que cierra
 * (`stop_contact`, `excluded`) es Terminal. Un status sin regla se ubica por su
 * nombre y lleva la marca «sin regla»: el cliente lo escribió y nadie lo ha
 * declarado todavía.
 */

import type { MonitoreoStateRule } from "../../../../../api/client";

export type FamiliaDelCliente = "efectiva" | "parcial" | "rechazo" | "reintentable" | "terminal" | "sin-llamar";

export const FAMILIAS_DEL_CLIENTE: ReadonlyArray<{ id: FamiliaDelCliente; etiqueta: string }> = [
  { id: "efectiva", etiqueta: "Efectiva" },
  { id: "parcial", etiqueta: "Parcial" },
  { id: "rechazo", etiqueta: "Rechazo" },
  { id: "reintentable", etiqueta: "Reintentable" },
  { id: "terminal", etiqueta: "Terminal" },
  { id: "sin-llamar", etiqueta: "Sin llamar" },
];

export function claveDeStatus(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Status que el motor cuenta como "no barrido" (`no_barrido_mask` en `monitoreo_telefonico.R`): el caso no se
 * llamó. "Sin status" es la celda vacía de la hoja; antes caía en Reintentable y en los llamados por fecha
 * (ACNUR EDP, 19 nov 2026: 522 casos sin llamar contados como llamados "sin fecha").
 */
export function esStatusSinLlamar(clave: string): boolean {
  return clave === "no barrido" || clave === "nobarrido" || clave === "sin status" || clave.includes("por barrer");
}

function familiaDeRegla(regla: MonitoreoStateRule): FamiliaDelCliente | null {
  // «Cierra el contacto» vuelve terminal lo que cierra sin ser efectiva (el
  // rechazo de Medios de Vida se rotula Terminal a propósito). Una efectiva que
  // también cierra sigue siendo efectiva: con Efectivo marcado «cierra»,
  // Barrido contaba 0 efectivas en la hoja y 360 terminales (RMS ficticio).
  if (regla.stop_contact && regla.final_state !== "complete") return "terminal";
  switch (regla.final_state) {
    case "complete": return "efectiva";
    case "partial": return "parcial";
    case "refusal": return "rechazo";
    case "pending":
    case "non_effective": return "reintentable";
    case "excluded": return "terminal";
    default: return null;
  }
}

/** Ubicación por nombre cuando no hay regla; se marca «sin regla». */
function familiaPorNombre(clave: string): FamiliaDelCliente {
  if (esStatusSinLlamar(clave)) return "sin-llamar";
  if (/(^| )(no|sin) (efectiv|benefici|elegib)/.test(clave)) return "terminal";
  if (clave.includes("efectiv") || clave.includes("complet")) return "efectiva";
  if (clave.includes("parcial")) return "parcial";
  if (clave.includes("rechaz")) return "rechazo";
  if (/(no existe|incorrect|suspendid|equivocad|fuera de servicio|fallecid)/.test(clave)) return "terminal";
  return "reintentable";
}

export type ClasificacionDeStatus = {
  familia: FamiliaDelCliente;
  conRegla: boolean;
  /**
   * La regla del proyecto lo pone en otra familia que la que sugiere su
   * nombre (en Medios de Vida «Rechazo» cierra y es Terminal). No es un error:
   * se rotula para que no lo parezca.
   */
  porRegla: boolean;
};

const ETIQUETA_DE_FAMILIA: Record<FamiliaDelCliente, string> = {
  efectiva: "Efectiva",
  parcial: "Parcial",
  rechazo: "Rechazo",
  reintentable: "Reintentable",
  terminal: "Terminal",
  "sin-llamar": "Sin llamar",
};

/** «Terminal por su regla»: la familia declarada, dicha junto al status. */
export function rotuloDeRegla(familia: FamiliaDelCliente) {
  return `${ETIQUETA_DE_FAMILIA[familia]} por su regla`;
}

export function clasificadorDeStatus(reglas: readonly MonitoreoStateRule[]) {
  const porClave = new Map<string, FamiliaDelCliente>();
  [...reglas]
    .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999))
    .forEach((regla) => {
      const familia = familiaDeRegla(regla);
      if (!familia) return;
      (regla.outcome_values ?? []).forEach((valor) => {
        const clave = claveDeStatus(valor);
        if (clave && !porClave.has(clave)) porClave.set(clave, familia);
      });
    });
  return (status: string): ClasificacionDeStatus => {
    const clave = claveDeStatus(status);
    if (esStatusSinLlamar(clave)) return { familia: "sin-llamar", conRegla: true, porRegla: false };
    const declarada = porClave.get(clave);
    const porNombre = familiaPorNombre(clave);
    // Sólo cuenta como «por regla» cuando el nombre la ubicaba en una familia de
    // nombre propio (rechazo, parcial, efectiva) y la regla dice otra cosa.
    const nombreClaro = porNombre === "rechazo" || porNombre === "parcial" || porNombre === "efectiva";
    return declarada
      ? { familia: declarada, conRegla: true, porRegla: nombreClaro && declarada !== porNombre }
      : { familia: porNombre, conRegla: false, porRegla: false };
  };
}
