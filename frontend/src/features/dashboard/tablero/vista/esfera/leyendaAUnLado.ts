/**
 * La leyenda se hace a un lado mientras la lista de la esfera está abierta (QA del 2026-12-08, opción c): el panel de la
 * lista es opaco y, cuando cae sobre la leyenda de un gráfico, la tapaba. Mientras el panel está abierto, cada leyenda que
 * toca se corre lo justo para quedar fuera de él, dentro de su gráfico; al cerrar vuelve a su lugar. Nada se recalcula ni
 * cambia de tamaño: solo se desplaza (`translate`), con el movimiento de la app y sin él con movimiento reducido
 * (`esfera.css`).
 *
 * - `desvioDeLaLeyenda` (puro): el desplazamiento más corto, a un lado, arriba o abajo, que saca la leyenda del panel sin
 *   salir del gráfico ni caer sobre otro texto del gráfico (`ocupados`: los rótulos de las filas, las cifras). Si ninguno
 *   la saca limpia, se queda en su sitio bajo el panel: una leyenda tapada se recupera al cerrar, una encima de los rótulos
 *   no se lee (QA del 2026-12-18: bajaba sobre la primera fila de una escala apilada).
 * - `apartarLeyendas` (DOM): lo aplica a las leyendas de la escena a la vista y devuelve cómo deshacerlo.
 *
 * Es de la app (los nombres de clase de la sala), como `lugarEnLaSala.ts`.
 */

import { tintaDeLosTextos } from "./lugarEnLaSala";
import { area, type Caja } from "./posicionDeLaEsfera";

/** Las leyendas de los bloques: la caja que agrupa las muestras de color con su nombre. */
export const LEYENDAS =
  '.tb-dona-ley, .tb-donas-ley, .tb-escala-ley, .tb-mapa-leyenda, .tb-dcmp-ley, .tb-mpan-ley, .tb-antes-ley, .tb-brecha-leyenda, .tb-cobertura-leyenda, .tb-panorama-leyenda, .tb-salto-leyenda, .tb-puntos-leyenda, [aria-label="Leyenda"]';
/** Aire entre la leyenda corrida y el panel. */
export const AIRE_CON_EL_PANEL = 8;
/** La clase que lleva una leyenda corrida (su transición, en `esfera.css`). */
export const CLASE_APARTADA = "tb-esf-ley-apartada";
/** Lo que tarda en volver (más que `--motion-dur-base`): después se le quita la clase. */
const VUELTA_MS = 400;

export type Desvio = { dx: number; dy: number };

/**
 * Cuánto se corre una leyenda (`ley`) para no quedar bajo el panel, sin salir de `limite` (su gráfico). En pantalla.
 */
export function desvioDeLaLeyenda(ley: Caja, panel: Caja, limite: Caja, aire = AIRE_CON_EL_PANEL, ocupados: readonly Caja[] = []): Desvio | null {
  if (area(ley, panel) <= 0.5) return null;
  const candidatos: Desvio[] = [
    { dx: panel.x - aire - (ley.x + ley.w), dy: 0 },
    { dx: panel.x + panel.w + aire - ley.x, dy: 0 },
    { dx: 0, dy: panel.y - aire - (ley.y + ley.h) },
    { dx: 0, dy: panel.y + panel.h + aire - ley.y },
  ];
  const dentro = (d: Desvio) => ley.x + d.dx >= limite.x - 0.5 && ley.x + ley.w + d.dx <= limite.x + limite.w + 0.5 && ley.y + d.dy >= limite.y - 0.5 && ley.y + ley.h + d.dy <= limite.y + limite.h + 0.5;
  const largo = (d: Desvio) => Math.abs(d.dx) + Math.abs(d.dy);
  const libre = (d: Desvio) => {
    const nueva = { ...ley, x: ley.x + d.dx, y: ley.y + d.dy };
    return ocupados.every((o) => area(o, nueva) <= 0.5);
  };
  const limpios = candidatos.filter((d) => dentro(d) && libre(d)).sort((a, b) => largo(a) - largo(b));
  if (limpios.length) return limpios[0];
  // Ninguno entra limpio en el gráfico: el desplazamiento acotado a su gráfico que deja menos tapado, sin caer sobre otro
  // texto.
  const acotar = (d: Desvio): Desvio => ({
    dx: Math.max(limite.x - ley.x, Math.min(limite.x + limite.w - ley.x - ley.w, d.dx)),
    dy: Math.max(limite.y - ley.y, Math.min(limite.y + limite.h - ley.y - ley.h, d.dy)),
  });
  const tapado = (d: Desvio) => area({ ...ley, x: ley.x + d.dx, y: ley.y + d.dy }, panel);
  const mejor = candidatos
    .map(acotar)
    .filter(libre)
    .sort((a, b) => tapado(a) - tapado(b) || largo(a) - largo(b))[0];
  return mejor && tapado(mejor) < area(ley, panel) - 0.5 ? mejor : null;
}

const cajaDe = (r: DOMRect): Caja => ({ x: r.left, y: r.top, w: r.width, h: r.height });

/**
 * Corre las leyendas de la escena a la vista que el panel tapa. Devuelve cómo dejarlas donde estaban. El límite de cada
 * una es su gráfico (`.tb-esc-bloque`); sin él, la sala.
 */
export function apartarLeyendas(sala: HTMLElement, panel: Caja): () => void {
  const capa = sala.querySelector(".tb-pres-lamina.is-escena .tb-esc-capa:not(.is-saliendo)") ?? sala;
  const corridas: { el: HTMLElement; antes: string }[] = [];
  const todas = [...capa.querySelectorAll<HTMLElement>(LEYENDAS)];
  for (const el of todas) {
    // Una leyenda dentro de otra se corre con la de afuera.
    if (el.parentElement?.closest(LEYENDAS)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const bloque = el.closest(".tb-esc-bloque") ?? sala;
    const limite = cajaDe(bloque.getBoundingClientRect());
    // Los demás textos del gráfico (sin los de la propia leyenda): la leyenda corrida no cae sobre ellos.
    const propios = tintaDeLosTextos(el);
    const mismo = (a: Caja, b: Caja) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5;
    const ocupados = tintaDeLosTextos(bloque).filter((t) => !propios.some((p) => mismo(p, t)));
    const d = desvioDeLaLeyenda(cajaDe(r), panel, limite, AIRE_CON_EL_PANEL, ocupados);
    if (!d) continue;
    // El desplazamiento va en las unidades de la leyenda: la lámina puede estar a escala.
    const escala = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;
    const k = escala > 0.01 ? 1 / escala : 1;
    corridas.push({ el, antes: el.style.translate });
    el.classList.add(CLASE_APARTADA);
    el.style.translate = `${(d.dx * k).toFixed(1)}px ${(d.dy * k).toFixed(1)}px`;
  }
  return () => {
    // Vuelve con la misma transición; la clase se va cuando ya llegó.
    for (const { el, antes } of corridas) el.style.translate = antes;
    if (corridas.length) window.setTimeout(() => corridas.forEach(({ el }) => el.classList.remove(CLASE_APARTADA)), VUELTA_MS);
  };
}
