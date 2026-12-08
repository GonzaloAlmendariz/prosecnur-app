// Modelo del filtro de efectiva del telefónico (Insumos › Llave y filtros): qué preguntas se ofrecen, qué
// valores tiene cada una y cómo se lee cada condición del borrador. Salió de `TelefonicoMonitoreoPage.tsx`
// junto con el editor (8 dic 2026); la lógica del filtro y su contrato con el backend no cambian.

import type { MonitoreoSource, MonitoreoState, MonitoreoVariable } from "../../../../../api/client";
import type { ConteoDeEfectiva } from "../../../../../api/monitoreoEfectivaConteo";
import { pctPerfil } from "../../aulas/kpisDeAulas";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { normalizeSourceMatch } from "../formato";

export type PreguntaDelFiltro = {
  value: string;
  label: string;
  choices: string[];
  support: number;
  type: string;
};

/** Una condición en edición: una pregunta y UN valor ("Consent = Yes"). */
export type CondicionEnBorrador = { variable: string; value: string };

function arreglo<T>(valor: unknown): T[] {
  return Array.isArray(valor) ? (valor as T[]) : [];
}

function valoresUnicos(valores: unknown[]): string[] {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const valor of valores) {
    const rotulo = String(valor ?? "").trim();
    const clave = normalizeSourceMatch(rotulo);
    if (!rotulo || !clave || clave === "sin dato" || clave === "sin actor" || vistos.has(clave)) continue;
    vistos.add(clave);
    out.push(rotulo);
  }
  return out;
}

/** "Consentimiento (consent)" cuando la etiqueta difiere del nombre de la columna. */
export function etiquetaDePregunta(pregunta: PreguntaDelFiltro): string {
  return pregunta.label && pregunta.label !== pregunta.value ? `${pregunta.label} (${pregunta.value})` : pregunta.value;
}

/** Cuánto se parece una pregunta a un filtro de efectiva: 0 es el consentimiento; 10, cualquier otra. */
export function puntajeDePregunta(pregunta: PreguntaDelFiltro): number {
  const pajar = normalizeSourceMatch(`${pregunta.value} ${pregunta.label} ${pregunta.type}`);
  if (pajar.includes("consent")) return 0;
  if (pajar.includes("elegib") || pajar.includes("apto")) return 1;
  if (pajar.includes("filtro") || pajar.includes("screen")) return 2;
  if (pajar.includes("select_one")) return 5;
  return 10;
}

/** El valor que se propone al elegir una pregunta: "Sí" o su equivalente, si existe. */
export function valorPreferido(valores: readonly string[]): string {
  return valores.find((valor) => ["yes", "si", "sí", "1", "true"].includes(normalizeSourceMatch(valor)))
    ?? valores.find((valor) => normalizeSourceMatch(valor).includes("consent"))
    ?? valores[0]
    ?? "";
}

/**
 * Valor de una condición al cambiar de pregunta: si la nueva tiene el mismo valor escrito con otra caja o
 * sin tilde ("No" y "no"), se conserva con la grafía de la nueva; si no lo tiene, va el valor preferido.
 */
export function valorAlCambiarPregunta(valores: readonly string[], actual: string): string {
  const buscado = normalizeSourceMatch(actual);
  if (buscado) {
    const mismo = valores.find((valor) => normalizeSourceMatch(valor) === buscado);
    if (mismo !== undefined) return mismo;
  }
  return valorPreferido(valores);
}

/**
 * Preguntas de la plataforma con valores: el filtro corre sobre sus respuestas y las columnas de las hojas
 * (Origen, Status, Fecha) no existen ahí. En el orden de las columnas, que es el del formulario.
 */
export function preguntasDelFiltro(
  variables: readonly MonitoreoVariable[],
  sourceMetadata: MonitoreoState["source_metadata"] | null | undefined,
  platformSources: readonly MonitoreoSource[],
): PreguntaDelFiltro[] {
  const idsDePlataforma = new Set(platformSources.map((source) => source.id).filter(Boolean));
  const preguntas = new Map<string, PreguntaDelFiltro>();
  const agregar = (input: { value: string; label?: string; choices?: unknown[]; support?: number; type?: string }) => {
    const value = String(input.value ?? "").trim();
    if (!value) return;
    const clave = normalizeSourceMatch(value);
    if (!clave || value.startsWith(".") || clave.startsWith(".") || clave.includes("snapshot") || clave.includes("prosecnur")) return;
    if (value.startsWith("_") || clave.startsWith("dim_") || clave.includes("attachment") || clave.includes("version") || clave.includes("uuid") || clave.includes("submission") || clave.includes("integration")) return;
    const choices = valoresUnicos(arreglo<unknown>(input.choices)).slice(0, 40);
    if (!choices.length) return;
    const previa = preguntas.get(clave);
    const juntas = valoresUnicos([...(previa?.choices ?? []), ...choices]);
    preguntas.set(clave, {
      value: previa?.value ?? value,
      label: String(input.label ?? previa?.label ?? value).trim() || value,
      choices: juntas,
      support: Math.max(previa?.support ?? 0, Number(input.support) || juntas.length),
      type: String(input.type ?? previa?.type ?? "").trim(),
    });
  };

  const porFuente = Object.entries(sourceMetadata?.variables_by_source ?? {})
    .filter(([id]) => !idsDePlataforma.size || idsDePlataforma.has(id));
  const dePlataforma = new Set(porFuente.flatMap(([, stats]) => arreglo<Record<string, unknown>>(stats).map((stat) => normalizeSourceMatch(String(stat.name ?? "")))));
  variables
    .filter((variable) => !dePlataforma.size || dePlataforma.has(normalizeSourceMatch(variable.name)))
    .forEach((variable) => agregar({ value: variable.name, label: variable.label || variable.name, choices: variable.values ?? [], support: variable.n_unique, type: variable.tipo }));
  porFuente.forEach(([, stats]) => {
    arreglo<Record<string, unknown>>(stats).forEach((stat) => {
      agregar({
        value: String(stat.name ?? "").trim(),
        label: String(stat.label ?? stat.name ?? "").trim(),
        choices: arreglo<unknown>(stat.examples),
        support: Number(stat.non_empty ?? stat.total ?? 0),
        type: String(stat.kind ?? ""),
      });
    });
  });
  return Array.from(preguntas.values()).slice(0, 160);
}

