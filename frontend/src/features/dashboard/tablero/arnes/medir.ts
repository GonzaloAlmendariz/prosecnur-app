/**
 * Medición de una celda del arnés: lo que un bloque hace con el marco que le dieron. Mide por layout en el
 * navegador (no corre en happy-dom, que no calcula geometría).
 *
 * Cada hallazgo lleva su código:
 * - `crece`: la celda mide más ancho que lo declarado. `encoge`: mide menos alto que lo declarado (el alto
 *   declarado es un mínimo: crecer con el contenido no es un fallo).
 * - `desborda`: algo visible del bloque sale de su marco sin que un contenedor lo recorte.
 * - `pie`: el pie no está dentro del marco, pegado abajo.
 * - `cabecera`: el título no está dentro del marco, arriba.
 * - `vacio`: el contenido queda arriba con un hueco grande debajo (más de un tercio del cuerpo y de 56 px).
 * - `cortado`: un texto recortado que no deja el texto entero en `title`.
 * - `montado`: dos textos del bloque se pisan.
 * - `columna`: un rótulo se parte en más de cuatro líneas porque su columna es demasiado angosta.
 * - `oculto`: contenido del cuerpo recortado al que no se llega (ni desplazamiento ni aviso).
 * - `partido`: una línea de texto cortada por la mitad contra el borde de una caja que recorta o se desplaza, sin
 *   desvanecido que diga que el contenido sigue.
 * - `sin_puntos`: un texto recortado a lo ancho sin puntos suspensivos.
 * - `dibujo_cortado`: un dibujo (dona, radar, mapa, líneas, dispersión, imagen) recortado por su caja, desvanecido
 *   por el borde de una caja que se desplaza o metido en la caja que se desplaza: se desplaza la lista, no el dibujo.
 * - `dibujo_descentrado`: el dibujo no está centrado en el espacio que tiene (su mitad, si la lista va al lado).
 * - `dibujo_chico`: el dibujo no aprovecha su espacio, o la lista de áreas ocupa más que el mapa.
 * - `sin_cuenta`: el contenido se desplaza en el lector y el pie no dice cuántas filas hay.
 * - `media_palabra`: un rótulo de varias palabras recortado por su caja (el corte debe caer entre palabras).
 * - `sin_comienzo`: un rótulo recortado por la izquierda, sin su primera letra.
 * - `pie_de_lamina`: en una lámina, el bloque tapa la línea del pie o el número de página, o sale de la lámina.
 * - `numero_fuera`: el número de un área del mapa no cae dentro de su área (o cae sobre otra).
 * - `tapa_area`: la escala o un control del mapa queda sobre un área del estudio.
 * - `sin_contraste`: el texto de un rótulo del mapa no llega a 4.5 a 1 sobre lo que tiene debajo.
 * - `control_en_lamina`: una lámina dibuja un control de interacción del mapa (medida, acercar o alejar).
 * - `holgado`: en una caja más alta que su contenido, el contenido no crece y deja más de un 45 % del cuerpo libre
 *   (regla del 2026-11-24: el contenido crece hasta ocupar su caja). Vale para los tipos que reparten su alto.
 * - `cifra_chica`: una cifra destacada en un cuerpo de más de 300 px de alto que no pasa de 40 px de letra.
 * - `barra_fina`: en una lista de barras con filas de 48 px o más, la barra no pasa de 14 px o la cifra de 15 px de letra
 *   (cuerpo de las barras, N1: barra gruesa sobre su riel y cifra grande).
 * - `pista_sin_alto`: una pista de barras (apilada, agrupada o simple) tiene ancho y no tiene alto: el gráfico sale sin
 *   barras aunque se vean su leyenda y sus grupos (regresión del cruce en la página, 2026-11-25).
 * - `leyenda_cortada`: una entrada de leyenda sale por el borde del cuerpo, que la recorta sin aviso.
 * - `clase_perdida`: la clase más alta del mapa (la última muestra de su leyenda) no llega a 3 a 1 contra el fondo del
 *   bloque: el área que más pesa se pierde (pasaba en el tema oscuro con el azul marino de la secuencia de datos).
 * - `mapa_chico`: el dibujo de las áreas del estudio no llega al 80 % del espacio que el mapa tiene (ni a lo ancho
 *   ni a lo alto).
 * - `palabra_partida`, `aire`, `bajo_el_pie`, `fuera_de_caja`, `recortado` y `contraste`: las medidas de lectura que
 *   valen para cualquier bloque (`medirLectura.ts`, barrido del 2026-11-25).
 * - `fila_abierta` y `celda_vacia` (rejilla de la página): un bloque no baja hasta el borde de su fila, o la fila deja
 *   columnas sin bloque.
 */

import { medirLectura, sePisan } from "./medirLectura";

export type Hallazgo = { codigo: string; detalle: string };

export type MedidaDeCelda = {
  clave: string;
  declarado: { ancho: number; alto: number };
  medido: { ancho: number; alto: number };
  /** El cuerpo se desplaza por dentro (tope duro; no es un fallo si el borde se desvanece). */
  desplaza: boolean;
  /** Cuánto creció la celda sobre el alto declarado, en píxeles. */
  crecio: number;
  /** El bloque dice que la celda es demasiado chica para su tipo. */
  estadoChico: boolean;
  /** Filas que una lámina dejó fuera y dice cuántas son ("y 13 más"); 0 si caben todas. */
  quedan: number;
  /** Una lámina desvanece al pie lo que no cabe y no es una fila. */
  desvanece: boolean;
  /** Forma comparada en una escena: si la regla de formas la admite en ese lugar (`si`, `no`); sin regla, ausente. */
  regla?: string;
  /** Tipo que quedó dibujado (`data-tipo` del bloque) y si el bloque dice que no cabe con su causa. */
  dibujado?: string;
  sinCapacidad?: string;
  hallazgos: Hallazgo[];
};

