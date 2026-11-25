/**
 * La partida en pantalla (`partir.ts`): cuando un gráfico de la escena pasa de sin comparar a comparado, o vuelve, se
 * anima con la animación del tablero (`tema.animacion_comparar`; la app y el visor publicado, igual).
 *
 * - Después de cada pintura quieta se guarda una instantánea del dibujo: sus marcas (barras, tramos, celdas, puntos,
 *   rayas, arcos) con su caja y su color, sus textos y una copia del dibujo.
 * - Al cambiar de estado, antes de pintar, la copia del dibujo anterior queda encima y el nuevo se oculta; en el cuadro
 *   siguiente (ya ajustado a su caja) se leen sus marcas y sus textos, se arma la transición y una capa de dibujo pinta
 *   cada cuadro hasta el final. Las marcas reales se muestran al terminar.
 * - Los textos que siguen (los de la pregunta) viajan de su sitio al nuevo; los demás de la copia se apagan en 80 ms y
 *   los nuevos entran al final, las cifras ya finales y sin contar.
 *
 * Mide cajas con `getBoundingClientRect` relativas al lugar del gráfico y divididas por la escala del marco: el marco
 * escalado y la letra del bloque afectan a las dos cajas por igual. No anima si el lugar está volando (entre escenas):
 * entonces la caja estaría cambiando.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { animacionAlComparar } from "../modelo/normalizar";
import type { AnimacionComparar, ValorDeTema } from "../modelo/tipos";
import { animacionQueToca, DUR, ESPERA, entradaDelTexto, estadoEn, textosQueSiguen, transicion, trazoDelArco, type Color, type FormaDeLaPartida, type Marca, type TextoDelDibujo } from "./partir";

type Caja = { x: number; y: number; w: number; h: number };

/** Lo que se guarda de un dibujo quieto para partir desde él. */
type Instantanea = {
  estado: string;
  marcas: Marca[];
  textos: TextoDelDibujo[];
  /**
   * Copia del lugar con su dibujo, con sus marcas y textos marcados (`data-pt`): el lugar lleva lo que el ajuste le
   * puso (letra, aire entre filas, compactado), así la copia se ve igual que el dibujo que se fue.
   */
  copia: HTMLElement;
  forma: FormaDeLaPartida | null;
};

/** Cómo marca la escena la forma de un comparado (`data-forma-comparada`) y la forma de la partida que le toca. */
const FORMA_DE_LA_MARCA: Readonly<Record<string, FormaDeLaPartida>> = {
  agrupadas: "pegadas",
  apiladas: "apiladas",
  calor: "calor",
  "calor-girado": "calorGirado",
  puntos: "puntos",
  lista: "lista",
  cifras: "cifras",
  donas: "donas",
  tabla: "tabla",
  superpuestas: "superpuestas",
};

// --- Lectura del dibujo -----------------------------------------------------------------------------------------

/** Animaciones que terminan (una barra que crece, una entrada); las que no terminan (la señal de espera) no cuentan. */
const finitas = (el: Element, subarbol: boolean): Animation[] =>
  typeof (el as HTMLElement).getAnimations === "function"
    ? (el as HTMLElement).getAnimations({ subtree: subarbol }).filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity)
    : [];
const enCurso = (el: Element): Animation[] => finitas(el, true);
/** El lugar entero vuela (entre escenas): su caja está cambiando y no se parte. */
const volando = (el: Element): boolean => finitas(el, false).length > 0;

function color(texto: string): Color {
  const n = texto.match(/[\d.]+/g)?.map(Number) ?? [];
  return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n.length > 3 ? (n[3] ?? 1) : 1];
}

type Lector = { caja: (el: Element) => Caja };

function lectorDe(slot: HTMLElement): Lector {
  const rs = slot.getBoundingClientRect();
  const k = slot.offsetWidth > 0 ? rs.width / slot.offsetWidth || 1 : 1;
  return {
    caja: (el) => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - rs.left) / k, y: (r.top - rs.top) / k, w: r.width / k, h: r.height / k };
    },
  };
}

const NADA = { cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0 };

function rect(L: Lector, el: Element, k: string, rol: Marca["rol"], extra: Partial<Marca> = {}, relleno?: string): Marca {
  const c = L.caja(el);
  const cs = getComputedStyle(el);
  const r = parseFloat(cs.borderTopLeftRadius) || 0;
  return { k, f: "rect", rol, ...c, r: Math.min(r, c.w / 2, c.h / 2), ...NADA, fill: color(relleno ?? cs.backgroundColor), op: 1, ...extra };
}

