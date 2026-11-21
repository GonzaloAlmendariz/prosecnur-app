/**
 * Reglas puras del inspector: qué preguntas lleva un bloque, cuál es su perfil
 * para la galería y cómo se arma una cifra nueva de la fila de cifras.
 *
 * Archivo puro: sin React.
 */

import { DE_VARIAS_PREGUNTAS, medidaPara, perfilDe, type PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, Consulta, ItemDeCifra, Tablero, VariableDeFuente } from "../../modelo/tipos";

export function porNombre(variables: readonly VariableDeFuente[]): Map<string, VariableDeFuente> {
  return new Map(variables.map((v) => [v.variable, v]));
}

/** Perfil del bloque para la galería: el tipo de su primera pregunta y cuántas lleva. `null` sin pregunta conocida. */
export function perfilDelBloque(b: Bloque, fuente: ReadonlyMap<string, VariableDeFuente>, territorio: Tablero["territorio"]): PerfilDePregunta | null {
  const vars = b.consulta?.variables ?? [];
  const primera = vars.length ? fuente.get(vars[0]) : undefined;
  if (!primera || b.tipo === "fila_cifras") return null;
  return perfilDe(primera, territorio?.variable ?? null, vars.length);
}

/** Consulta de partida de un bloque que todavía no tiene pregunta, con la primera que se elige. */
export function consultaConPregunta(b: Bloque, v: VariableDeFuente): Consulta {
  const base: Consulta = b.consulta ?? { medida: "frecuencia", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false };
  return { ...base, medida: medidaPara(b.tipo, v.tipo), variables: [v.variable], cruce: null };
}

/** ¿El bloque lleva varias preguntas? */
export function esDeVarias(b: Bloque): boolean {
  return DE_VARIAS_PREGUNTAS.has(b.tipo);
}

/** Id de una cifra nueva que no repite las del bloque. */
export function idDeItem(items: readonly ItemDeCifra[]): string {
  const usados = new Set(items.map((i) => i.id));
  let n = items.length + 1;
  while (usados.has(`i_${n}`)) n += 1;
  return `i_${n}`;
}

/** Cifra nueva de una fila: "Casos" sin pregunta, la primera opción de una pregunta o el promedio de una numérica. */
export function itemNuevo(items: readonly ItemDeCifra[], v: VariableDeFuente | null): ItemDeCifra {
  const id = idDeItem(items);
  if (!v) return { id, medida: "conteo", variables: [], codigo: null };
  if (v.tipo === "numerica") return { id, medida: "media", variables: [v.variable], codigo: null };
  return { id, medida: v.tipo === "multiple" ? "multiple" : "frecuencia", variables: [v.variable], codigo: v.opciones[0]?.codigo ?? null };
}