/** Pistas de barras con ancho y sin alto (`pista_sin_alto`): la pista existe pero no se ve. */
export function pistasSinAlto(bloque: ParentNode): string[] {
  return [...bloque.querySelectorAll<HTMLElement>(".tb-escala-pista:not(.is-vacia, .is-conteo), .tb-barra-pista, .tb-agrupada-pista")]
    .filter((p) => {
      if (p.closest(".tb-solo-lector, .tb-ficha-oculto, [hidden]")) return false;
      const s = getComputedStyle(p);
      if (s.display === "none" || s.visibility === "hidden") return false;
      const r = p.getBoundingClientRect();
      return r.width > 20 && r.height < 4;
    })
    .map((p) => `${p.className.split(" ")[0]} de ${Math.round(p.getBoundingClientRect().width)} por ${Math.round(p.getBoundingClientRect().height)} px`);
}

export const visible = (el: Element): boolean => {
  if (el.closest(".tb-solo-lector, .tb-ficha-oculto, [hidden]")) return false;
  const s = getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0.5 && r.height > 0.5;
};

/** Rectángulo visible de un elemento: el suyo recortado por los antepasados que recortan, hasta `tope`. */
export function recortado(el: Element, tope: Element): DOMRect | null {
  let r = el.getBoundingClientRect();
  let x1 = r.left;
  let y1 = r.top;
  let x2 = r.right;
  let y2 = r.bottom;
  for (let p = el.parentElement; p && p !== tope.parentElement; p = p.parentElement) {
    const s = getComputedStyle(p);
    const cx = s.overflowX !== "visible";
    const cy = s.overflowY !== "visible";
    if (cx || cy) {
      r = p.getBoundingClientRect();
      // `overflow: clip` con `overflow-clip-margin` recorta más afuera que la caja (la cifra final de las líneas sale
      // del plano por diseño y se ve entera): el margen se suma a la caja.
      const m = (eje: string) => (eje === "clip" ? parseFloat(s.overflowClipMargin) || 0 : 0);
      if (cx) {
        x1 = Math.max(x1, r.left - m(s.overflowX));
        x2 = Math.min(x2, r.right + m(s.overflowX));
      }
      if (cy) {
        y1 = Math.max(y1, r.top - m(s.overflowY));
        y2 = Math.min(y2, r.bottom + m(s.overflowY));
      }
    }
    if (p === tope) break;
  }
  if (x2 - x1 < 0.5 || y2 - y1 < 0.5) return null;
  return new DOMRect(x1, y1, x2 - x1, y2 - y1);
}

/** Como `recortado`, pero sin el recorte del propio `tope`: lo que se ve de un elemento dentro de las cajas de su cuerpo. */
function recortadoDentro(el: Element, tope: Element): DOMRect | null {
  let r = el.getBoundingClientRect();
  let y1 = r.top;
  let y2 = r.bottom;
  for (let p = el.parentElement; p && p !== tope; p = p.parentElement) {
    if (getComputedStyle(p).overflowY === "visible") continue;
    r = p.getBoundingClientRect();
    y1 = Math.max(y1, r.top);
    y2 = Math.min(y2, r.bottom);
  }
  if (y2 - y1 < 0.5) return null;
  const propio = el.getBoundingClientRect();
  return new DOMRect(propio.left, y1, propio.width, y2 - y1);
}

/**
 * ¿Lo apaga una caja que lo contiene? Opacidad 0 en un antepasado (la tabla del reparto cuando se ve solo el gráfico,
 * la cifra de un tramo que no cabe) deja el texto montado pero invisible: no se lee ni pisa a nadie (barrido del
 * 2026-11-25: los "montado" del reparto de puntos en gráfico eran los nombres de la tabla apagada, uno sobre otro).
 */
export function apagadoPorSuCaja(el: Element): boolean {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = parseFloat(getComputedStyle(p).opacity);
    if (Number.isFinite(o) && o < 0.05) return true;
  }
  return false;
}

/** Elementos con texto propio (un nodo de texto hijo con contenido) que se ven: ni ocultos ni apagados por su caja. */
export function conTexto(raiz: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  raiz.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (!visible(el) || apagadoPorSuCaja(el)) return;
    for (const n of el.childNodes) {
      if (n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim().length > 0) {
        out.push(el);
        return;
      }
    }
  });
  return out;
}