/** Un arco de una dona (círculo con `pathLength` 100, trazo discontinuo que empieza arriba). */
function arco(L: Lector, circulo: SVGCircleElement, svg: SVGSVGElement, k: string, rol: Marca["rol"], extra: Partial<Marca> = {}): Marca | null {
  const caja = L.caja(svg);
  const vb = svg.viewBox.baseVal;
  const e = vb && vb.width > 0 ? Math.min(caja.w / vb.width, caja.h / vb.height) : 1;
  const cx = caja.x + caja.w / 2;
  const cy = caja.y + caja.h / 2;
  const radio = Number(circulo.getAttribute("r") ?? 0) * e;
  const grosor = Number(circulo.getAttribute("stroke-width") ?? 0) * e;
  const desde = circulo.dataset.cmpDesde !== undefined ? Number(circulo.dataset.cmpDesde) : 25 - Number(circulo.getAttribute("stroke-dashoffset") ?? 25);
  const largo = circulo.dataset.cmpLargo !== undefined ? Number(circulo.dataset.cmpLargo) : Number((circulo.getAttribute("stroke-dasharray") ?? "0").split(/[\s,]+/)[0]);
  if (!(largo > 0)) return null;
  const a0 = (desde / 100) * Math.PI * 2;
  const a1 = a0 + (largo / 100) * Math.PI * 2;
  return { k, f: "arc", rol, x: cx - radio, y: cy - radio, w: 2 * radio, h: 2 * radio, r: 0, cx, cy, r0: radio - grosor / 2, r1: radio + grosor / 2, a0, a1, fill: color(getComputedStyle(circulo).stroke), op: 1, ...extra };
}

/** Los tramos de una barra apilada: cada capa llega hasta su fin acumulado; el tramo va del fin de la anterior al suyo. */
function tramos(L: Lector, pista: Element, clave: (i: number) => string, rol: Marca["rol"], extra: (i: number) => Partial<Marca>): { m: Marca; el: Element }[] {
  const out: { m: Marca; el: Element }[] = [];
  let fin: number | null = null;
  pista.querySelectorAll(".tb-tramo-capa > .tb-tramo-relleno").forEach((el, i) => {
    const m = rect(L, el, clave(i), rol, extra(i));
    const desde = fin ?? m.x;
    const hasta = m.x + m.w;
    fin = Math.max(desde, hasta);
    if (hasta - desde > 0.5) out.push({ m: { ...m, x: desde, w: hasta - desde, r: 0 }, el });
  });
  return out;
}

const claveDeColor = (c: Color) => `c${Math.round(c[0])}.${Math.round(c[1])}.${Math.round(c[2])}`;

