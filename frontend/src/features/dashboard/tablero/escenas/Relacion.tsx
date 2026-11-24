/**
 * La línea de una relación entre dos gráficos (diseño del gráfico en foco, sección 4; prototipo, `relacion.js`): se traza con
 * los gráficos ya en su lugar, y con otra opción de la misma fuente se mueve a su fila. Los puntos y la llave entran al final.
 *
 * `trazarRelacion` la dibuja desde el DOM (la llama el ajuste de la escena). Con movimiento reducido, en su sitio de
 * inmediato. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { medirLinea, lineaEntre, trazosDe, type Linea, type RelacionDeEscena } from "./lineaDeRelacion";
import { DURACION_DE_VUELO_MS } from "./vuelo";

export function Relacion({ relacion }: { relacion: RelacionDeEscena }) {
  return (
    <svg className="tb-esc-relacion" viewBox="0 0 1280 720" aria-hidden="true" data-origen={relacion.origen} data-destino={relacion.destino} data-codigo={relacion.codigo} data-variable={relacion.variable}>
      <path className="tb-esc-rel-llave" />
      <path className="tb-esc-rel-linea" />
      <circle className="tb-esc-rel-punto" r="5" />
      <circle className="tb-esc-rel-punto is-llegada" r="5" />
    </svg>
  );
}

type Trazada = { linea: Linea; firma: string; cuadro: number };
const TRAZADAS = new WeakMap<SVGSVGElement, Trazada>();
const firmaDe = (g: Linea): string => Object.values(g).map((v) => v.toFixed(1)).join();

function pintar(svg: SVGSVGElement, g: Linea): void {
  const t = trazosDe(g);
  svg.querySelector(".tb-esc-rel-linea")?.setAttribute("d", t.linea);
  svg.querySelector(".tb-esc-rel-llave")?.setAttribute("d", t.llave);
  const [sale, llega] = svg.querySelectorAll(".tb-esc-rel-punto");
  sale?.setAttribute("cx", t.x1.toFixed(1));
  sale?.setAttribute("cy", g.y1.toFixed(1));
  llega?.setAttribute("cx", t.x2.toFixed(1));
  llega?.setAttribute("cy", g.y2.toFixed(1));
}

const suave = (t: number) => 1 - (1 - t) ** 3;

/** Mide y dibuja la línea de la escena, si tiene una. La primera vez se traza; después se mueve a su lugar nuevo. */
export function trazarRelacion(raiz: HTMLElement): void {
  const svg = raiz.querySelector<SVGSVGElement>(":scope > .tb-esc-relacion");
  if (!svg) return;
  const { origen, destino, codigo, variable } = svg.dataset;
  const g = medirLinea(raiz, { origen: origen ?? "", destino: destino ?? "", codigo: codigo ?? "", variable: variable ?? "" });
  svg.toggleAttribute("data-sin-linea", g === null);
  if (!g) return;
  const antes = TRAZADAS.get(svg);
  const firma = firmaDe(g);
  if (antes?.firma === firma) return;
  const quieta = raiz.closest('.tb-esc-marco[data-movimiento="reducido"], .tb-esc-capa.is-saliendo') !== null || raiz.closest(".tb-esc-marco") === null || typeof requestAnimationFrame !== "function" || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (antes) cancelAnimationFrame(antes.cuadro);
  const trazada: Trazada = { linea: g, firma, cuadro: 0 };
  TRAZADAS.set(svg, trazada);
  if (!antes || quieta) {
    pintar(svg, g);
    if (antes || quieta) return;
    const linea = svg.querySelector<SVGPathElement>(".tb-esc-rel-linea");
    if (!linea || typeof linea.animate !== "function" || typeof linea.getTotalLength !== "function") return;
    const largo = linea.getTotalLength();
    linea.animate([{ strokeDasharray: `${largo} ${largo}`, strokeDashoffset: largo }, { strokeDasharray: `${largo} ${largo}`, strokeDashoffset: 0 }], { duration: 320, delay: 420, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" });
    const [sale, llega] = svg.querySelectorAll(".tb-esc-rel-punto");
    sale?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 380, fill: "backwards" });
    for (const el of [llega, svg.querySelector(".tb-esc-rel-llave")]) el?.animate([{ opacity: 0 }, {}], { duration: 160, delay: 620, fill: "backwards" });
    return;
  }
  const desde = antes.linea;
  const t0 = performance.now();
  const paso = (ahora: number) => {
    if (TRAZADAS.get(svg) !== trazada) return;
    const t = Math.max(0, Math.min(1, (ahora - t0) / DURACION_DE_VUELO_MS));
    trazada.linea = lineaEntre(desde, g, suave(t));
    pintar(svg, trazada.linea);
    if (t < 1) trazada.cuadro = requestAnimationFrame(paso);
  };
  trazada.cuadro = requestAnimationFrame(paso);
}
