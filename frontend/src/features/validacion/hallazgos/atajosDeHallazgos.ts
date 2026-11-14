// Atajos de teclado de la mesa de Hallazgos (V-04 de la segunda pasada de
// Procesamiento). J y K recorren la cola en el orden en que se ve; las cifras
// del 1 al 9 eligen el tratamiento de esa posición. Guardar sigue siendo
// Cmd/Ctrl + Enter (useHallazgos). Sin modificadores y nunca mientras se
// escribe en un campo: una J en el motivo es una letra, no un salto.

import type { ClaseDeHallazgo } from "../../../api/validacionAuditoria";
import { vistaDeCola, type ElementoDeCola, type PestanaDeCola } from "./modeloHallazgos";

export type AtajoDeHallazgos =
  | { tipo: "siguiente" }
  | { tipo: "anterior" }
  | { tipo: "tratamiento"; indice: number };

/** La tecla pulsada, sus modificadores y si el foco está en un campo. */
export type TeclaPulsada = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  /** El foco está en un campo de texto, una lista desplegable o algo editable. */
  escribiendo: boolean;
};

/** Qué atajo corresponde a la tecla; `null` si ninguno. */
export function atajoDeTecla(tecla: TeclaPulsada): AtajoDeHallazgos | null {
  if (tecla.metaKey || tecla.ctrlKey || tecla.altKey || tecla.escribiendo) return null;
  const k = tecla.key;
  if (k === "j" || k === "J") return { tipo: "siguiente" };
  if (k === "k" || k === "K") return { tipo: "anterior" };
  if (/^[1-9]$/.test(k)) return { tipo: "tratamiento", indice: Number(k) - 1 };
  return null;
}

/** El elemento enfocado recibe texto: los atajos de una letra no aplican. */
export function estaEscribiendo(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const tipo = (el.getAttribute("type") ?? "text").toLowerCase();
    return !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file"].includes(tipo);
  }
  if ((el as HTMLElement).isContentEditable) return true;
  const rol = el.getAttribute("role");
  return rol === "textbox" || rol === "combobox" || rol === "searchbox" || rol === "listbox";
}

/** Los ids de la cola en el orden en que se ven, con la pestaña y el filtro de clase. */
export function ordenDeLaCola(
  elementos: readonly ElementoDeCola[],
  pestana: PestanaDeCola,
  clase: ClaseDeHallazgo | null,
): string[] {
  return vistaDeCola(elementos, pestana, clase).grupos.flatMap((g) => g.elementos.map((e) => e.id));
}

/**
 * El vecino del hallazgo abierto en la cola: el siguiente (paso 1) o el
 * anterior (paso -1). En los bordes se queda donde está; si el abierto no está
 * en la lista (otra pestaña o filtro), J abre el primero y K el último.
 */
export function vecinoEnLaCola(orden: readonly string[], actual: string | null, paso: 1 | -1): string | null {
  if (orden.length === 0) return null;
  const i = actual ? orden.indexOf(actual) : -1;
  if (i < 0) return paso === 1 ? orden[0] : orden[orden.length - 1];
  const j = Math.min(orden.length - 1, Math.max(0, i + paso));
  return j === i ? null : orden[j];
}

/** El tratamiento que elige una cifra: el de esa posición si existe y se puede elegir. */
export function tratamientoDeCifra<T extends { deshabilitada?: string }>(opciones: readonly T[], indice: number): T | null {
  const o = opciones[indice];
  return o && !o.deshabilitada ? o : null;
}

/** El avance de la cola: decididos sobre el total de hallazgos. */
export function avanceDeLaCola(elementos: readonly ElementoDeCola[]): { decididos: number; total: number } {
  return { decididos: elementos.filter((e) => !e.pendiente).length, total: elementos.length };
}

/**
 * Una cifra pulsada mientras se leen los casos del hallazgo (H11 de la QA de
 * la segunda pasada): no se pierde en silencio, espera a que la Decisión esté
 * a la vista y se aplica a ese hallazgo. Cambiar de hallazgo la descarta.
 */
export type TratamientoEnEspera = { hallazgo: string; indice: number };

/** El tratamiento que espera, si sigue siendo del hallazgo abierto y existe. */
export function tratamientoQueEspera<T extends { deshabilitada?: string }>(
  espera: TratamientoEnEspera | null,
  hallazgo: string | null,
  opciones: readonly T[],
): T | null {
  if (!espera || !hallazgo || espera.hallazgo !== hallazgo) return null;
  return tratamientoDeCifra(opciones, espera.indice);
}

/** La línea de la Decisión mientras la cifra espera. */
export function lineaDeEspera(indice: number): string {
  return `Se elegirá el tratamiento ${indice + 1} al cargar los casos.`;
}
