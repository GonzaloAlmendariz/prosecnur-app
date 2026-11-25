/**
 * "Presentar" desde Diseño (auditoría del editor, K1 y sección Dirección: "Presentar también en Diseño, desde la
 * escena del bloque seleccionado"). Dónde empieza la presentación:
 *
 * 1. Si un bloque elegido está en alguna escena, en la primera escena que lo muestra: primero en el recorrido abierto
 *    por última vez y, si ahí no está, en el primero que lo tenga.
 * 2. Si no, en el recorrido abierto por última vez (o el primero con escenas), desde la escena que se vio por última
 *    vez en él, como "Presentar" en Recorridos.
 * 3. Sin escenas en ningún recorrido no hay nada que presentar.
 *
 * La presentación es la de Recorridos (`?panel=presentar` con la escena en `foco`). Puro: lo prueba
 * `presentarDesdeDiseno.test.ts`.
 */

import { PANEL_PRESENTAR_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { searchConPanel } from "../../../../lib/navegacion/paneles";
import type { Paso, Recorrido, Tablero } from "../modelo/tipos";

export type DondePresentar = { recorrido: string; escena: string; porBloque: boolean };

/** ¿La escena muestra el bloque? Por su encuadre o, en un paso sin escena leída, por su foco. */
export function escenaMuestra(p: Paso, bloque: string): boolean {
  if (p.escena) return p.escena.encuadre.bloques.some((e) => e.bloque === bloque);
  return p.foco === bloque || p.foco_b === bloque;
}

export function dondePresentar(
  t: Pick<Tablero, "recorridos">,
  bloques: readonly string[],
  ultimoRecorrido: string | null,
  ultimaEscena: Readonly<Record<string, string>>,
): DondePresentar | null {
  const conEscenas = t.recorridos.filter((r) => r.pasos.length > 0);
  if (!conEscenas.length) return null;
  const ultimo = conEscenas.find((r) => r.id === ultimoRecorrido) ?? null;
  const orden: Recorrido[] = ultimo ? [ultimo, ...conEscenas.filter((r) => r !== ultimo)] : conEscenas;
  for (const r of orden) {
    const p = r.pasos.find((x) => bloques.some((b) => escenaMuestra(x, b)));
    if (p) return { recorrido: r.id, escena: p.id, porBloque: true };
  }
  const r = ultimo ?? conEscenas[0];
  const vista = r.pasos.find((p) => p.id === ultimaEscena[r.id]) ?? r.pasos[0];
  return { recorrido: r.id, escena: vista.id, porBloque: false };
}

/** La dirección de Armar con la escena abierta. */
export function direccionDeLaEscena(d: Pick<DondePresentar, "recorrido" | "escena">): string {
  return `/tablero${conNivel(conNivel(conNivel("", "seccion", "recorridos"), "pestana", d.recorrido), "foco", d.escena)}`;
}

/** La dirección que abre la presentación. */
export function direccionParaPresentar(d: Pick<DondePresentar, "recorrido" | "escena">): string {
  let q = conNivel("", "seccion", "recorridos");
  q = conNivel(q, "pestana", d.recorrido);
  q = conNivel(q, "foco", d.escena);
  return `/tablero${searchConPanel(q, PANEL_PRESENTAR_RECORRIDO)}`;
}
