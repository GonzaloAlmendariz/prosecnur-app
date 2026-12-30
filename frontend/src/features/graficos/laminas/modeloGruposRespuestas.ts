// Grupos de respuestas de los gráficos por público y por opción (`grupos`: lista de { rotulo, codigos }). El analista
// nombra los grupos y dice a cuál va cada respuesta: una respuesta está en un grupo o en ninguno. Un grupo sin nombre o
// sin respuestas queda en la tarjeta con su aviso y no se guarda, porque el motor lo rechazaría.

import { formatoConteo } from "../../../lib/formatoNumero";
import type { VarInfo } from "../../../api/graficos";
import type { FilaParte } from "./argsDatosGrafico";

/** Valor del selector para una respuesta que no está en ningún grupo. */
export const SIN_GRUPO = "sin-grupo";

export type OpcionDeGrupo = { codigo: string; etiqueta: string };

/** El grupo de una respuesta (el primero que la tiene), o `SIN_GRUPO`. */
export function grupoDe(filas: readonly FilaParte[], codigo: string): string {
  return filas.find((f) => f.codigos.includes(codigo))?.clave ?? SIN_GRUPO;
}

/** Pasa una respuesta a un grupo y la quita de los demás. Los códigos del grupo quedan en el orden de la pregunta. */
export function asignar(filas: readonly FilaParte[], codigo: string, clave: string, orden: readonly string[]): FilaParte[] {
  const lugar = (c: string) => { const i = orden.indexOf(c); return i < 0 ? orden.length : i; };
  return filas.map((f) => {
    const sin = f.codigos.filter((c) => c !== codigo);
    return { ...f, codigos: f.clave === clave ? [...sin, codigo].sort((a, b) => lugar(a) - lugar(b)) : sin };
  });
}

/** Lo que dice el selector de un grupo todavía sin nombre. */
export const nombreDeGrupo = (f: Pick<FilaParte, "rotulo">, i: number): string => f.rotulo.trim() || `Grupo ${i + 1}`;

/** Lo que falta para que el grupo salga en el gráfico, o `null`. */
export function avisoGrupoRespuestas(f: Pick<FilaParte, "rotulo" | "codigos">): string | null {
  if (!f.codigos.length) return "Sin respuestas: no sale en el gráfico.";
  return f.rotulo.trim() ? null : "Falta el nombre: no sale en el gráfico.";
}

type PreguntaDeBase = { name: string; source: string; tipo: string; habilitada_por?: VarInfo["habilitada_por"] };

/** Las preguntas de respuesta única que el motor toma del formulario: las que abre cada opción o llevan su código. */
function detalleDelFormulario(ref: string, variables: readonly PreguntaDeBase[], baseActiva: string | null): readonly PreguntaDeBase[] {
  const base = ref.includes("$") ? ref.slice(0, ref.indexOf("$")) : baseActiva, nombre = ref.slice(ref.indexOf("$") + 1);
  const unicas = variables.filter((x) => (!base || x.source === base) && x.tipo.trim().toLowerCase().startsWith("select_one"));
  const abiertas = unicas.filter((x) => x.habilitada_por?.var === nombre && [x.habilitada_por.codigos ?? []].flat().length === 1);
  return abiertas.length ? abiertas : unicas.filter((x) => x.name.startsWith(`${nombre}_`));
}

/** Lo que dice el panel mientras no se elige ninguna: de dónde salen y cuántas son. */
export function avisoDetalle(args: Readonly<Record<string, unknown>>, variables: readonly PreguntaDeBase[], baseActiva: string | null): string | null {
  const elegidas = Array.isArray(args.frecuencias) ? args.frecuencias.length > 0 : !!args.frecuencias;
  if (elegidas || typeof args.var !== "string" || !args.var) return null;
  const n = detalleDelFormulario(args.var, variables, baseActiva).length;
  if (!n) return "El formulario no tiene una pregunta por opción.";
  return `Del formulario: ${formatoConteo(n)} ${n === 1 ? "pregunta que se abre" : "preguntas que se abren"} al marcar una opción.`;
}

/**
 * La pregunta de detalle de la que se leen las respuestas: la primera elegida o, sin elegir, la primera del formulario,
 * como las busca el motor.
 */
export function preguntaDeFrecuencia(
  args: Readonly<Record<string, unknown>>, variables: readonly PreguntaDeBase[], baseActiva: string | null,
): string {
  const elegida = Array.isArray(args.frecuencias) ? args.frecuencias[0] : args.frecuencias;
  if (typeof elegida === "string" && elegida.trim()) return elegida.trim();
  const ref = typeof args.var === "string" ? args.var : "";
  const v = ref ? detalleDelFormulario(ref, variables, baseActiva)[0] : undefined;
  return v ? (ref.includes("$") ? `${v.source}$${v.name}` : v.name) : "";
}