/** Las marcas del dibujo con su elemento: las de un gráfico sin comparar (barras, escala, dona) o las de un comparado. */
function marcasDe(slot: HTMLElement, lam: HTMLElement): { m: Marca; el: Element }[] {
  const L = lectorDe(slot);
  const out: { m: Marca; el: Element }[] = [];
  const poner = (m: Marca | null, el: Element) => {
    if (m && m.w + m.h > 0.5) out.push({ m, el });
  };
  // Sin comparar: barras (una por respuesta), la escala de una pregunta (sus tramos) y la dona (sus arcos).
  lam.querySelectorAll<HTMLElement>(".tb-barras > .tb-barra[data-ancla]").forEach((fila) => {
    const r = fila.querySelector(".tb-barra-relleno");
    if (r) poner(rect(L, r, `o:${fila.dataset.ancla}|t`, "total"), r);
  });
  const escala = lam.querySelector(".tb-escala .tb-tramos");
  if (escala && !lam.querySelector(".tb-comparado-apiladas")) for (const x of tramos(L, escala, (i) => `o:#${i}|t`, "total", () => ({}))) out.push(x);
  lam.querySelectorAll<SVGCircleElement>(".tb-dona-arco:not(.is-otras)").forEach((c) => {
    const svg = c.ownerSVGElement;
    if (!svg) return;
    const m = arco(L, c, svg, "", "total");
    if (m) poner({ ...m, k: `o:${claveDeColor(m.fill)}|t` }, c);
  });
  // Comparado: barras pegadas, con su raya del Total.
  lam.querySelectorAll<HTMLElement>(".tb-comparado-pegadas > .tb-agrupada[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    fila.querySelectorAll(".tb-agrupada-fila").forEach((g, j) => {
      const r = g.querySelector(".tb-agrupada-relleno");
      if (r) poner(rect(L, r, `d:${cod}|${j}`, "dato", { nace: `o:${cod}|t`, g: j }), r);
      const raya = g.querySelector(".tb-comparado-raya");
      if (raya) poner(rect(L, raya, `r:${cod}|${j}`, "raya", { nace: `o:${cod}|t` }), raya);
    });
  });
  // Comparado: barras apiladas (la fila del Total y una por grupo).
  lam.querySelectorAll(".tb-comparado-apiladas > .tb-cruce-fila").forEach((fila, f) => {
    const pista = fila.querySelector(".tb-tramos");
    if (!pista) return;
    const total = fila.classList.contains("is-total");
    const j = total ? -1 : lam.querySelector(".tb-comparado-apiladas > .tb-cruce-fila.is-total") ? f - 1 : f;
    for (const x of tramos(L, pista, (i) => (total ? `o:#${i}|t` : `d:#${i}|${j}`), total ? "total" : "dato", (i) => (total ? {} : { nace: `o:#${i}|t`, g: j }))) out.push(x);
  });
  // Comparado: mapa de calor (derecho: respuestas en filas; girado: grupos en filas).
  lam.querySelectorAll<HTMLElement>(".tb-comparado-calor:not(.tb-comparado-girado) > .tb-calor-fila[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    let j = 0;
    fila.querySelectorAll(".tb-calor-celda").forEach((c) => {
      if (c.classList.contains("is-total")) poner(rect(L, c, `o:${cod}|t`, "total"), c);
      else {
        poner(rect(L, c, `d:${cod}|${j}`, "dato", { nace: `o:${cod}|t`, g: j }), c);
        j += 1;
      }
    });
  });
  const girado = lam.querySelector(".tb-comparado-girado");
  if (girado) {
    const cods = [...girado.querySelectorAll<HTMLElement>(":scope > .tb-calor-col")].map((c) => c.dataset.ancla ?? "");
    let j = 0;
    girado.querySelectorAll(":scope > .tb-calor-fila").forEach((fila) => {
      const total = fila.classList.contains("is-total");
      fila.querySelectorAll(".tb-calor-celda").forEach((c, i) => poner(rect(L, c, total ? `o:${cods[i]}|t` : `d:${cods[i]}|${j}`, total ? "total" : "dato", total ? {} : { nace: `o:${cods[i]}|t`, g: j }), c));
      if (!total) j += 1;
    });
  }
  // Comparado: puntos, con su hilo y la raya del Total.
  lam.querySelectorAll<HTMLElement>(".tb-puntos-fila[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    const raya = fila.querySelector(".tb-puntos-total");
    if (raya) poner(rect(L, raya, `r:${cod}|t`, "raya", { nace: `o:${cod}|t` }), raya);
    const hilo = fila.querySelector(".tb-puntos-hilo");
    if (hilo) poner(rect(L, hilo, `h:${cod}`, "hilo", { nace: `o:${cod}|t` }), hilo);
    fila.querySelectorAll<HTMLElement>(".tb-puntos-punto").forEach((p) => {
      const j = Number(p.dataset.cmpG ?? 0);
      const fig = p.querySelector(".tb-cmp-marca-fig");
      const m = rect(L, p, `d:${cod}|${j}`, "dato", { nace: `o:${cod}|t`, g: j }, fig ? getComputedStyle(fig).fill : undefined);
      poner({ ...m, r: Math.min(m.w, m.h) / 2 }, p);
    });
  });
  // Comparado: donas (el anillo de cada grupo, el fino del Total dentro y el del Total suelto).
  lam.querySelectorAll<SVGSVGElement>("svg[data-cmp-anillo]").forEach((svg) => {
    const j = svg.dataset.cmpAnillo === "total" ? null : Number(svg.dataset.cmpAnillo);
    svg.querySelectorAll<SVGCircleElement>(".tb-donas-grupo .tb-donas-arco").forEach((c) => {
      const m = arco(L, c, svg, "", "dato", { g: j ?? 0 });
      if (m) poner({ ...m, k: `d:${claveDeColor(m.fill)}|${j}`, nace: `o:${claveDeColor(m.fill)}|t` }, c);
    });
    svg.querySelectorAll<SVGCircleElement>(".tb-donas-total .tb-donas-arco").forEach((c) => {
      const m = arco(L, c, svg, "", j === null ? "total" : "totalg");
      if (m) poner(j === null ? { ...m, k: `o:${claveDeColor(m.fill)}|t` } : { ...m, k: `f:${claveDeColor(m.fill)}|${j}`, nace: `o:${claveDeColor(m.fill)}|t` }, c);
    });
  });
  return out;
}