/** Rectángulo del texto de un elemento (sus líneas, no su caja), recortado por lo que recorta. */
export function rectDeTexto(el: HTMLElement, tope: Element): DOMRect | null {
  const rango = document.createRange();
  rango.selectNodeContents(el);
  const rs = [...rango.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
  if (!rs.length) return null;
  const x1 = Math.min(...rs.map((r) => r.left));
  const y1 = Math.min(...rs.map((r) => r.top));
  const x2 = Math.max(...rs.map((r) => r.right));
  const y2 = Math.max(...rs.map((r) => r.bottom));
  const caja = recortado(el, tope);
  if (!caja) return null;
  const a = Math.max(x1, caja.left);
  const b = Math.max(y1, caja.top);
  const c = Math.min(x2, caja.right);
  const d = Math.min(y2, caja.bottom);
  if (c - a < 0.5 || d - b < 0.5) return null;
  return new DOMRect(a, b, c - a, d - b);
}

export const nombre = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;

/** Dibujos de un bloque: lo que nunca se recorta ni queda en una esquina. */
const DIBUJOS = ".tb-dona-dibujo, .tb-radar-dibujo, .tb-mapa-lienzo, .tb-lineas-plot, .tb-dispersion-plot, .tb-imagen > img";
/** Los que van con una lista y se centran en su espacio. */
const DIBUJOS_CON_LISTA = ".tb-dona-dibujo, .tb-radar-dibujo, .tb-mapa-lienzo";
const LISTAS_DE_DIBUJO = ".tb-dona-ley, .tb-radar-valores, .tb-mapa-numeros";
/** Rótulos que la hoja limita a unas líneas (`bloques/cortePorPalabra.ts`). */
const ROTULOS =
  ".tb-bloque-titulo, .tb-barra-rot, .tb-escala-rot, .tb-cruce-nombre, .tb-agrupada-rot, .tb-calor-rot, .tb-calor-col, .tb-dona-ley-rot, .tb-radar-valores > li > span, .tb-tabla-rot, .tb-escala-ley > li, .tb-lineas-x > span, .tb-mapa-numeros > li > span:first-of-type, .tb-cifra-rot";

/** Tipos que reparten su alto: su contenido crece con la caja (barras, tabla, escala, cifras, dona y mapa). */
const LLENAN = '[data-tipo="barras"], [data-tipo="multiple"], [data-tipo="ranking"], [data-tipo="areas"], [data-tipo="escala"], [data-tipo="tabla"], [data-tipo="dona"], [data-tipo="mapa_resultado"], [data-tipo="mapa_cobertura"]';

/** Lo que ocupa el dibujo del mapa frente al espacio que el mapa tiene en el cuerpo. */
function medirLlenadoDelMapa(bloque: HTMLElement, cuerpo: HTMLElement): Hallazgo | null {
  const mapa = bloque.querySelector<HTMLElement>(".tb-mapa");
  // Las copias del recuadro de ampliación van recortadas por su marco: su caja sin recortar no es lo que se ve.
  const areas = [...bloque.querySelectorAll<SVGPathElement>(".tb-mapa-area:not(.tb-mapa-recuadro *)")].map((p) => p.getBoundingClientRect()).filter((r) => r.width > 0);
  if (!mapa || !areas.length) return null;
  const rcu = cuerpo.getBoundingClientRect();
  const s = getComputedStyle(cuerpo);
  const izq = rcu.left + parseFloat(s.paddingLeft);
  const lista = [...bloque.querySelectorAll<HTMLElement>(".tb-mapa-lista, .tb-mapa-numeros")].find(visible);
  const rl = lista?.getBoundingClientRect();
  const lienzo = bloque.querySelector<HTMLElement>(".tb-mapa-lienzo")?.getBoundingClientRect();
  const alLado = !!rl && !!lienzo && rl.left >= lienzo.right - 4;
  const der = alLado && rl ? rl.left - 16 : rcu.right - parseFloat(s.paddingRight);
  const arriba = lienzo ? lienzo.top : mapa.getBoundingClientRect().top;
  const abajo = alLado || !rl ? rcu.bottom - parseFloat(s.paddingBottom) : rl.top - 8;
  const ancho = Math.max(1, der - izq);
  const alto = Math.max(1, abajo - arriba);
  const x0 = Math.min(...areas.map((r) => r.left));
  const x1 = Math.max(...areas.map((r) => r.right));
  const y0 = Math.min(...areas.map((r) => r.top));
  const y1 = Math.max(...areas.map((r) => r.bottom));
  const razon = Math.max((x1 - x0) / ancho, (y1 - y0) / alto);
  return razon < 0.8 ? { codigo: "mapa_chico", detalle: `áreas de ${Math.round(x1 - x0)} por ${Math.round(y1 - y0)} px en un espacio de ${Math.round(ancho)} por ${Math.round(alto)}` } : null;
}

const desplazable = (e: Element) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2;

/** Hallazgos de los dibujos del bloque. */
function medirDibujos(bloque: HTMLElement, cuerpo: HTMLElement | null): Hallazgo[] {
  const out: Hallazgo[] = [];
  const cortados: string[] = [];
  const descentrados: string[] = [];
  const chicos: string[] = [];
  bloque.querySelectorAll<HTMLElement>(DIBUJOS).forEach((d) => {
    if (!visible(d)) return;
    const r = d.getBoundingClientRect();
    const v = recortado(d, bloque);
    // El plano de líneas y de dispersión recorta a propósito con un margen (`overflow-clip-margin`): cuenta su caja.
    if (!v || v.height < r.height - 2 || v.width < r.width - 2) cortados.push(`${nombre(d)} recortado`);
    for (let p = d.parentElement; p && bloque.contains(p); p = p.parentElement) {
      const sp = getComputedStyle(p);
      if (desplazable(p)) cortados.push(`${nombre(d)} dentro de la caja que se desplaza`);
      const desvanece = sp.maskImage !== "none" && sp.maskImage !== "";
      if (desvanece && r.bottom > p.getBoundingClientRect().bottom - 34) cortados.push(`${nombre(d)} desvanecido`);
      if (p === bloque) break;
    }
    if (!cuerpo || !d.matches(DIBUJOS_CON_LISTA)) return;
    const rcu = cuerpo.getBoundingClientRect();
    const lista = [...bloque.querySelectorAll<HTMLElement>(LISTAS_DE_DIBUJO)].find(visible);
    const rl = lista ? recortado(lista, bloque) : null;
    const alLado = !!rl && rl.left >= r.right - 4;
    if (alLado && rl) {
      // Lado a lado: centrado en el alto que comparte con su lista (lo que se ve de su contenedor dentro del cuerpo)
      // y en el ancho de su mitad.
      const caja = d.closest<HTMLElement>(".tb-dona, .tb-radar, .tb-mapa")?.getBoundingClientRect() ?? rcu;
      const arriba = Math.max(caja.top, rcu.top);
      const abajo = Math.min(caja.bottom, rcu.bottom);
      const dy = (r.top + r.bottom) / 2 - (arriba + abajo) / 2;
      if (Math.abs(dy) > Math.max(28, (abajo - arriba) * 0.12)) descentrados.push(`${nombre(d)} a ${Math.round(dy)} px del centro vertical`);
      // A lo ancho, el dibujo va centrado en su marco (la mitad que le toca).
      const marco = d.parentElement?.getBoundingClientRect();
      if (marco) {
        const dx = (r.left + r.right) / 2 - (marco.left + marco.right) / 2;
        if (Math.abs(dx) > 24) descentrados.push(`${nombre(d)} a ${Math.round(dx)} px del centro de su mitad`);
      }
      const lado = Math.min(r.width, r.height);
      const disponible = Math.min(rl.left - rcu.left, rcu.height);
      if (lado < disponible * 0.45 && lado < 280) chicos.push(`${nombre(d)} de ${Math.round(lado)} px en un espacio de ${Math.round(disponible)}`);
    } else {
      const dx = (r.left + r.right) / 2 - (rcu.left + rcu.right) / 2;
      if (Math.abs(dx) > 24) descentrados.push(`${nombre(d)} a ${Math.round(dx)} px del centro horizontal`);
    }
    // El mapa es el protagonista: la lista de áreas a la vista no ocupa más alto que él.
    if (d.matches(".tb-mapa-lienzo") && rl && !alLado && rl.height > r.height + 8) chicos.push(`mapa de ${Math.round(r.height)} px con una lista de ${Math.round(rl.height)}`);
  });
  if (cortados.length) out.push({ codigo: "dibujo_cortado", detalle: [...new Set(cortados)].slice(0, 3).join("; ") });
  if (descentrados.length) out.push({ codigo: "dibujo_descentrado", detalle: [...new Set(descentrados)].slice(0, 3).join("; ") });
  if (chicos.length) out.push({ codigo: "dibujo_chico", detalle: [...new Set(chicos)].slice(0, 3).join("; ") });
  return out;
}

const aGamma = (v: number): number => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

/**
 * Un color calculado en canales sRGB de 0 a 255 y su opacidad: `rgb()`, `rgba()`, `oklab()` y `color()` en sRGB, sRGB
 * lineal o XYZ (D65). El espacio se lee por su nombre: en `color(xyz-d65 0.95 1 1.09)` el "65" no es un canal (así leía
 * este medidor la tinta que la hoja calcula con color relativo, y la daba por ilegible).
 */
export function aRgb(css: string): { c: [number, number, number]; a: number } | null {
  const numeros = (t: string) => t.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g)?.map(Number) ?? [];
  const deColor = /^color\(\s*([a-z0-9-]+)\s+([^)]*)\)/i.exec(css.trim());
  const n = deColor ? numeros(deColor[2]) : numeros(css.replace(/^[a-z-]+\(/i, ""));
  if (n.length < 3) return null;
  const a = n.length > 3 ? n[3] : 1;
  // `color-mix()` puede quedar en oklab: se pasa a sRGB (fórmulas de Björn Ottosson).
  if (css.startsWith("oklab(")) {
    const [L, A, B] = n;
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const k = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const lineal = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * k, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * k, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * k];
    return { c: lineal.map(aGamma) as [number, number, number], a };
  }
  if (deColor) {
    const espacio = deColor[1].toLowerCase();
    const [x, y, z] = n;
    if (espacio === "xyz-d65" || espacio === "xyz") {
      const lineal = [3.2404542 * x - 1.5371385 * y - 0.4985314 * z, -0.969266 * x + 1.8760108 * y + 0.041556 * z, 0.0556434 * x - 0.2040259 * y + 1.0572252 * z];
      return { c: lineal.map(aGamma) as [number, number, number], a };
    }
    if (espacio === "srgb-linear") return { c: [x, y, z].map(aGamma) as [number, number, number], a };
    // sRGB y, por aproximación, los demás espacios RGB (display-p3): canales de 0 a 1.
    return { c: [x * 255, y * 255, z * 255], a };
  }
  return { c: n.slice(0, 3) as [number, number, number], a };
}
function luz(c: readonly number[]): number {
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
const razon = (a: readonly number[], b: readonly number[]) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** El área del mapa bajo un punto de pantalla (por su relleno, no por su caja). */
function areaEn(svg: SVGSVGElement, x: number, y: number): SVGPathElement | null {
  const m = svg.getScreenCTM();
  if (!m) return null;
  for (const p of svg.querySelectorAll<SVGPathElement>(".tb-mapa-area")) {
    const g = p.getScreenCTM();
    if (!g) continue;
    const local = new DOMPoint(x, y).matrixTransform(g.inverse());
    if (p.isPointInFill(local)) return p;
  }
  return null;
}

/** Hallazgos del mapa: números fuera de su área, escala o controles sobre un área, rótulos sin contraste y controles en una lámina. */
function medirMapa(bloque: HTMLElement): Hallazgo[] {
  const out: Hallazgo[] = [];
  const lienzo = bloque.querySelector<HTMLElement>(".tb-mapa-lienzo");
  const svg = lienzo?.querySelector<SVGSVGElement>("svg");
  if (!lienzo || !svg || !visible(lienzo)) return out;
  const fuera: string[] = [];
  lienzo.querySelectorAll<HTMLElement>(".tb-mapa-numero").forEach((n) => {
    if (!visible(n)) return;
    const r = n.getBoundingClientRect();
    const area = areaEn(svg, r.left + r.width / 2, r.top + r.height / 2);
    if (area?.dataset.ancla !== n.dataset.ancla) fuera.push(`${n.textContent ?? ""}${area ? " sobre otra área" : ""}`);
  });
  if (fuera.length) out.push({ codigo: "numero_fuera", detalle: `${fuera.length}: ${fuera.slice(0, 5).join(", ")}` });
  const areas = [...svg.querySelectorAll<SVGPathElement>(".tb-mapa-area:not(.tb-mapa-recuadro *)")].map((p) => p.getBoundingClientRect());
  const tapan: string[] = [];
  bloque.querySelectorAll<HTMLElement>(".tb-mapa-escala, .tb-mapa-controles > *").forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    if (areas.some((a) => r.left < a.right - 1 && r.right > a.left + 1 && r.top < a.bottom - 1 && r.bottom > a.top + 1)) tapan.push(nombre(el));
  });
  if (tapan.length) out.push({ codigo: "tapa_area", detalle: [...new Set(tapan)].slice(0, 3).join(" ") });
  const bajos: string[] = [];
  const superficie = aRgb(getComputedStyle(bloque).backgroundColor);
  lienzo.querySelectorAll<HTMLElement>(".tb-mapa-rot").forEach((rot) => {
    if (!visible(rot)) return;
    const r = rot.getBoundingClientRect();
    const area = areaEn(svg, r.left + r.width / 2, r.top + r.height / 2);
    const relleno = area ? aRgb(getComputedStyle(area).fill) : superficie;
    if (!relleno) return;
    const fondo = aRgb(getComputedStyle(rot).backgroundColor);
    const debajo = fondo && fondo.a > 0 ? relleno.c.map((v, i) => fondo.c[i] * fondo.a + v * (1 - fondo.a)) : relleno.c;
    rot.querySelectorAll<HTMLElement>("b, small").forEach((t) => {
      const tinta = aRgb(getComputedStyle(t).color);
      if (tinta && razon(tinta.c, debajo) < 4.5) bajos.push(`${(t.textContent ?? "").trim()} a ${razon(tinta.c, debajo).toFixed(1)}`);
    });
  });
  if (bajos.length) out.push({ codigo: "sin_contraste", detalle: `${bajos.length}: ${bajos.slice(0, 4).join(", ")}` });
  const muestras = [...bloque.querySelectorAll<HTMLElement>(".tb-mapa-leyenda > li.tb-mapa-ley-clase > i")].filter(visible);
  const alta = muestras.length ? aRgb(getComputedStyle(muestras[muestras.length - 1]).backgroundColor) : null;
  // El fondo es el primero con color hacia arriba: en una lámina el bloque es transparente y el fondo es la lámina.
  let fondo = superficie;
  for (let e: HTMLElement | null = bloque; e && (!fondo || fondo.a === 0); e = e.parentElement) fondo = aRgb(getComputedStyle(e).backgroundColor);
  if (alta && fondo && fondo.a > 0 && razon(alta.c, fondo.c) < 3) out.push({ codigo: "clase_perdida", detalle: `la clase más alta a ${razon(alta.c, fondo.c).toFixed(1)} a 1 del fondo` });
  if (bloque.closest(".tb-lam")) {
    const controles = [...bloque.querySelectorAll<HTMLElement>(".tb-mapa-medida, .tb-mapa-controles")].filter(visible);
    if (controles.length) out.push({ codigo: "control_en_lamina", detalle: controles.map(nombre).join(" ") });
  }
  return out;
}

