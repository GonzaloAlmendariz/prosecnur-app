// Los públicos que un gráfico compara: las bases de sus preguntas (`base$p3`) o, con una variable de grupo, sus grupos.
// La clave es la que lee el motor en los ajustes por público (`.cgr_por_publico`): el nombre de la base o el código del
// grupo. Módulo puro.

import { nombrePublico } from "../../multiapiladas/temasPublicos";

type Valores = Readonly<Record<string, unknown>>;
export type PublicoComparado = { clave: string; nombre: string };

const refsDe = (vars: unknown): string[] => {
  const crudo = Array.isArray(vars) ? vars : vars && typeof vars === "object" ? Object.values(vars as Valores) : [vars];
  return crudo.flat().filter((r): r is string => typeof r === "string" && r !== "");
};
/** Las preguntas del gráfico y, en las multiapiladas por bloques, las de cada bloque. */
const refsDelGrafico = (args: Valores): string[] => {
  const bloques = Array.isArray(args.bloques) ? (args.bloques as Valores[]) : [];
  return [args, ...bloques].flatMap((b) => [...refsDe(b?.vars), ...refsDe(b?.var)]);
};
const textos = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string" && x.trim() !== "");

/** Las claves de los públicos, en el orden del gráfico y sin repetir. */
export function clavesComparadas(args: Valores): string[] {
  if (typeof args.cruce === "string" && args.cruce) return [...new Set(textos(args.grupos))];
  const bases = refsDelGrafico(args).filter((r) => r.includes("$")).map((r) => r.slice(0, r.indexOf("$")));
  return [...new Set(bases.length ? bases : textos(args.bases))];
}

export const cuantosPublicos = (args: Valores): number => clavesComparadas(args).length;

/** Los públicos con su nombre: el de la base o la etiqueta del grupo (`grupos`: código y etiqueta de la variable). */
export function publicosComparados(args: Valores, grupos: readonly { codigo: string; etiqueta: string }[] = []): PublicoComparado[] {
  const etiqueta = new Map(grupos.map((g) => [g.codigo, g.etiqueta]));
  // Sin grupos guardados el gráfico compara todos los de la variable.
  const claves = clavesComparadas(args);
  return (claves.length || !args.cruce ? claves : grupos.map((g) => g.codigo)).map((clave) => ({ clave, nombre: etiqueta.get(clave) ?? nombrePublico(clave) }));
}

/** Cuántas preguntas o temas compara: los temas con nombre, o las preguntas distintas de la lista. `null` si salen de una regla o de `base$*`. */
export function cuantasPreguntas(args: Valores): number | null {
  const { vars } = args;
  if (vars && typeof vars === "object" && !Array.isArray(vars) && Object.keys(vars).length) return Object.keys(vars).length;
  const refs = refsDelGrafico(args);
  if (refs.some((r) => r.endsWith("$*"))) return null;
  if (args.cruce) return refs.length;
  return new Set(refs.map((r) => r.slice(r.indexOf("$") + 1))).size;
}

/** Un valor por público guardado como objeto; el vacío borra la clave y, sin ninguna, el ajuste (`null`). */
export function conValorDePublico(guardado: unknown, clave: string, valor: string | null): Record<string, string> | null {
  const mapa = valoresPorPublico(guardado);
  if (valor?.trim()) mapa[clave] = valor; else delete mapa[clave];
  return Object.keys(mapa).length ? mapa : null;
}

export function valoresPorPublico(guardado: unknown): Record<string, string> {
  if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) return {};
  return Object.fromEntries(Object.entries(guardado).filter((e): e is [string, string] => typeof e[1] === "string"));
}

export type SeccionDeFilas = { desde: number; texto: string };

/** Los títulos entre filas, en orden de fila. */
export function seccionesDe(guardado: unknown): SeccionDeFilas[] {
  if (!Array.isArray(guardado)) return [];
  return guardado
    .map((s) => ({ desde: Number((s as SeccionDeFilas)?.desde), texto: String((s as SeccionDeFilas)?.texto ?? "") }))
    .filter((s) => Number.isInteger(s.desde) && s.desde >= 1)
    .sort((a, b) => a.desde - b.desde);
}

/** La primera fila sin título; `null` si todas lo tienen. */
export function filaLibre(secciones: readonly SeccionDeFilas[], filas: number): number | null {
  for (let i = 1; i <= filas; i += 1) if (!secciones.some((s) => s.desde === i)) return i;
  return null;
}