/** Los textos del dibujo: cada elemento con texto propio a la vista, fuera de los dibujos SVG y de lo que es solo para el lector. */
function textosDe(slot: HTMLElement, lam: HTMLElement): { t: TextoDelDibujo; el: HTMLElement }[] {
  const L = lectorDe(slot);
  const out: { t: TextoDelDibujo; el: HTMLElement }[] = [];
  lam.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el instanceof SVGElement || el.closest("svg, .tb-solo-lector, [hidden]")) return;
    const propio = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
    if (!propio) return;
    const c = L.caja(el);
    if (c.w < 0.5 || c.h < 0.5) return;
    out.push({ t: { texto: el.textContent?.trim() ?? propio, x: c.x, y: c.y }, el });
  });
  return out;
}

const lamDe = (slot: HTMLElement): HTMLElement | null => slot.querySelector<HTMLElement>(":scope > .tb-lam-bloque");

function instantanea(slot: HTMLElement, estado: string): Instantanea | null {
  const lam = lamDe(slot);
  if (!lam) return null;
  const marcas = marcasDe(slot, lam);
  const textos = textosDe(slot, lam);
  marcas.forEach((x, i) => (x.el as HTMLElement).setAttribute("data-pt", `m${i}`));
  textos.forEach((x, i) => x.el.setAttribute("data-pt", `t${i}`));
  // La copia no es un lugar de la escena: sin `tb-esc-bloque` ni sus datos, nadie la cuenta ni la ajusta como bloque.
  // Lleva el aire y la alineación del lugar escritos, para verse igual que el dibujo que se fue.
  const copia = document.createElement("div");
  copia.className = slot.className.replace(/\btb-esc-bloque\b/, "").trim();
  const cs = getComputedStyle(slot);
  Object.assign(copia.style, { position: "absolute", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: cs.gap, padding: cs.padding });
  const copiaDelDibujo = lam.cloneNode(true) as HTMLElement;
  copiaDelDibujo.style.alignItems = getComputedStyle(lam).alignItems;
  // Ningún estilo lee el tipo del lugar del dibujo; quien cuenta gráficos sí: la copia no dice el suyo.
  copiaDelDibujo.removeAttribute("data-tipo");
  copia.appendChild(copiaDelDibujo);
  lam.querySelectorAll("[data-pt]").forEach((el) => el.removeAttribute("data-pt"));
  copia.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  const forma = slot.dataset.formaComparada ? (FORMA_DE_LA_MARCA[slot.dataset.formaComparada] ?? null) : null;
  return { estado, marcas: marcas.map((x) => x.m), textos: textos.map((x) => x.t), copia, forma };
}

// --- La partida -------------------------------------------------------------------------------------------------

const SVG = "http://www.w3.org/2000/svg";
const CURVA = "cubic-bezier(0.2, 0, 0, 1)";

type EnCurso = { fin: () => void };

/** Pinta una marca en su nodo de la capa de dibujo. */
function pintar(nodo: SVGRectElement | SVGPathElement, m: Marca): void {
  const fill = `rgb(${Math.round(m.fill[0])} ${Math.round(m.fill[1])} ${Math.round(m.fill[2])})`;
  nodo.setAttribute("fill", fill);
  nodo.setAttribute("fill-opacity", String(Math.max(0, Math.min(1, m.op * m.fill[3]))));
  if (nodo instanceof SVGRectElement) {
    nodo.setAttribute("x", String(m.x));
    nodo.setAttribute("y", String(m.y));
    nodo.setAttribute("width", String(Math.max(0, m.w)));
    nodo.setAttribute("height", String(Math.max(0, m.h)));
    nodo.setAttribute("rx", String(Math.max(0, Math.min(m.r, m.w / 2, m.h / 2))));
  } else nodo.setAttribute("d", trazoDelArco(m));
}

/** La copia del lugar con el dibujo anterior, encima del lugar y en su misma caja. */
function ponerCopia(slot: HTMLElement, a: Instantanea): HTMLElement {
  const c = a.copia.cloneNode(true) as HTMLElement;
  c.classList.add("tb-partida-copia");
  c.setAttribute("aria-hidden", "true");
  c.setAttribute("inert", "");
  Object.assign(c.style, { left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "4" });
  slot.appendChild(c);
  return c;
}

