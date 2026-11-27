/**
 * Matriz de cuadrantes (variante `cuadrantes` de la dispersión, `modelo/varianteDeBloque.ts`): dónde cortan las líneas
 * de cada eje y cómo se rotula cada cuadrante.
 *
 * El corte de un eje es el total del estudio en ese eje si R lo publicó (la comparación con el total del bloque); si no,
 * la mediana de los puntos del gráfico. La mediana no se escribe como cifra: es la referencia que reparte los puntos en
 * dos mitades, y el pie del bloque dice cuál se usó.
 *
 * Archivo puro.
 */

export type LugarDeCuadrante = "arriba-derecha" | "arriba-izquierda" | "abajo-izquierda" | "abajo-derecha";

export const ROTULOS_DE_CUADRANTE: readonly { lugar: LugarDeCuadrante; rotulo: string }[] = [
  { lugar: "arriba-derecha", rotulo: "Alto en los dos" },
  { lugar: "arriba-izquierda", rotulo: "Alto solo en el vertical" },
  { lugar: "abajo-izquierda", rotulo: "Bajo en los dos" },
  { lugar: "abajo-derecha", rotulo: "Alto solo en el horizontal" },
];

export function mediana(valores: readonly number[]): number | null {
  const v = valores.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export type CorteDeCuadrantes = { x: number; y: number; origen: "total" | "mediana" };

/** El corte de los dos ejes; `null` si no hay puntos. */
export function corteDeCuadrantes(puntos: readonly { x: number; y: number }[], totalX: number | null, totalY: number | null): CorteDeCuadrantes | null {
  const x = totalX ?? mediana(puntos.map((p) => p.x));
  const y = totalY ?? mediana(puntos.map((p) => p.y));
  if (x === null || y === null) return null;
  return { x, y, origen: totalX !== null && totalY !== null ? "total" : "mediana" };
}

/** La línea del pie que dice por dónde pasan los cortes. */
export function notaDeCuadrantes(c: CorteDeCuadrantes): string {
  return c.origen === "total" ? "Las líneas de corte pasan por el total del estudio" : "Las líneas de corte pasan por la mediana de los puntos";
}
