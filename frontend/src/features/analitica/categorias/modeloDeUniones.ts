// Lógica pura de "Agrupar opciones" (Analítica › Categorías): la declaración por lista, qué
// opciones quedan libres para una unión nueva y cómo se lee el resultado de la vista. El cálculo
// vive en el motor (api/R/analitica_uniones_opciones.R); aquí solo se arma y se lee.

import type { OtrasRespuestas, UnionDeOpciones, UnionesDeLista, VistaDeUniones } from "../../../api/analiticaUniones";

export const ETIQUETA_OTRAS_RESPUESTAS = "Otras respuestas";
export const UMBRAL_POR_DEFECTO: OtrasRespuestas = { activo: false, umbral: 5, unidad: "porcentaje" };

export const declaracionVacia = (): UnionesDeLista => ({ uniones: [], otras: { ...UMBRAL_POR_DEFECTO } });

/** Una declaración sin nada que hacer no se guarda: la lista vuelve a sus opciones. */
export function estaVacia(d: UnionesDeLista): boolean {
  return d.uniones.length === 0 && !d.otras.activo;
}

/** Coerción defensiva de `uniones_opciones` (configuración guardada o de un proyecto viejo). */
export function coerceUnionesOpciones(raw: unknown): Record<string, UnionesDeLista> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, UnionesDeLista> = {};
  for (const [lista, valor] of Object.entries(raw as Record<string, unknown>)) {
    if (!valor || typeof valor !== "object") continue;
    const v = valor as { uniones?: unknown; otras?: unknown };
    const uniones: UnionDeOpciones[] = (Array.isArray(v.uniones) ? v.uniones : [])
      .map((u) => u as { etiqueta?: unknown; codigos?: unknown })
      .map((u) => ({
        etiqueta: String(u.etiqueta ?? "").trim(),
        codigos: [...new Set((Array.isArray(u.codigos) ? u.codigos : []).map(String).filter(Boolean))],
      }))
      .filter((u) => u.etiqueta && u.codigos.length >= 2);
    const o = (v.otras ?? {}) as Partial<OtrasRespuestas>;
    const umbral = Number(o.umbral);
    const otras: OtrasRespuestas = {
      activo: o.activo === true,
      umbral: Number.isFinite(umbral) && umbral > 0 ? umbral : UMBRAL_POR_DEFECTO.umbral,
      unidad: o.unidad === "casos" ? "casos" : "porcentaje",
    };
    const d = { uniones, otras };
    if (!estaVacia(d)) out[lista] = d;
  }
  return out;
}

/** Códigos que ya están en una unión de la lista. */
export function codigosUnidos(d: UnionesDeLista): Set<string> {
  return new Set(d.uniones.flatMap((u) => u.codigos));
}

/** Las opciones que puede tomar una unión nueva: las que no están en otra, en el orden de la lista. */
export function opcionesLibres(codes: readonly string[], d: UnionesDeLista): string[] {
  const unidos = codigosUnidos(d);
  return codes.filter((c) => !unidos.has(c));
}

/** Por qué no se puede crear la unión todavía, o `null` si se puede. */
export function problemaDeUnion(etiqueta: string, elegidos: readonly string[], d: UnionesDeLista): string | null {
  if (elegidos.length < 2) return "Elige dos opciones o más";
  const nombre = etiqueta.trim();
  if (!nombre) return "Ponle un nombre a la unión";
  if (d.uniones.some((u) => u.etiqueta.toLowerCase() === nombre.toLowerCase())) return `Ya hay una unión llamada "${nombre}"`;
  return null;
}

export function conUnion(d: UnionesDeLista, etiqueta: string, codigos: readonly string[], orden: readonly string[]): UnionesDeLista {
  const ordenados = orden.filter((c) => codigos.includes(c));
  return { ...d, uniones: [...d.uniones, { etiqueta: etiqueta.trim(), codigos: ordenados }] };
}

export function sinUnion(d: UnionesDeLista, indice: number): UnionesDeLista {
  return { ...d, uniones: d.uniones.filter((_, i) => i !== indice) };
}

/** El umbral escrito, acotado: en porcentaje, de 0.1 a 100; en casos, un entero desde 1. */
export function umbralValido(valor: string, unidad: OtrasRespuestas["unidad"]): number | null {
  const n = Number(valor.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (unidad === "porcentaje") {
    const redondeado = Math.round(n * 10) / 10;
    return redondeado < 0.1 || redondeado > 100 ? null : redondeado;
  }
  return Math.max(1, Math.round(n));
}

/** "Bus", "Bus y Combi", "Bus, Combi y Taxi". */
export function enumerar(xs: readonly string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/** El grupo al que va cada código en la primera pregunta de la vista (para marcar las filas de la lista). */
export function grupoDeCadaCodigo(vista: VistaDeUniones | null): Map<string, { etiqueta: string; clase: "union" | "otras" }> {
  const mapa = new Map<string, { etiqueta: string; clase: "union" | "otras" }>();
  const primera = vista?.preguntas[0];
  for (const g of primera?.grupos ?? []) {
    for (const c of g.codigos) mapa.set(c, { etiqueta: g.etiqueta, clase: g.clase });
  }
  return mapa;
}

/** Qué hace "Otras respuestas" en una pregunta de la vista, en una línea. */
export function lecturaDeOtras(
  pregunta: VistaDeUniones["preguntas"][number] | undefined,
  etiquetaDe: (code: string) => string,
  todasBajoElUmbral = false,
): string {
  if (todasBajoElUmbral) return "Todas sus opciones quedan bajo el umbral, así que no se juntan.";
  const otras = pregunta?.grupos.find((g) => g.clase === "otras");
  if (!otras) return "Menos de dos opciones quedan bajo el umbral, así que todas conservan su nombre.";
  const nombres = otras.codigos.map(etiquetaDe);
  const casos = otras.n === 1 ? "1 caso" : `${otras.n} casos`;
  return `Junta ${enumerar(nombres.map((n) => `"${n}"`))} (${casos} de ${pregunta?.base ?? 0}).`;
}
