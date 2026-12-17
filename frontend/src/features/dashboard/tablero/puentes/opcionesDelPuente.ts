/**
 * Lo que ofrece el puente de Diseño hacia Recorridos (integración sin fusión, 2026-12-17). Diseño ya no lleva en su
 * barra "Grabar escena" ni "Presentar": las dos son acciones de Recorridos sobre la vista del tablero y salen de una
 * sola puerta, "Recorridos", junto con los recorridos que se pueden abrir.
 *
 * Archivo puro: lo prueba `opcionesDelPuente.test.ts`.
 */

import type { Recorrido, Tablero } from "../modelo/tipos";
import type { DondePresentar } from "../recorridos/presentarDesdeDiseno";

/** "1 escena", "8 escenas". */
export function textoDeEscenas(n: number): string {
  return `${n} ${n === 1 ? "escena" : "escenas"}`;
}

/** El nombre que se lee de un recorrido, también sin nombre. */
export function nombreDeRecorrido(r: Pick<Recorrido, "nombre">): string {
  return r.nombre.trim() || "Recorrido sin nombre";
}

/** "Grabar esta vista como escena", "Grabar este bloque como escena" o "Grabar estos 2 bloques como escena". */
export function textoDeGrabar(bloques: number): string {
  const que = bloques > 1 ? `estos ${bloques} bloques` : bloques === 1 ? "este bloque" : "esta vista";
  return `Grabar ${que} como escena`;
}

/** "Presentar Resumen ejecutivo" o "Presentar Resumen ejecutivo desde la escena 3"; sin escenas, la causa. */
export function textoDePresentar(t: Pick<Tablero, "recorridos">, donde: DondePresentar | null): { texto: string; causa?: string } {
  const r = donde ? t.recorridos.find((x) => x.id === donde.recorrido) : undefined;
  if (!donde || !r) return { texto: "Presentar", causa: "Todavía no hay escenas que presentar" };
  const numero = r.pasos.findIndex((p) => p.id === donde.escena) + 1;
  return { texto: donde.porBloque || numero > 1 ? `Presentar ${nombreDeRecorrido(r)} desde la escena ${numero}` : `Presentar ${nombreDeRecorrido(r)}` };
}

/** Los recorridos que se abren desde el puente, en el orden del documento, con su número de escenas. */
export function recorridosParaAbrir(t: Pick<Tablero, "recorridos">): { id: string; texto: string }[] {
  return t.recorridos.map((r) => ({ id: r.id, texto: `${nombreDeRecorrido(r)} (${textoDeEscenas(r.pasos.length)})` }));
}
