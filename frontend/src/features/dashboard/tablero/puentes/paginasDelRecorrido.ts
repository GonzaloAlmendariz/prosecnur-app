/**
 * De qué páginas del tablero toma sus bloques una escena o un recorrido (integración sin fusión, 2026-12-17). La
 * portada de Recorridos lo dice en cada tarjeta, y la puerta "Tablero" abre la página de la escena. Una escena sin
 * encuadre (portada, separador, texto) no muestra ninguna página.
 *
 * Archivo puro: lo prueba `paginasDelRecorrido.test.ts`.
 */

import { buscarBloque } from "../modelo/maquetas";
import type { Pagina, Paso, Recorrido, Tablero } from "../modelo/tipos";

/** La página que encuadra la escena, o `null` si no encuadra ninguna. */
export function paginaDeLaEscena(t: Pick<Tablero, "paginas">, p: Paso): Pagina | null {
  // Una escena de clase (portada, separador, cierre, texto) no encuadra páginas, aunque guarde una: como en su panel.
  if (p.escena && p.escena.clase !== null) return null;
  const e = p.escena?.encuadre;
  if (e) {
    const porId = e.pagina ? t.paginas.find((x) => x.id === e.pagina) : undefined;
    if (porId) return porId;
    for (const id of [e.principal, ...e.bloques.map((b) => b.bloque)]) {
      const hallado = buscarBloque(t, id);
      if (hallado) return hallado.pagina;
    }
    return null;
  }
  return buscarBloque(t, p.foco)?.pagina ?? t.paginas.find((x) => x.id === p.pagina) ?? null;
}

/** Los nombres de las páginas que muestra el recorrido, sin repetir y en el orden en que aparecen. */
export function paginasDelRecorrido(t: Pick<Tablero, "paginas">, r: Pick<Recorrido, "pasos">): string[] {
  const vistas: Pagina[] = [];
  for (const p of r.pasos) {
    const pagina = paginaDeLaEscena(t, p);
    if (pagina && !vistas.includes(pagina)) vistas.push(pagina);
  }
  return vistas.map((x) => x.nombre.trim() || "Página sin nombre");
}