/** Hallazgos de los rótulos: cortados a media palabra o sin su comienzo. */
function medirRotulos(bloque: HTMLElement): Hallazgo[] {
  const out: Hallazgo[] = [];
  const medias: string[] = [];
  const sinComienzo: string[] = [];
  bloque.querySelectorAll<HTMLElement>(ROTULOS).forEach((el) => {
    if (!visible(el)) return;
    const texto = (el.textContent ?? "").trim();
    const recorta = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    if (recorta && /\S\s+\S/.test(texto)) medias.push(nombre(el));
    const rango = document.createRange();
    rango.selectNodeContents(el);
    const primera = [...rango.getClientRects()].find((r) => r.width > 0.5 && r.height > 4);
    const caja = recortado(el, bloque);
    if (primera && caja && primera.left < caja.left - 2) sinComienzo.push(nombre(el));
  });
  if (medias.length) out.push({ codigo: "media_palabra", detalle: `${medias.length}: ${[...new Set(medias)].slice(0, 3).join(" ")}` });
  if (sinComienzo.length) out.push({ codigo: "sin_comienzo", detalle: [...new Set(sinComienzo)].slice(0, 3).join(" ") });
  return out;
}

export function medirCelda(celda: HTMLElement, deLaPagina?: { clave: string; declarado: { ancho: number; alto: number } }): MedidaDeCelda {
  const clave = deLaPagina?.clave ?? celda.dataset.arnesClave ?? "";
  const declarado = deLaPagina?.declarado ?? { ancho: Number(celda.dataset.arnesAncho), alto: Number(celda.dataset.arnesAlto) };
  const bloque = celda.querySelector<HTMLElement>(".tb-bloque");
  const hallazgos: Hallazgo[] = [];
  if (!bloque) return { clave, declarado, medido: { ancho: 0, alto: 0 }, desplaza: false, crecio: 0, estadoChico: false, quedan: 0, desvanece: false, hallazgos: [{ codigo: "sin_bloque", detalle: "" }] };
  // Las láminas agrandan el bloque con zoom: todo se mide en píxeles de pantalla.
  const rb = bloque.getBoundingClientRect();
  const rc = celda.getBoundingClientRect();
  const medido = { ancho: Math.round(rc.width), alto: Math.round(rc.height) };
  // El alto declarado es un mínimo: crecer con el contenido no es un fallo; medir menos de lo declarado, sí.
  if (rc.height < declarado.alto - 2 && !celda.classList.contains("tb-lam-slot")) hallazgos.push({ codigo: "encoge", detalle: `${Math.round(rc.height)} px, declarado ${declarado.alto}` });
  if (rc.width > declarado.ancho + 2) hallazgos.push({ codigo: "crece", detalle: `ancho ${Math.round(rc.width)} px, declarado ${declarado.ancho}` });

  // Desbordes: todo lo visible queda dentro del marco del bloque.
  const fuera: string[] = [];
  bloque.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (!visible(el) || el.closest(".tb-detalle")) return;
    const r = recortado(el, bloque);
    if (!r) return;
    if (r.left < rb.left - 1.5 || r.right > rb.right + 1.5 || r.top < rb.top - 1.5 || r.bottom > rb.bottom + 1.5) fuera.push(nombre(el));
  });
  if (fuera.length) hallazgos.push({ codigo: "desborda", detalle: [...new Set(fuera)].slice(0, 4).join(" ") });

  const cuerpo = bloque.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  const pie = bloque.querySelector<HTMLElement>(".tb-bloque-pie");
  const cab = bloque.querySelector<HTMLElement>(".tb-bloque-cab");
  // En una lámina, la ficha lleva su propio margen dentro de la caja: el pie no va pegado al borde.
  const enFicha = !!celda.closest(".tb-lam-slot.is-ficha");
  if (pie && visible(pie) && !enFicha) {
    const r = pie.getBoundingClientRect();
    if (r.bottom > rb.bottom + 1.5 || rb.bottom - r.bottom > 6 || r.top < rb.top) hallazgos.push({ codigo: "pie", detalle: `a ${Math.round(rb.bottom - r.bottom)} px del borde` });
  }
  // Lámina: el bloque queda dentro del área útil, sin tapar la línea del pie ni el número de página.
  const lamina = celda.closest<HTMLElement>(".tb-lam");
  const pieDeLamina = lamina?.querySelector<HTMLElement>(".tb-lam-pie");
  if (lamina && pieDeLamina) {
    const rl = lamina.getBoundingClientRect();
    const rp = pieDeLamina.getBoundingClientRect();
    if (rb.bottom > rp.top + 1) hallazgos.push({ codigo: "pie_de_lamina", detalle: `${Math.round(rb.bottom - rp.top)} px sobre el pie` });
    else if (rb.top < rl.top + 8) hallazgos.push({ codigo: "pie_de_lamina", detalle: `a ${Math.round(rb.top - rl.top)} px del borde superior` });
  }
  if (cab && visible(cab)) {
    const r = cab.getBoundingClientRect();
    if (r.top < rb.top - 1.5 || r.top - rb.top > 6 || r.bottom > rb.bottom) hallazgos.push({ codigo: "cabecera", detalle: `a ${Math.round(r.top - rb.top)} px del borde` });
    if (pie && visible(pie) && r.bottom > pie.getBoundingClientRect().top + 1) hallazgos.push({ codigo: "montado", detalle: "cabecera sobre el pie" });
  }

  let desplaza = false;
  if (cuerpo) {
    const rcu = cuerpo.getBoundingClientRect();
    const estilo = getComputedStyle(cuerpo);
    desplaza = desplazable(cuerpo) || [...cuerpo.querySelectorAll<HTMLElement>("*")].some((e) => visible(e) && desplazable(e));
    // Contenido del cuerpo: la unión de lo visible, sin recortar.
    let arriba = Infinity;
    let abajo = -Infinity;
    cuerpo.querySelectorAll<HTMLElement>("*").forEach((el) => {
      if (!visible(el)) return;
      if (el.matches("ul, ol, table, dl, svg *, .tb-estado, .tb-cifras, .tb-cifra")) return;
      if (el.children.length && !el.matches("svg, img")) {
        // Un contenedor cuenta por sus hojas; una hoja, por su caja.
        const hoja = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim());
        if (!hoja) return;
      }
      // Lo que una caja interior recorta (una lista con su propio desplazamiento) no cuenta como contenido del cuerpo.
      const r = recortadoDentro(el, cuerpo);
      if (!r) return;
      arriba = Math.min(arriba, r.top);
      abajo = Math.max(abajo, r.bottom);
    });
    if (Number.isFinite(arriba)) {
      const libreArriba = arriba - rcu.top - parseFloat(estilo.paddingTop);
      const libreAbajo = rcu.bottom - parseFloat(estilo.paddingBottom) - abajo;
      // Una tabla, un texto y la ficha técnica se leen desde arriba: su vacío queda debajo, dentro del marco del bloque (C3).
      const anclaArriba = bloque.matches('[data-tipo="tabla"], [data-tipo="texto"], [data-tipo="ficha_tecnica"]');
      if (!anclaArriba && libreAbajo > 56 && libreAbajo > rcu.height / 3 && libreAbajo - libreArriba > 40) {
        hallazgos.push({ codigo: "vacio", detalle: `${Math.round(libreAbajo)} px libres debajo, ${Math.round(Math.max(0, libreArriba))} arriba` });
      }
      // Contenido que no crece con su caja: libre más del 45 % del cuerpo y más de 120 px.
      const interior = rcu.height - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom);
      const ocupado = abajo - arriba;
      // Una lista que llegó al tope de alto por fila (su `max-height`) ya creció lo que la regla permite.
      const enTope = [...cuerpo.querySelectorAll<HTMLElement>(".tb-tabla-marco, .tb-barras, .tb-escala")].some((el) => {
        const tope = parseFloat(getComputedStyle(el).maxHeight);
        return Number.isFinite(tope) && el.getBoundingClientRect().height >= tope - 1;
      });
      if (bloque.matches(LLENAN) && !enTope && !bloque.closest(".tb-lam") && ocupado < interior * 0.55 && interior - ocupado > 120) {
        hallazgos.push({ codigo: "holgado", detalle: `${Math.round(ocupado)} px de contenido en ${Math.round(interior)} px de cuerpo` });
      }
      // Una cifra sola no llena su caja con su alto: crece su letra.
      const num = bloque.matches('[data-tipo="cifra"]') ? bloque.querySelector<HTMLElement>(".tb-cifra-num") : null;
      if (num && !bloque.closest(".tb-lam") && interior > 300 && parseFloat(getComputedStyle(num).fontSize) < 40) {
        hallazgos.push({ codigo: "cifra_chica", detalle: `${getComputedStyle(num).fontSize} en ${Math.round(interior)} px de cuerpo` });
      }
      const recorta = estilo.overflowY !== "visible";
      const declarado = !!cuerpo.dataset.quedan || cuerpo.dataset.recorta === "si";
      if (!desplaza && recorta && !declarado && abajo > rcu.bottom + 2) hallazgos.push({ codigo: "oculto", detalle: `${Math.round(abajo - rcu.bottom)} px sin alcance` });
      if (!recorta && abajo > rb.bottom + 2 && !fuera.length) hallazgos.push({ codigo: "desborda", detalle: `contenido ${Math.round(abajo - rb.bottom)} px bajo el marco` });
    }
  }

  hallazgos.push(...medirDibujos(bloque, cuerpo));
  const finas: string[] = [];
  bloque.querySelectorAll<HTMLElement>(".tb-barras").forEach((lista) => {
    const filas = [...lista.querySelectorAll<HTMLElement>(":scope > .tb-barra")].filter(visible);
    if (filas.length < 2 || bloque.closest(".tb-lam")) return;
    const paso = (filas[filas.length - 1].getBoundingClientRect().top - filas[0].getBoundingClientRect().top) / (filas.length - 1);
    if (paso < 48) return;
    const pista = filas[0].querySelector<HTMLElement>(".tb-barra-pista:not(.con-causa):not(.is-conteo)");
    const valor = filas[0].querySelector<HTMLElement>(".tb-barra-valor");
    const grosor = pista ? pista.getBoundingClientRect().height : 99;
    const letra = valor ? parseFloat(getComputedStyle(valor).fontSize) : 99;
    // Un rótulo de dos líneas hace la fila alta por su texto, no por aire: ahí la barra no tiene que engrosar.
    const rotulo = filas[0].querySelector<HTMLElement>(".tb-barra-rot");
    const lineaDelRotulo = rotulo ? parseFloat(getComputedStyle(rotulo).lineHeight) || 16 : 16;
    if (rotulo && rotulo.getBoundingClientRect().height > lineaDelRotulo * 1.5) return;
    if (grosor < 14 || letra < 15) finas.push(`filas de ${Math.round(paso)} px con barra de ${Math.round(grosor)} px y cifra de ${letra} px`);
  });
  if (finas.length) hallazgos.push({ codigo: "barra_fina", detalle: finas[0] });
  const sinAlto = pistasSinAlto(bloque);
  if (sinAlto.length) hallazgos.push({ codigo: "pista_sin_alto", detalle: `${sinAlto.length}: ${sinAlto[0]}` });
  if (cuerpo) {
    const borde = cuerpo.getBoundingClientRect();
    const cortadas = [...bloque.querySelectorAll<HTMLElement>(".tb-mapa-leyenda > li, .tb-escala-ley > li")].filter((li) => {
      if (!visible(li)) return false;
      const r = li.getBoundingClientRect();
      return r.right > borde.right + 1 || r.left < borde.left - 1;
    });
    if (cortadas.length) hallazgos.push({ codigo: "leyenda_cortada", detalle: `${cortadas.length}: ${(cortadas[0].textContent ?? "").slice(0, 40)}` });
  }
  const llenado = cuerpo && !bloque.closest(".tb-lam") ? medirLlenadoDelMapa(bloque, cuerpo) : null;
  if (llenado) hallazgos.push(llenado);
  hallazgos.push(...medirRotulos(bloque));
  hallazgos.push(...medirMapa(bloque));
  // Lector: si algo se desplaza, el pie dice cuántas filas hay.
  const enLector = !!celda.closest('[data-modo="lector"]') && !lamina;
  if (enLector && bloque.querySelector('[data-desplaza="si"]') && bloque.querySelector(".tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li, .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr, .tb-calor-fila")) {
    if (!/\d+ (opciones|opción|filas|fila|preguntas|pregunta|áreas|área)\b/.test(pie?.textContent ?? "")) hallazgos.push({ codigo: "sin_cuenta", detalle: (pie?.textContent ?? "sin pie").slice(0, 60) });
  }

  // Textos: cortados sin `title`, partidos en demasiadas líneas, y montados entre sí.
  const textos = conTexto(bloque);
  const cortados: string[] = [];
  const columnas: string[] = [];
  const cajas: { el: HTMLElement; r: DOMRect }[] = [];
  for (const el of textos) {
    const s = getComputedStyle(el);
    const recorta = s.overflowX !== "visible" || s.overflowY !== "visible";
    if (recorta && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
      // El nombre de un área sobre el mapa no recibe el puntero: su texto entero está en el detalle del área y en la lista.
      if (!el.closest("[title], .tb-mapa-rot") && !/(auto|scroll)/.test(s.overflowY + s.overflowX)) cortados.push(nombre(el));
    }
    const linea = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3;
    const texto = (el.textContent ?? "").trim();
    const rt = rectDeTexto(el, bloque);
    if (rt && texto.length > 8 && texto.length < 140 && rt.height > linea * 4.5 && !el.matches(".tb-texto p, .tb-hallazgo, .tb-hallazgo p, .tb-estado-causa")) columnas.push(nombre(el));
    if (rt && !el.closest(".tb-detalle")) cajas.push({ el, r: rt });
  }
  // Líneas partidas: el texto cruza el borde inferior de la caja que lo recorta y esa caja no desvanece su borde.
  const partidos: string[] = [];
  const sinPuntos: string[] = [];
  for (const el of textos) {
    if (el.closest(".tb-detalle")) continue;
    const s = getComputedStyle(el);
    if (s.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis" && (s.webkitLineClamp === "none" || s.webkitLineClamp === "")) sinPuntos.push(nombre(el));
    const rango = document.createRange();
    rango.selectNodeContents(el);
    // Las líneas que el propio elemento oculta (recorte a dos líneas) no se ven: no cuentan.
    const propio = el.getBoundingClientRect();
    const recortaLineas = s.overflowY !== "visible";
    const lineas = [...rango.getClientRects()].filter((r) => r.width > 0.5 && r.height > 4 && (!recortaLineas || r.bottom <= propio.bottom + 2));
    if (!lineas.length) continue;
    for (let p = el.parentElement; p && bloque.contains(p); p = p.parentElement) {
      const sp = getComputedStyle(p);
      if (sp.overflowY === "visible") continue;
      // `overflow: clip` con margen recorta más afuera que la caja.
      const margen = sp.overflowY === "clip" ? parseFloat(sp.overflowClipMargin) || 0 : 0;
      const borde = p.getBoundingClientRect().bottom + margen;
      const desvanece = sp.maskImage !== "none" && sp.maskImage !== "";
      if (!desvanece && lineas.some((r) => r.top < borde - 3 && r.bottom > borde + 3)) partidos.push(nombre(el));
      break;
    }
  }
  if (partidos.length) hallazgos.push({ codigo: "partido", detalle: [...new Set(partidos)].slice(0, 4).join(" ") });
  if (sinPuntos.length) hallazgos.push({ codigo: "sin_puntos", detalle: [...new Set(sinPuntos)].slice(0, 4).join(" ") });
  if (cortados.length) hallazgos.push({ codigo: "cortado", detalle: [...new Set(cortados)].slice(0, 4).join(" ") });
  if (columnas.length) hallazgos.push({ codigo: "columna", detalle: [...new Set(columnas)].slice(0, 4).join(" ") });
  const pisados: string[] = [];
  for (let i = 0; i < cajas.length && pisados.length < 4; i += 1) {
    for (let j = i + 1; j < cajas.length; j += 1) {
      const a = cajas[i];
      const b = cajas[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (sePisan(a.r, b.r)) {
        pisados.push(`${nombre(a.el)} con ${nombre(b.el)}`);
        break;
      }
    }
  }
  if (pisados.length) hallazgos.push({ codigo: "montado", detalle: [...new Set(pisados)].slice(0, 3).join("; ") });
  hallazgos.push(...conTodoAlPuntero(() => medirLectura(bloque, cuerpo, pie)));

  const estado = cuerpo?.querySelector<HTMLElement>(":scope > .tb-estado-vacio:not(.tb-bloque-chico) > .tb-estado-titulo");
  return {
    clave, declarado, medido, desplaza, crecio: Math.max(0, Math.round(rc.height - declarado.alto)), quedan: Number(cuerpo?.dataset.quedan ?? 0), desvanece: cuerpo?.dataset.recorta === "si", estadoChico: [...bloque.querySelectorAll("[data-tb-chico]")].some(visible), hallazgos,
    ...(celda.dataset.arnesRegla ? { regla: celda.dataset.arnesRegla } : {}),
    dibujado: bloque.dataset.tipo,
    ...(estado ? { sinCapacidad: (estado.textContent ?? "").trim() } : {}),
  }; // prettier-ignore
}

/** Mide todas las celdas de la hoja. */
export function medirHoja(raiz: ParentNode = document): MedidaDeCelda[] {
  return [...raiz.querySelectorAll<HTMLElement>("[data-arnes-clave]")].map((celda) => {
    // El contraste mira qué hay bajo cada texto (`elementsFromPoint`), que solo ve lo que está en la ventana.
    celda.scrollIntoView({ block: "start" });
    return medirCelda(celda);
  });
}

/**
 * Mide con todo al alcance del puntero: `elementsFromPoint` salta lo que lleva `pointer-events: none` (un relleno, una
 * trama), y eso es justo lo que queda bajo un texto. La regla se quita al terminar.
 */
export function conTodoAlPuntero<T>(medir: () => T): T {
  const regla = document.createElement("style");
  regla.textContent = "* { pointer-events: auto !important; }";
  document.head.append(regla);
  try {
    return medir();
  } finally {
    regla.remove();
  }
}

/** Filas que declara una celda de la página por su `grid-row` ("3 / span 4"). */
function filasDeLaCelda(celda: HTMLElement): number {
  const m = /span\s+(\d+)/.exec(celda.style.gridRow);
  return m ? Number(m[1]) : 1;
}

/**
 * La PÁGINA REAL (Vista previa de la app y tablero publicado), no el arnés: cada celda de `.tb-rejilla` que monta
 * `PaginaRender`, con lo que declara su rejilla (filas de 36 px y separación de 12) como alto de partida, más la
 * rejilla entera (`fila_abierta`, `celda_vacia`). Agrega un código que solo la página real puede dar:
 * - `alto_no_repartido`: la celda mide más de 24 px por encima del alto con que el bloque reparte su contenido
 *   (`--tb-alto-px`); las barras quedan finas y la cifra chica en una caja alta aunque el arnés diga que llenan.
 */
export function medirPagina(raiz: ParentNode = document): MedidaDeCelda[] {
  const rejillas = [...raiz.querySelectorAll<HTMLElement>(".tb-pagina .tb-rejilla:not(.is-vacia)")];
  const out: MedidaDeCelda[] = [];
  for (const rejilla of rejillas) {
    for (const celda of rejilla.querySelectorAll<HTMLElement>(":scope > .tb-celda")) {
      const filas = filasDeLaCelda(celda);
      const bloque = celda.querySelector<HTMLElement>(".tb-bloque");
      const tipo = bloque?.dataset.tipo ?? "?";
      const declarado = { ancho: Math.round(celda.getBoundingClientRect().width), alto: filas * 36 + (filas - 1) * 12 };
      const medida = medirCelda(celda, { clave: `pagina|${celda.dataset.bloque ?? "?"}|${tipo}`, declarado });
      // Las filas crecen con el contenido: medir más de lo declarado no es un fallo en la página.
      medida.hallazgos = medida.hallazgos.filter((h) => h.codigo !== "crece");
      const reparte = bloque ? parseFloat(getComputedStyle(bloque).getPropertyValue("--tb-alto-px")) : NaN;
      if (Number.isFinite(reparte) && celda.offsetHeight - reparte > 24) {
        medida.hallazgos.push({ codigo: "alto_no_repartido", detalle: `celda de ${celda.offsetHeight} px, reparte ${Math.round(reparte)} px` });
      }
      out.push(medida);
    }
    rejilla.dataset.arnesRejilla ??= `pagina|${rejilla.dataset.qaGeometryGroup ?? "?"}`;
    for (const c of rejilla.querySelectorAll<HTMLElement>(":scope > .tb-celda")) c.dataset.arnesClave ??= `pagina|${c.dataset.bloque ?? "?"}`;
  }
  return [...out, ...medirRejillas(raiz)];
}

/**
 * Rejillas de página del arnés (`data-arnes-rejilla`): cada bloque baja hasta el borde de su fila (o hasta el bloque que
 * tiene debajo) y ninguna fila deja columnas sin bloque. Se devuelven como una medida más, con la clave de la rejilla.
 */
export function medirRejillas(raiz: ParentNode = document): MedidaDeCelda[] {
  return [...raiz.querySelectorAll<HTMLElement>("[data-arnes-rejilla]")].map((rejilla) => {
    const rr = rejilla.getBoundingClientRect();
    const celdas = [...rejilla.querySelectorAll<HTMLElement>(":scope > .tb-celda")].map((el) => ({ el, r: el.getBoundingClientRect() }));
    const orden = [...celdas].sort((a, b) => a.r.top - b.r.top);
    const bandas: (typeof celdas)[] = [];
    let fin = -Infinity;
    for (const c of orden) {
      if (!bandas.length || c.r.top >= fin - 1) {
        bandas.push([c]);
        fin = c.r.bottom;
      } else {
        bandas[bandas.length - 1].push(c);
        fin = Math.max(fin, c.r.bottom);
      }
    }
    const abiertas: string[] = [];
    const vacias: string[] = [];
    bandas.forEach((banda, i) => {
      const borde = Math.max(...banda.map((c) => c.r.bottom));
      for (const c of banda) {
        const conDebajo = banda.some((o) => o !== c && o.r.top >= c.r.bottom - 1 && o.r.left < c.r.right - 1 && c.r.left < o.r.right - 1);
        if (!conDebajo && borde - c.r.bottom > 2) abiertas.push(`${c.el.dataset.arnesClave ?? "?"} a ${Math.round(borde - c.r.bottom)} px del borde`);
      }
      const tramos = banda.map((c) => [c.r.left, c.r.right] as const).sort((a, b) => a[0] - b[0]);
      let cubierto = 0;
      let hasta = rr.left;
      for (const [a, b] of tramos) {
        if (b > hasta) {
          cubierto += b - Math.max(a, hasta);
          hasta = b;
        }
      }
      const huecos = rr.width - cubierto - (tramos.length - 1) * 12;
      if (huecos > 24) vacias.push(`fila ${i + 1}: ${Math.round(huecos)} px sin bloque`);
    });
    const hallazgos: Hallazgo[] = [];
    if (abiertas.length) hallazgos.push({ codigo: "fila_abierta", detalle: abiertas.slice(0, 4).join("; ") });
    if (vacias.length) hallazgos.push({ codigo: "celda_vacia", detalle: vacias.join("; ") });
    const medido = { ancho: Math.round(rr.width), alto: Math.round(rr.height) };
    return { clave: rejilla.dataset.arnesRejilla ?? "", declarado: medido, medido, desplaza: false, crecio: 0, estadoChico: false, quedan: 0, desvanece: false, hallazgos };
  });
}
