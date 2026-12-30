// Filtrar respuestas de un gráfico (18-12): el modelo puro detrás del panel. El motor lee `args.filtros` como reglas
// `{ variable, op, value }` que se combinan todas (reporte_filter_helpers.R, `.apply_named_filters`); `in` y `notin`
// aceptan varios códigos unidos por comas, o una lista con `literal: true` si algún código lleva una coma. Antes el panel pedía escribir esos códigos a mano; ahora una pregunta con
// lista se filtra marcando sus respuestas, varias a la vez ("Región es Lima o Cusco").

export type OperadorFiltro = "eq" | "neq" | "gt" | "lt" | "gte" | "lte" | "in" | "notin" | "contains";

/** `literal`: `value` es la lista de códigos y no se parte por comas ("Letras, Artes y Diseño" es un solo código). */
export type ReglaFiltro = { id: string; variable: string; op: OperadorFiltro; value: string | string[]; literal?: true };

/** Cómo se filtra una pregunta: por sus respuestas, por un número o por un texto. */
export type ClaseFiltro = "lista" | "numero" | "texto";

const OPERADORES = new Set<OperadorFiltro>(["eq", "neq", "gt", "lt", "gte", "lte", "in", "notin", "contains"]);

export const OPERADORES_POR_CLASE: Record<ClaseFiltro, { op: OperadorFiltro; rotulo: string }[]> = {
  lista: [
    { op: "in", rotulo: "Es alguna de" },
    { op: "notin", rotulo: "No es ninguna de" },
  ],
  numero: [
    { op: "gte", rotulo: "Mayor o igual que" },
    { op: "lte", rotulo: "Menor o igual que" },
    { op: "gt", rotulo: "Mayor que" },
    { op: "lt", rotulo: "Menor que" },
    { op: "eq", rotulo: "Igual a" },
    { op: "neq", rotulo: "Distinto de" },
  ],
  texto: [
    { op: "contains", rotulo: "Contiene" },
    { op: "eq", rotulo: "Es exactamente" },
    { op: "neq", rotulo: "No es" },
  ],
};

const TIPOS_NUMERO = new Set(["integer", "decimal", "range", "numeric", "numero"]);
/** Tipos que no se filtran por igualdad: una opción múltiple guarda varias respuestas juntas en la misma celda. */
const TIPOS_SIN_FILTRO = new Set(["select_multiple", "geopoint", "geotrace", "geoshape", "image", "audio", "video", "file", "note", "begin_group", "end_group", "begin_repeat", "end_repeat"]);

export function admiteFiltro(tipo: string): boolean {
  return !TIPOS_SIN_FILTRO.has(tipo.trim().toLowerCase());
}

export function claseDeFiltro(tipo: string, conOpciones: boolean): ClaseFiltro {
  const t = tipo.trim().toLowerCase();
  if (conOpciones || t.startsWith("select_one")) return "lista";
  if (TIPOS_NUMERO.has(t)) return "numero";
  return "texto";
}

/** El operador que se conserva al cambiar de pregunta, o el primero de su clase. */
export function operadorPara(clase: ClaseFiltro, actual: OperadorFiltro): OperadorFiltro {
  const ops = OPERADORES_POR_CLASE[clase].map((o) => o.op);
  if (ops.includes(actual)) return actual;
  if (clase === "lista" && actual === "eq") return "in";
  if (clase === "lista" && actual === "neq") return "notin";
  return ops[0];
}

let semilla = 0;
export function nuevaRegla(): ReglaFiltro {
  semilla += 1;
  return { id: `f-${Date.now().toString(36)}-${semilla}`, variable: "", op: "in", value: "" };
}

const texto = (v: unknown): string =>
  Array.isArray(v) ? v.map(texto).filter(Boolean).join(",") : v === null || v === undefined ? "" : String(v).trim();

