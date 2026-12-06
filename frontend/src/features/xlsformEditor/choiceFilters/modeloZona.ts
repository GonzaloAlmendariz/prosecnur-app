// Zona "Opciones que se muestran" del rediseño de Filtros de opciones (maqueta aprobada por Gonzalo el 2026-11-19).
// Lógica pura: qué control lleva cada forma de filtro, la línea "según" de la lista, a qué respuestas está asignada
// cada opción de una cascada, cuántas opciones deja ver cada respuesta y los atajos de una pregunta numérica.

import type { XlsformEditorSheet } from "../../../api/multiIntegrado";
import { LECTURA_FILA_ROTA } from "../reglas/motor/filaRota";
import { leerComparacion, type OperadorComparacion } from "./escrituraFiltros";
import { esMarcadasAntes, opcionesVisibles, type AnalisisFiltro, type Entrada, type OpcionLista, type Respuestas } from "./modeloFiltros";

/** Qué se edita junto a cada opción. "ninguno": una expresión escrita a mano, que sólo se lee. */
export type ControlZona = "cascada" | "marcadas" | "numero" | "opcion" | "fijo" | "ninguno";

type Forma = Pick<AnalisisFiltro, "tipo" | "cascada" | "porOpcion" | "fijo" | "expresion">;

export function controlDe(a: Forma): ControlZona {
  if (esMarcadasAntes(a)) return "marcadas";
  if (a.tipo === "cascada" && a.cascada) return "cascada";
  if (a.tipo === "opcion" && a.porOpcion) return "opcion";
  if (a.tipo === "fijo" && a.fijo) return "fijo";
  if (leerComparacion(a.expresion)) return "numero";
  return "ninguno";
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** "Lima", "Lima y Cusco", "Lima, Cusco y Piura". */
export function enumerar(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

const etiquetaDe = (a: Pick<AnalisisFiltro, "entradas">, nombre: string) => a.entradas.find((e) => e.nombre === nombre)?.etiqueta ?? nombre;

/** De qué depende el filtro, en una línea y sin vocabulario del motor. */
export function segunDe(a: Forma & Pick<AnalisisFiltro, "entradas" | "diagnosticos">): string {
  if (a.diagnosticos.some((d) => d.clase === "rota")) return LECTURA_FILA_ROTA;
  switch (controlDe(a)) {
    case "marcadas": return `Lo marcado en ${etiquetaDe(a, a.cascada!.madre)}`;
    case "cascada": return `Según la respuesta a ${etiquetaDe(a, a.cascada!.madre)}`;
    case "numero": return `Según el número de ${etiquetaDe(a, leerComparacion(a.expresion)!.pregunta)}`;
    case "opcion": {
      const preguntas = [...new Set(a.porOpcion!.terminos.map((t) => t.pregunta))];
      return preguntas.length === 1 ? `Según ${etiquetaDe(a, preguntas[0]!)}` : `Según ${preguntas.length} preguntas`;
    }
    case "fijo": return "Siempre las mismas opciones";
    default:
      if (a.entradas.length === 1) return `Según ${a.entradas[0]!.etiqueta}`;
      return a.entradas.length ? `Según ${a.entradas.length} preguntas` : "Condición escrita a mano";
  }
}

/** Respuestas de la pregunta anterior a las que está asignada una opción de una cascada (lo que dice su celda). */
export function valoresAsignados(a: Pick<AnalisisFiltro, "cascada">, choices: XlsformEditorSheet, o: OpcionLista): string[] {
  const c = a.cascada;
  const i = c ? choices.columns.indexOf(c.columna) : -1;
  if (!c || i < 0) return [];
  const out = new Set<string>();
  for (const f of o.filas) {
    const celda = (choices.rows[f]?.[i] ?? "").trim();
    for (const v of c.forma === "incluye" ? celda.split(/\s+/) : [celda]) if (v) out.add(v);
  }
  return [...out];
}

/**
 * Lo que se lee junto a una opción de una cascada cuando no aparece con la respuesta elegida: con qué otras
 * respuestas aparece, que no tiene ninguna, o que su celda nombra un código que la pregunta anterior no tiene.
 */
export function notaCascada(a: Pick<AnalisisFiltro, "cascada">, choices: XlsformEditorSheet, o: OpcionLista, foco: string | null, madre: Entrada | undefined): string {
  if (a.cascada?.siempre.includes(o.codigo)) return "";
  const vs = valoresAsignados(a, choices, o);
  if (!vs.length) return "sin respuesta asignada";
  const otras = vs.filter((v) => v !== foco);
  if (!otras.length) return "";
  const etiqueta = (v: string) => madre?.respuestas?.find((r) => r.codigo === v)?.etiqueta;
  const conocidas = madre?.respuestas ? otras.filter((v) => etiqueta(v)) : otras;
  if (!conocidas.length) return `asignada a ${enumerar(otras.map((v) => `"${v}"`))}, que no es una respuesta`;
  return `con ${enumerar(conocidas.map((v) => etiqueta(v) ?? v))}`;
}

const TOPE_EVALUACIONES = 200_000;

/** Cuántas opciones deja ver cada respuesta de la pregunta anterior; null si no se puede calcular o sería muy caro. */
export function cuentaPorRespuesta(a: AnalisisFiltro, choices: XlsformEditorSheet, madre: Entrada, respuestas: Respuestas): Map<string, number> | null {
  if (!madre.respuestas?.length) return null;
  // Una cascada se cuenta leyendo la columna una vez, sin evaluar el filtro por cada respuesta: así una lista de
  // distritos con cientos de provincias también tiene conteos (B4, 2026-12-06).
  const c = a.cascada;
  if (c && c.madre === madre.nombre && c.columna !== "name" && choices.columns.includes(c.columna)) {
    const out = new Map<string, number>(madre.respuestas.map((r) => [r.codigo, 0]));
    for (const o of a.opciones) {
      if (c.siempre.includes(o.codigo)) { out.forEach((n, k) => out.set(k, n + 1)); continue; }
      for (const v of valoresAsignados(a, choices, o)) if (out.has(v)) out.set(v, out.get(v)! + 1);
    }
    return out;
  }
  if (!a.evaluable) return null;
  if (madre.respuestas.length * Math.max(a.opciones.length, 1) > TOPE_EVALUACIONES) return null;
  const out = new Map<string, number>();
  for (const r of madre.respuestas) {
    const v = opcionesVisibles(a, choices, { ...respuestas, [madre.nombre]: madre.multiple ? [r.codigo] : r.codigo });
    if (v === null) return null;
    out.set(r.codigo, v.length);
  }
  return out;
}

/** Rótulo de la columna del número de cada opción, según cómo se compara con la respuesta. */
export const ROTULO_NUMERO: Record<OperadorComparacion, string> = {
  "<=": "Aparece desde",
  "<": "Aparece con más de",
  ">=": "Aparece hasta",
  ">": "Aparece con menos de",
};

/** El número de una opción en la columna con que se compara ("" si no lo tiene). */
export function numeroDeOpcion(choices: XlsformEditorSheet, lista: string, columna: string, codigo: string): string {
  const iL = choices.columns.indexOf("list_name");
  const iN = choices.columns.indexOf("name");
  const iC = choices.columns.indexOf(columna);
  if (iL < 0 || iN < 0 || iC < 0) return "";
  const fila = choices.rows.find((r) => (r[iL] ?? "").trim() === lista && (r[iN] ?? "").trim() === codigo);
  return (fila?.[iC] ?? "").trim();
}

/** Valores para probar una pregunta numérica: el umbral de cada opción y el anterior al más bajo, ordenados. */
export function atajosNumero(a: Pick<AnalisisFiltro, "lista" | "opciones">, choices: XlsformEditorSheet, columna: string): number[] {
  const umbrales = [...new Set(a.opciones
    .map((o) => numeroDeOpcion(choices, a.lista, columna, o.codigo))
    .filter((s) => s !== "")
    .map(Number)
    .filter((n) => Number.isFinite(n)))]
    .sort((x, y) => x - y);
  if (!umbrales.length) return [];
  const previo = umbrales[0]! - 1;
  return [...(previo >= 0 ? [previo] : []), ...umbrales].slice(0, 6);
}

/** ¿Hay alguna respuesta dada en las preguntas de las que depende el filtro? */
export function algunaRespuesta(a: Pick<AnalisisFiltro, "entradas">, respuestas: Respuestas): boolean {
  return a.entradas.some((e) => {
    const v = respuestas[e.nombre];
    return Array.isArray(v) ? v.length > 0 : v != null && v.trim() !== "";
  });
}

export const textoCuenta = (n: number) => (n === 0 ? "sin opciones" : plural(n, "opción", "opciones"));
