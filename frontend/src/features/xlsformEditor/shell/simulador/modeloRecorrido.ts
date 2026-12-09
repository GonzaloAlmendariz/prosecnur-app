// Recorrido y respuestas de «Probar formulario» (M1, 2026-10-17). A 1440 px la hoja de prueba dejaba dos franjas
// muertas de unos 340 px; ahí van ahora el recorrido por secciones y lo respondido, que es lo que se necesita para
// probar la lógica: en qué sección estoy, cuáles se saltaron y por qué apareció o desapareció una pregunta.

import type { BuilderNode, ChoiceItem } from "../../types";
import { aparienciaFecha } from "./columnasPrueba";

export type SimValue = string | string[];
export type EstadoSeccion = "actual" | "hecha" | "pendiente" | "omitida";

export type SeccionRecorrido = { id: string; titulo: string; estado: EstadoSeccion; respondidas: number; total: number; indiceVisible: number | null };
export type RespuestaDada = { name: string; numero: string; enunciado: string; baseType: string; texto: string };

type Pagina = { id: string; title: string; nodes: BuilderNode[] };

const tieneRespuesta = (v: SimValue | undefined) => (Array.isArray(v) ? v.length > 0 : !!v && v.trim() !== "");

export function seccionesDelRecorrido(
  paginas: readonly Pagina[],
  visibles: readonly { id: string }[],
  actualId: string | null,
  esRespondible: (n: BuilderNode) => boolean,
  esVisible: (n: BuilderNode) => boolean,
  respuestas: Readonly<Record<string, SimValue>>,
): SeccionRecorrido[] {
  const indice = new Map(visibles.map((p, i) => [p.id, i]));
  const posActual = actualId ? indice.get(actualId) ?? -1 : -1;
  return paginas.map((p) => {
    const preguntas = p.nodes.filter((n) => esRespondible(n) && esVisible(n));
    const respondidas = preguntas.filter((n) => tieneRespuesta(respuestas[n.name])).length;
    const i = indice.get(p.id);
    const estado: EstadoSeccion = i === undefined ? "omitida" : p.id === actualId ? "actual" : i < posActual ? "hecha" : "pendiente";
    return { id: p.id, titulo: p.title, estado, respondidas, total: preguntas.length, indiceVisible: i ?? null };
  });
}

/** Una fecha con "Solo el año" se lee como el año y con "Mes y año" como mes/año: se guarda el primer día, pero eso
 *  no es lo que se respondió (recorrido del ejercicio 5, 2026-12-09). */
function fechaComoSePide(n: BuilderNode, v: string): string {
  const a = aparienciaFecha(n);
  if (a === "year") return v.slice(0, 4);
  if (a === "month-year" && /^\d{4}-\d{2}/.test(v)) return `${v.slice(5, 7)}/${v.slice(0, 4)}`;
  return v;
}

/** Lo respondido, en el orden del formulario, con las etiquetas de las opciones en vez de sus códigos. */
export function respuestasDadas(
  paginas: readonly Pagina[],
  respuestas: Readonly<Record<string, SimValue>>,
  opcionesDe: (lista: string) => readonly ChoiceItem[],
  /** Número de la pregunta en el formulario (el de la ficha y el Cuestionario); nunca su código (2026-12-08). */
  numeroDe: (n: BuilderNode) => string = (n) => n.paperNumber || "",
): RespuestaDada[] {
  const out: RespuestaDada[] = [];
  for (const p of paginas) for (const n of p.nodes) {
    const v = respuestas[n.name];
    if (!n.name || !tieneRespuesta(v)) continue;
    const ops = n.typeInfo.listName ? opcionesDe(n.typeInfo.listName) : [];
    const etiqueta = (c: string) => ops.find((o) => o.name === c)?.label || c;
    const texto = Array.isArray(v) ? v.map(etiqueta).join(", ") : ops.length ? etiqueta(v) : fechaComoSePide(n, v);
    out.push({ name: n.name, numero: numeroDe(n), enunciado: n.label || n.name, baseType: n.typeInfo.base, texto });
  }
  return out;
}

export type CalculoDado = { name: string; enunciado: string; texto: string };

/** Ejercicio 12 de la Sesión 1 (2026-12-09): "En Probar, 3 servicios marcados dan 3". El valor de cada cálculo ya se
 *  evalúa para las condiciones; el panel de Respuestas lo muestra con su texto (o su nombre, si no tiene). Solo los que
 *  dan un valor: uno sin datos todavía, o que el simulador no sabe evaluar, no aparece. */
export function calculosDados(nodos: readonly BuilderNode[], valores: Readonly<Record<string, SimValue>>): CalculoDado[] {
  return nodos
    .filter((n) => n.kind === "calculate" && n.name)
    .sort((a, b) => a.rowIndex - b.rowIndex)
    .flatMap((n) => {
      const v = valores[n.name];
      if (typeof v !== "string" || !v.trim() || v === "NaN" || v === "Infinity" || v === "-Infinity") return [];
      return [{ name: n.name, enunciado: n.label || n.name, texto: v }];
    });
}