/**
 * Las reglas guardadas en `args.filtros`, o `fijo` cuando el gráfico lleva el filtro con nombre que pone el plan
 * sugerido a la lámina de un servicio (`{ current_code: "acnur" }`): ese formato lo leen la base del pie y el nombre
 * del servicio, y no se reescribe desde este panel.
 */
export function leerReglas(filtros: unknown): ReglaFiltro[] | { fijo: { variable: string; valores: string[] }[] } {
  if (Array.isArray(filtros)) {
    return filtros
      .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
      .map((r, i) => ({
        id: typeof r.id === "string" && r.id ? r.id : `f-guardada-${i}`,
        variable: typeof r.variable === "string" ? r.variable : "",
        op: typeof r.op === "string" && OPERADORES.has(r.op as OperadorFiltro) ? (r.op as OperadorFiltro) : "eq",
        ...(r.literal === true && Array.isArray(r.value) ? { value: r.value.map(texto).filter(Boolean), literal: true as const } : { value: texto(r.value) }),
      }));
  }
  if (filtros && typeof filtros === "object") {
    const fijo = Object.entries(filtros as Record<string, unknown>)
      .map(([variable, v]) => ({ variable, valores: texto(v).split(",").map((s) => s.trim()).filter(Boolean) }))
      .filter((f) => f.valores.length > 0);
    return { fijo };
  }
  return [];
}

/** Lo que se guarda: las reglas tal cual (las incompletas también, para no perder lo que se está armando), o null. */
export function reglasAGuardar(reglas: readonly ReglaFiltro[]): ReglaFiltro[] | null {
  return reglas.length ? reglas.map((r) => ({ ...r })) : null;
}

export function codigosDe(regla: Pick<ReglaFiltro, "value">): string[] {
  if (Array.isArray(regla.value)) return regla.value;
  return regla.value.split(",").map((s) => s.trim()).filter(Boolean);
}

/** Lo que guarda una regla al elegir respuestas: los códigos unidos por comas o, si alguno lleva una, la lista literal. */
export function valorDeCodigos(codigos: readonly string[]): Pick<ReglaFiltro, "value" | "literal"> {
  return codigos.some((c) => c.includes(",")) ? { value: [...codigos], literal: true } : { value: codigos.join(","), literal: undefined };
}

/** Una regla acota la base sólo con pregunta y valor (el motor salta las incompletas). */
export function reglaCompleta(regla: ReglaFiltro): boolean {
  return !!regla.variable.trim() && codigosDe(regla).length > 0;
}

/** "Lima o Cusco", "Lima, Cusco o Piura": los valores en prosa. */
export function listaEnProsa(valores: readonly string[], conector = "o"): string {
  if (valores.length <= 1) return valores[0] ?? "";
  return `${valores.slice(0, -1).join(", ")} ${conector} ${valores[valores.length - 1]}`;
}

/**
 * La regla en una frase para el resumen del panel y de la tarjeta: "Región: Lima o Cusco", "Región: ni Lima ni
 * Cusco", "Edad: 30 o más". `etiquetaDe` traduce un código a su etiqueta cuando la pregunta tiene lista.
 */
export function fraseDeRegla(regla: ReglaFiltro, pregunta: string, etiquetaDe: (codigo: string) => string = (c) => c): string {
  const vals = codigosDe(regla).map(etiquetaDe);
  const v0 = vals[0] ?? "";
  const cuerpo = (() => {
    switch (regla.op) {
      case "in":
      case "eq":
        return listaEnProsa(vals);
      case "notin":
      case "neq":
        return vals.length > 1 ? `ni ${vals.join(" ni ")}` : `distinto de ${v0}`;
      case "gte": return `${v0} o más`;
      case "lte": return `${v0} o menos`;
      case "gt": return `más de ${v0}`;
      case "lt": return `menos de ${v0}`;
      case "contains": return `contiene "${v0}"`;
    }
  })();
  return `${pregunta}: ${cuerpo}`;
}
