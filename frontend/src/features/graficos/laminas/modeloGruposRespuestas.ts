// Grupos de respuestas de los gráficos por público y por opción (`grupos`: lista de { rotulo, codigos }). El analista
// nombra los grupos y dice a cuál va cada respuesta: una respuesta está en un grupo o en ninguno. Un grupo sin nombre o
// sin respuestas queda en la tarjeta con su aviso y no se guarda, porque el motor lo rechazaría.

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

/**
 * La pregunta de frecuencia de la que se leen las respuestas: la primera elegida o, sin elegir, la primera cuyo nombre
 * es el de la pregunta más el código de una opción, como las busca el motor.
 */
export function preguntaDeFrecuencia(
  args: Readonly<Record<string, unknown>>, variables: readonly { name: string; source: string; tipo: string }[], baseActiva: string | null,
): string {
  const elegida = Array.isArray(args.frecuencias) ? args.frecuencias[0] : args.frecuencias;
  if (typeof elegida === "string" && elegida.trim()) return elegida.trim();
  const ref = typeof args.var === "string" ? args.var : "";
  if (!ref) return "";
  const base = ref.includes("$") ? ref.slice(0, ref.indexOf("$")) : baseActiva;
  const nombre = ref.slice(ref.indexOf("$") + 1);
  const v = variables.find((x) => (!base || x.source === base) && x.name.startsWith(`${nombre}_`) && x.tipo.trim().toLowerCase().startsWith("select_one"));
  return v ? (ref.includes("$") ? `${v.source}$${v.name}` : v.name) : "";
}