/**
 * Corre la partida de `a` (el dibujo anterior) al dibujo nuevo que ya está en el lugar. `ida`: de sin comparar a
 * comparado. Devuelve cómo terminarla antes de tiempo.
 */
function correr(slot: HTMLElement, a: Instantanea, ida: boolean, pedida: AnimacionComparar, movimientoReducido: boolean, alTerminar: () => void, otraForma = false): EnCurso {
  const lam = lamDe(slot);
  const copia = ponerCopia(slot, a);
  if (lam) lam.style.visibility = "hidden";
  let cuadro = 0;
  let listo = false;
  const limpiezas: (() => void)[] = [];
  const fin = () => {
    if (listo) return;
    listo = true;
    cancelAnimationFrame(cuadro);
    for (const l of limpiezas.splice(0)) l();
    copia.remove();
    if (lam) lam.style.visibility = "";
    alTerminar();
  };
  cuadro = requestAnimationFrame(() => {
    if (listo || !lam) return fin();
    lam.style.visibility = "";
    // El dibujo nuevo ya está ajustado a su caja: sus primeras pinturas (barras que crecen desde el eje) terminan ya.
    for (const x of finitas(lam, true)) x.finish();
    const nuevas = marcasDe(slot, lam);
    const textos = textosDe(slot, lam);
    // Otra forma ("Ver como"): el dibujo anterior sale en 90 ms y el nuevo entra después (diseño, sección 4).
    const forma = otraForma ? null : ida ? (slot.dataset.formaComparada ? (FORMA_DE_LA_MARCA[slot.dataset.formaComparada] ?? null) : null) : a.forma;
    const animacion = animacionQueToca(pedida, Math.max(a.marcas.length, nuevas.length), movimientoReducido);
    const T = forma ? transicion(a.marcas, nuevas.map((x) => x.m), animacion, forma, ida) : transicion([], [], "fundido", "pegadas", ida);
    const fundido = animacion === "fundido" || !forma;
    const zoom = parseFloat(getComputedStyle(lam).zoom) || 1;
    const anima = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => {
      if (typeof (el as HTMLElement).animate !== "function") return;
      const an = (el as HTMLElement).animate(kf, { fill: "backwards", ...o });
      // Cancelarla al terminar antes de tiempo rechaza su `finished`: es lo pedido, no un error.
      Promise.resolve(an.finished).catch(() => undefined);
      limpiezas.push(() => an.cancel());
    };
    if (fundido) {
      anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: "linear", fill: "forwards" });
      anima(lam, [{ opacity: 0 }, { opacity: 1 }], { delay: 102, duration: DUR.fundido - 102, easing: "linear" });
      const t = window.setTimeout(fin, DUR.fundido + 20);
      limpiezas.push(() => window.clearTimeout(t));
      return;
    }
    // La capa de dibujo: una figura por pista, con su color, que cada cuadro vuelve a calcular.
    const capa = document.createElementNS(SVG, "svg");
    capa.setAttribute("class", "tb-partida-capa");
    capa.setAttribute("aria-hidden", "true");
    capa.setAttribute("width", String(slot.offsetWidth));
    capa.setAttribute("height", String(slot.offsetHeight));
    capa.setAttribute("viewBox", `0 0 ${slot.offsetWidth} ${slot.offsetHeight}`);
    Object.assign(capa.style, { position: "absolute", left: "0", top: "0", overflow: "visible", pointerEvents: "none", zIndex: "5" });
    const nodos = T.pistas.map((p) => {
      const n = document.createElementNS(SVG, p.kf[0]?.m.f === "arc" ? "path" : "rect");
      capa.appendChild(n);
      return n;
    });
    slot.appendChild(capa);
    limpiezas.push(() => capa.remove());
    // Las marcas reales se ocultan hasta el final; las de la copia, desde ya (las pinta la capa).
    for (const x of nuevas) (x.el as HTMLElement).style.visibility = "hidden";
    limpiezas.push(() => nuevas.forEach((x) => ((x.el as HTMLElement).style.visibility = "")));
    copia.querySelectorAll<HTMLElement>('[data-pt^="m"]').forEach((el) => (el.style.visibility = "hidden"));
    // Los textos: los que siguen viajan; los demás de la copia se apagan y los nuevos entran al final.
    const siguen = textosQueSiguen(a.textos, textos.map((x) => x.t));
    const conArcos = a.marcas.some((m) => m.f === "arc") || nuevas.some((x) => x.m.f === "arc");
    const dur = T.dur;
    const conTexto = new Set<Element>();
    textos.forEach((x, j) => {
      const i = siguen.get(j);
      if (i === undefined) return;
      const de = a.textos[i];
      copia.querySelector<HTMLElement>(`[data-pt="t${i}"]`)?.style.setProperty("visibility", "hidden");
      // Se suma a la transformación propia del texto (un rótulo centrado sobre su punto conserva la suya).
      anima(x.el, [{ transform: `translate(${(de.x - x.t.x) / zoom}px, ${(de.y - x.t.y) / zoom}px)` }, { transform: "translate(0px, 0px)" }], { delay: ida ? 0 : ESPERA, duration: dur - ESPERA, easing: CURVA, composite: "add" });
      for (let e: Element | null = x.el; e && e !== lam; e = e.parentElement) conTexto.add(e);
    });
    anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" });
    // Lo nuevo que no viaja entra al final: cada rama sin un texto que viaja, entera; las que tienen uno, por partes.
    const entrar = (el: Element) => {
      if (conTexto.has(el)) {
        for (const h of el.children) entrar(h);
        return;
      }
      const texto = el.textContent?.trim() ?? "";
      const e = entradaDelTexto(texto, dur, conArcos);
      anima(el, [{ opacity: 0 }, { opacity: 1 }], { delay: e.desde, duration: e.hasta - e.desde, easing: "linear" });
    };
    for (const h of lam.children) entrar(h);
    const inicio = performance.now();
    const paso = () => {
      const t = performance.now() - inicio;
      if (t >= dur) return fin();
      T.pistas.forEach((p, i) => {
        const n = nodos[i];
        const m = estadoEn(p, t);
        if (!m || m.op <= 0.004) n.setAttribute("display", "none");
        else {
          n.removeAttribute("display");
          pintar(n as SVGRectElement | SVGPathElement, m);
        }
      });
      cuadro = requestAnimationFrame(paso);
    };
    paso();
  });
  return { fin };
}

