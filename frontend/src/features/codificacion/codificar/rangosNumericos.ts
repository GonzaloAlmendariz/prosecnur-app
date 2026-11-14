// Codificar una pregunta numérica: cada código es un rango ("De 18 a 24", "65 o más", "17 o menos"). Puro.
//
// El orden de los rangos es el de precedencia: si dos cubren el mismo valor, el valor va al de más arriba
// (lo mismo que hace el motor al aplicar). El avance usa la definición de toda la sección
// (`avanceDeCodificacion`): respuestas son casos y textos distintos son los valores distintos.

import type { Grupo, ReglaInteger, RespuestaUnica } from "../../../api/codificacion";
import type { AvanceDeCodificacion } from "../avanceDeCodificacion";

export type TipoDeRango = ReglaInteger["tipo"];

export const RANGO_VACIO: ReglaInteger = { tipo: "between", min: null, max: null };

/** Los tres tipos de rango, como se leen en el selector. */
export const TIPOS_DE_RANGO: readonly { value: TipoDeRango; label: string }[] = [
  { value: "between", label: "Entre dos valores" },
  { value: "gte", label: "Desde un valor" },
  { value: "lte", label: "Hasta un valor" },
];

/** La regla vacía de cada tipo: al cambiar de tipo los valores se vuelven a escribir. */
export function reglaVaciaDe(tipo: TipoDeRango): ReglaInteger {
  if (tipo === "gte") return { tipo: "gte", value: null };
  if (tipo === "lte") return { tipo: "lte", value: null };
  return { ...RANGO_VACIO };
}

/** Un rango sin todos sus valores no cubre nada: no hay límite implícito. */
export function rangoIncompleto(regla: ReglaInteger): boolean {
  if (regla.tipo === "between") return regla.min == null || regla.max == null;
  return regla.value == null;
}

function cubre(regla: ReglaInteger, n: number): boolean {
  if (regla.tipo === "between") return regla.min != null && regla.max != null && n >= regla.min && n <= regla.max;
  if (regla.tipo === "gte") return regla.value != null && n >= regla.value;
  return regla.value != null && n <= regla.value;
}

/** Los valores (`texto_normalizado`) que cubre una regla. Un valor que no es número no cae en ningún rango. */
export function valoresDeLaRegla(regla: ReglaInteger | undefined, respuestas: readonly RespuestaUnica[]): Set<string> {
  const valores = new Set<string>();
  if (!regla || rangoIncompleto(regla)) return valores;
  for (const r of respuestas) {
    const n = Number(r.texto_normalizado);
    if (r.texto_normalizado.trim() !== "" && Number.isFinite(n) && cubre(regla, n)) valores.add(r.texto_normalizado);
  }
  return valores;
}

/** Los grupos guardados antes con `range` o `values` pasan a las formas de hoy; sin id, se les da uno. */
export function migrarRegla(g: Grupo, indice = 0): Grupo {
  const grupo = g.id ? g : { ...g, id: `legacy_${indice}_${g.codigo || "sin_codigo"}` };
  const r: unknown = grupo.regla;
  if (!r || typeof r !== "object") return grupo;
  const viejo = r as { tipo?: string; min?: number | null; max?: number | null };
  if (viejo.tipo === "range") {
    const min = viejo.min ?? null;
    const max = viejo.max ?? null;
    let regla: ReglaInteger;
    if (min != null && max != null) regla = { tipo: "between", min, max };
    else if (min != null) regla = { tipo: "gte", value: min };
    else if (max != null) regla = { tipo: "lte", value: max };
    else regla = { ...RANGO_VACIO };
    return { ...grupo, regla };
  }
  if (viejo.tipo === "values") return { ...grupo, regla: { ...RANGO_VACIO } };
  return grupo;
}

export type CoberturaDeRangos = {
  /** Valores distintos y casos de la pregunta. */
  valores: number;
  casos: number;
  /** Valores distintos y casos que caen en algún rango. */
  valoresCubiertos: number;
  casosCubiertos: number;
  /** Valores que caen en más de un rango (cuenta el de más arriba). */
  enVarios: number;
  /** Valores que no caen en ningún rango, en el orden de la base. */
  sinRango: RespuestaUnica[];
};

export function coberturaDeRangos(grupos: readonly Grupo[], respuestas: readonly RespuestaUnica[]): CoberturaDeRangos {
  const veces = new Map<string, number>();
  for (const g of grupos) for (const v of valoresDeLaRegla(g.regla, respuestas)) veces.set(v, (veces.get(v) ?? 0) + 1);
  const cobertura: CoberturaDeRangos = { valores: 0, casos: 0, valoresCubiertos: 0, casosCubiertos: 0, enVarios: 0, sinRango: [] };
  for (const r of respuestas) {
    const n = Number.isFinite(r.frecuencia) ? Math.max(0, Math.trunc(r.frecuencia)) : 0;
    const c = veces.get(r.texto_normalizado) ?? 0;
    cobertura.valores += 1;
    cobertura.casos += n;
    if (c > 0) {
      cobertura.valoresCubiertos += 1;
      cobertura.casosCubiertos += n;
    } else cobertura.sinRango.push(r);
    if (c > 1) cobertura.enVarios += 1;
  }
  return cobertura;
}

/** El avance de la pregunta numérica con la definición de toda la sección: casos y valores con código. */
export function avanceDeRangos(grupos: readonly Grupo[], respuestas: readonly RespuestaUnica[]): AvanceDeCodificacion {
  const c = coberturaDeRangos(grupos, respuestas);
  return { casosConCodigo: c.casosCubiertos, casos: c.casos, textosConCodigo: c.valoresCubiertos, textos: c.valores };
}

/** Los grupos como se guardan: cada rango lleva los valores que cubre, para que el motor cuente bien. */
export function gruposParaGuardar(grupos: readonly Grupo[], respuestas: readonly RespuestaUnica[]): Grupo[] {
  return grupos.map((g) => (g.regla ? { ...g, respuestas: Array.from(valoresDeLaRegla(g.regla, respuestas)) } : g));
}

/** El número del código siguiente: uno más que el mayor número en uso. */
export function siguienteCodigoDeRango(grupos: readonly Grupo[]): string {
  const numeros = grupos.map((g) => Number.parseInt(g.codigo, 10)).filter((n) => !Number.isNaN(n));
  return String((numeros.length ? Math.max(...numeros) : 0) + 1);
}

/** Cambia de lugar el rango `id` con su vecino; fuera de los bordes no hace nada. */
export function moverRango(grupos: readonly Grupo[], id: string, hacia: "arriba" | "abajo"): Grupo[] {
  const i = grupos.findIndex((g) => g.id === id);
  const j = hacia === "arriba" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= grupos.length) return [...grupos];
  const lista = [...grupos];
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return lista;
}

/** Lee un número escrito en un campo: vacío es `null`, no cero. */
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim();
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}
