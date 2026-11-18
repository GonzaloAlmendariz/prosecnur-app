// itemsOpuestos.ts: lo que "Ítems de sentido opuesto" (tipo `items_opuestos`)
// agrega al conteo previo (`POST /reglas_custom/probar`). Todo es lectura:
// nada guarda. Lo que llega mal formado se descarta, nunca se inventa.
//
// Contrato: la prueba trae `opuestos: { tramo, escalas }` y cada ejemplo
// `opuestos: { extremo: "alto" | "bajo", choca_con: string[] }`.

import { enteroONulo, escalar, numeroONulo, registro, texto } from "./normalizarR";

export type ExtremoDeOpuestos = "alto" | "bajo";

export type EscalaDeOpuestos = { min: number; max: number };

/** Lo que mide el motor en un caso marcado: en qué extremo coinciden y con qué opuestas. */
export type ResumenDeOpuestos = {
  extremo: ExtremoDeOpuestos;
  /** Las opuestas que están en el mismo extremo que la referencia, en el orden del motor. */
  chocaCon: string[];
};

/** Lo que el motor usó para contar: cuántos valores de cada punta y la escala de cada pregunta. */
export type LecturaDeOpuestos = {
  tramo: 1 | 2;
  escalas: Record<string, EscalaDeOpuestos>;
};

/** R manda un vector de largo uno como escalar suelto: se aceptan las dos formas. */
function listaDeTextos(value: unknown): string[] {
  const crudo = Array.isArray(value) ? value : value === null || value === undefined ? [] : [escalar(value)];
  const vistos = new Set<string>();
  for (const x of crudo) {
    const t = texto(x);
    if (t && t !== "NA") vistos.add(t);
  }
  return [...vistos];
}

export function normalizarResumenDeOpuestos(value: unknown): ResumenDeOpuestos | undefined {
  if (value === null || value === undefined) return undefined;
  const r = registro(value);
  const extremo = texto(r.extremo);
  if (extremo !== "alto" && extremo !== "bajo") return undefined;
  // `chocaCon` es la forma ya normalizada: leerla otra vez no la pierde.
  return { extremo, chocaCon: listaDeTextos(r.choca_con ?? r.chocaCon) };
}

export function normalizarEscalasDeOpuestos(value: unknown): Record<string, EscalaDeOpuestos> {
  const out: Record<string, EscalaDeOpuestos> = {};
  for (const [variable, crudo] of Object.entries(registro(value))) {
    const e = registro(crudo);
    const min = numeroONulo(e.min);
    const max = numeroONulo(e.max);
    if (variable && min !== null && max !== null && min < max) out[variable] = { min, max };
  }
  return out;
}

export function normalizarLecturaDeOpuestos(value: unknown): LecturaDeOpuestos | undefined {
  if (value === null || value === undefined) return undefined;
  const r = registro(value);
  const tramo = enteroONulo(r.tramo);
  if (tramo !== 1 && tramo !== 2) return undefined;
  return { tramo, escalas: normalizarEscalasDeOpuestos(r.escalas) };
}