export function preguntaDe(preguntas: readonly PreguntaDelFiltro[], variable: string): PreguntaDelFiltro | null {
  const clave = normalizeSourceMatch(variable);
  return preguntas.find((pregunta) => normalizeSourceMatch(pregunta.value) === clave) ?? null;
}

/** Valores elegibles de una pregunta; el guardado va primero si ya no aparece en el corte. */
export function valoresDePregunta(preguntas: readonly PreguntaDelFiltro[], variable: string, actual: string): string[] {
  const valores = preguntaDe(preguntas, variable)?.choices ?? [];
  if (actual && !valores.some((valor) => normalizeSourceMatch(valor) === normalizeSourceMatch(actual))) return [actual, ...valores];
  return valores;
}

/** Hasta tres preguntas candidatas, solo mientras no hay ninguna condición en el borrador. */
export function preguntasCandidatas(preguntas: readonly PreguntaDelFiltro[], hayCondiciones: boolean): PreguntaDelFiltro[] {
  if (hayCondiciones) return [];
  return preguntas
    .filter((pregunta) => puntajeDePregunta(pregunta) <= 2)
    .sort((a, b) => puntajeDePregunta(a) - puntajeDePregunta(b))
    .filter((pregunta, i, todas) => todas.findIndex((otra) => normalizeSourceMatch(otra.value) === normalizeSourceMatch(pregunta.value)) === i)
    .slice(0, 3);
}

export function condicionCompleta(condicion: CondicionEnBorrador): boolean {
  return Boolean(condicion.variable.trim() && condicion.value.trim());
}

/** Posición de la condición entre las completas, que son las únicas que viajan al conteo. */
export function indiceEnElConteo(borrador: readonly CondicionEnBorrador[], indice: number): number {
  return borrador.slice(0, indice).filter(condicionCompleta).length;
}

function claveDeBorrador(borrador: readonly CondicionEnBorrador[]): string {
  return JSON.stringify(borrador.filter(condicionCompleta).map((c) => [normalizeSourceMatch(c.variable), c.value.trim()]));
}

/** El borrador difiere de lo guardado (las filas a medio llenar no cuentan). */
export function hayCambios(borrador: readonly CondicionEnBorrador[], guardado: readonly CondicionEnBorrador[]): boolean {
  return claveDeBorrador(borrador) !== claveDeBorrador(guardado);
}

export function rotuloDeCondiciones(n: number): string {
  if (n <= 0) return "Sin condiciones";
  return n === 1 ? "1 condición" : `${formatoConteo(n)} condiciones`;
}

function porcentaje(parte: number, total: number): string {
  return total > 0 ? pctPerfil((100 * parte) / total) : "";
}

export type ConteoDeFila =
  | { estado: "sin-pregunta" }
  | { estado: "sin-valor" }
  | { estado: "contando" }
  | { estado: "sin-contar" }
  | { estado: "listo"; quedan: number; porcentaje: string; cumplen: number; base: number };

/** Lo que muestra la cifra de una fila: respuestas que quedan con esta condición y las anteriores. */
export function conteoDeFila(
  condicion: CondicionEnBorrador,
  indice: number,
  conteo: ConteoDeEfectiva | null,
  cargando: boolean,
): ConteoDeFila {
  if (!condicion.variable.trim()) return { estado: "sin-pregunta" };
  if (!condicion.value.trim()) return { estado: "sin-valor" };
  const fila = conteo?.criterios[indice];
  if (!conteo || !fila) return cargando ? { estado: "contando" } : { estado: "sin-contar" };
  return { estado: "listo", quedan: fila.quedan, porcentaje: porcentaje(fila.quedan, conteo.base), cumplen: fila.cumplen, base: conteo.base };
}

/** "Quedan 229 de 233 respuestas sin prueba (98.3 %)": el total del filtro, una vez, al pie. */
export function totalDelFiltro(conteo: ConteoDeEfectiva): string {
  if (conteo.base === 0) return "El corte no tiene respuestas de plataforma fuera de las de prueba";
  const sustantivo = conteo.base === 1 ? "respuesta" : "respuestas";
  return `Quedan ${formatoConteo(conteo.efectivas)} de ${formatoConteo(conteo.base)} ${sustantivo} sin prueba (${porcentaje(conteo.efectivas, conteo.base)})`;
}