export type OpcionesDePartida = {
  /** El estado del dibujo: sin comparar o comparado, con su forma y su bloque. Un cambio dispara la partida. */
  estado: string;
  comparado: boolean;
  tema: Readonly<Record<string, ValorDeTema>> | null;
  movimientoReducido: boolean;
  /** El lugar se ve y dibuja su gráfico (no es un lugar atenuado ni está oculto). */
  activa: boolean;
};

export function usePartida(ref: RefObject<HTMLElement | null>, { estado, comparado, tema, movimientoReducido, activa }: OpcionesDePartida): void {
  const ultima = useRef<Instantanea | null>(null);
  const previo = useRef<{ estado: string; comparado: boolean } | null>(null);
  const curso = useRef<EnCurso | null>(null);
  const pedida = tema ? animacionAlComparar(tema) : "vuelo";

  // Antes de pintar: si cambió entre sin comparar y comparado, parte desde la instantánea del dibujo anterior.
  useLayoutEffect(() => {
    const slot = ref.current;
    const antes = previo.current;
    previo.current = { estado, comparado };
    if (!slot || !activa || !antes || antes.estado === estado) return;
    curso.current?.fin();
    const a = ultima.current;
    ultima.current = null;
    // Entre sin comparar y comparado, la partida; de una forma comparada a otra ("Ver como"), el fundido.
    const otraForma = antes.comparado && comparado;
    if (!a || a.estado !== antes.estado || (antes.comparado === comparado && !otraForma) || volando(slot)) return;
    curso.current = correr(
      slot,
      a,
      comparado,
      pedida,
      movimientoReducido,
      () => {
        curso.current = null;
      },
      otraForma,
    );
  });

  // Después de cada pintura quieta, la instantánea del dibujo (cuando terminan sus animaciones).
  useEffect(() => {
    const slot = ref.current;
    if (!slot || !activa) return undefined;
    let vivo = true;
    let cuadro = 0;
    const tomar = () => {
      if (!vivo) return;
      if (curso.current || enCurso(slot).length) {
        cuadro = window.setTimeout(tomar, 120);
        return;
      }
      ultima.current = instantanea(slot, estado);
    };
    cuadro = window.setTimeout(tomar, 0);
    return () => {
      vivo = false;
      window.clearTimeout(cuadro);
    };
  });

  useEffect(() => () => curso.current?.fin(), []);
}
