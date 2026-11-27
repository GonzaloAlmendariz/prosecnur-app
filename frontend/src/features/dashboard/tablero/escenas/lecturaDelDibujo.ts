/**
 * Lectura del dibujo de un lugar de la escena para la partida (`usePartida.ts`): sus marcas (barras, tramos, celdas,
 * puntos, rayas, arcos y contornos) con su caja y su color, sus cifras con clave y sus textos. Todo en píxeles del
 * lugar, sin la escala del marco: el marco escalado y la letra del bloque afectan a las dos cajas por igual.
 *
 * Claves (lo que empareja una marca de un dibujo con la del otro, nunca su posición):
 * - `o:<respuesta>|t`: la marca de la respuesta sin comparar o la del Total.
 * - `d:<respuesta>|<grupo>`: la de un grupo, que nace (`nace`) de la del Total. El grupo es su código
 *   (`data-cmp-grupos` del lugar, en el orden en que se dibujan); la respuesta, el código de su opción (`data-ancla`,
 *   `data-clave`, `data-cmp-op`) o, en una batería, su pregunta y la opción.
 * - `r:` las rayas del Total, `h:` los hilos de los puntos, `f:` el anillo fino del Total dentro de cada dona.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { CifraMarcada } from "./partirEntre";
import type { Color, FormaDeLaPartida, Marca, TextoDelDibujo } from "./partir";

export type Caja = { x: number; y: number; w: number; h: number };

/** Cómo marca la escena la forma de un comparado (`data-forma-comparada`) y la forma de la partida que le toca. */
export const FORMA_DE_LA_MARCA: Readonly<Record<string, FormaDeLaPartida>> = {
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

/** La forma comparada que dibuja el lugar, si la partida sabe emparejar sus marcas. */
export const formaDelLugar = (slot: HTMLElement): FormaDeLaPartida | null => (slot.dataset.formaComparada ? (FORMA_DE_LA_MARCA[slot.dataset.formaComparada] ?? null) : null);

/** Los códigos de los grupos que dibuja el lugar, en su orden (`data-cmp-grupos`, que escribe `BloqueDeEscena`). */
export function gruposDelLugar(slot: HTMLElement): string[] {
  try {
    const v: unknown = JSON.parse(slot.dataset.cmpGrupos ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

/** Los códigos de las respuestas del comparado, en el orden de sus tramos (`data-cmp-opciones`, de `BloqueDeEscena`). */
export function opcionesDelLugar(slot: HTMLElement): string[] {
  try {
    const v: unknown = JSON.parse(slot.dataset.cmpOpciones ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export function color(texto: string): Color {
  const n = texto.match(/[\d.]+/g)?.map(Number) ?? [];
  return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n.length > 3 ? (n[3] ?? 1) : 1];
}

export type Lector = { caja: (el: Element) => Caja };

export function lectorDe(slot: HTMLElement): Lector {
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

/** Escala y desplazamiento de un SVG con `viewBox` dentro de su caja (centrado, como `xMidYMid meet`). */
function marcoDelSvg(L: Lector, svg: SVGSVGElement): { e: number; x0: number; y0: number; vx: number; vy: number } {
  const caja = L.caja(svg);
  const vb = svg.viewBox?.baseVal;
  if (!vb || !(vb.width > 0) || !(vb.height > 0)) return { e: 1, x0: caja.x, y0: caja.y, vx: 0, vy: 0 };
  const e = Math.min(caja.w / vb.width, caja.h / vb.height);
  return { e, x0: caja.x + (caja.w - vb.width * e) / 2, y0: caja.y + (caja.h - vb.height * e) / 2, vx: vb.x, vy: vb.y };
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

/** Un contorno cerrado (`polygon`) de un radar: sus vértices en píxeles del lugar y su línea. */
function poligono(L: Lector, el: SVGPolygonElement, k: string, rol: Marca["rol"], extra: Partial<Marca> = {}): Marca | null {
  const svg = el.ownerSVGElement;
  if (!svg) return null;
  const { e, x0, y0, vx, vy } = marcoDelSvg(L, svg);
  const crudos = (el.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
  if (crudos.length < 6 || crudos.some((v) => !Number.isFinite(v))) return null;
  const pts = crudos.map((v, i) => (i % 2 ? y0 + (v - vy) * e : x0 + (v - vx) * e));
  const cs = getComputedStyle(el);
  const xs = pts.filter((_v, i) => i % 2 === 0);
  const ys = pts.filter((_v, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const dash = cs.strokeDasharray && cs.strokeDasharray !== "none" ? cs.strokeDasharray : undefined;
  return { k, f: "poly", rol, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, r: 0, ...NADA, pts, fill: color(cs.stroke), trazo: color(cs.stroke), sw: (parseFloat(cs.strokeWidth) || 1) * e, dash, op: 1, ...extra };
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

/** Las marcas del dibujo con su elemento: las de un gráfico sin comparar (barras, escala, batería, dona, radar) o las de un comparado. */
export function marcasDe(slot: HTMLElement, lam: HTMLElement): { m: Marca; el: Element | null }[] {
  const L = lectorDe(slot);
  const grupos = gruposDelLugar(slot);
  const gc = (j: number) => grupos[j] ?? `#${j}`;
  const opciones = opcionesDelLugar(slot);
  const oc = (i: number): Partial<Marca> => (opciones[i] !== undefined ? { oc: opciones[i] } : {});
  const out: { m: Marca; el: Element | null }[] = [];
  const poner = (m: Marca | null, el: Element | null) => {
    if (m && m.w + m.h > 0.5) out.push({ m, el });
  };
  // Sin comparar: barras (una por respuesta), la escala de una pregunta (sus tramos), la batería (los de cada pregunta),
  // la dona (sus arcos) y el radar (su contorno).
  lam.querySelectorAll<HTMLElement>(".tb-barras > .tb-barra[data-ancla]").forEach((fila) => {
    const r = fila.querySelector(".tb-barra-relleno");
    if (r) poner(rect(L, r, `o:${fila.dataset.ancla}|t`, "total", { oc: fila.dataset.ancla }), r);
  });
  const filasDeEscala = [...lam.querySelectorAll<HTMLElement>(".tb-escala > .tb-escala-fila[data-ancla]")];
  if (filasDeEscala.length > 1) {
    for (const fila of filasDeEscala) {
      const pista = fila.querySelector(".tb-tramos");
      if (pista) for (const x of tramos(L, pista, (i) => `o:${fila.dataset.ancla}#${i}|t`, "total", () => ({}))) out.push(x);
    }
  } else {
    const escala = lam.querySelector(".tb-escala .tb-tramos");
    if (escala && !lam.querySelector(".tb-comparado-apiladas")) for (const x of tramos(L, escala, (i) => `o:#${i}|t`, "total", () => ({}))) out.push(x);
  }
  lam.querySelectorAll<SVGCircleElement>(".tb-dona-arco:not(.is-otras)").forEach((c) => {
    const svg = c.ownerSVGElement;
    if (!svg) return;
    const m = arco(L, c, svg, "", "total");
    const cod = c.dataset.clave?.startsWith("c:") ? c.dataset.clave.slice(2) : null;
    if (m) poner({ ...m, k: `o:${cod ?? claveDeColor(m.fill)}|t`, ...(cod !== null ? { oc: cod } : {}) }, c);
  });
  const contornoDelRadar = lam.querySelector<SVGPolygonElement>(".tb-radar:not(.is-por-grupo) polygon.tb-radar-serie:not(.is-total)");
  if (contornoDelRadar) poner(poligono(L, contornoDelRadar, "o:radar|t", "total"), contornoDelRadar);
  // Una cifra sola: su línea de base, sin grosor, es la marca de la que nacen los filetes de los grupos. No es un
  // elemento del dibujo (la cifra sigue a la vista en la copia).
  const sola = lam.querySelectorAll<HTMLElement>(".tb-cifra .tb-cifra-num");
  if (sola.length === 1 && !lam.querySelector(".tb-cifras-grupo")) {
    const c = L.caja(sola[0]);
    poner({ k: "o:cifra|t", f: "rect", rol: "total", x: c.x, y: c.y + c.h - 0.5, w: c.w, h: 0.5, r: 0, ...NADA, fill: color(getComputedStyle(sola[0]).color), op: 1 }, null);
  }
  // Comparado: barras pegadas, con su raya del Total.
  lam.querySelectorAll<HTMLElement>(".tb-comparado-pegadas > .tb-agrupada[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    fila.querySelectorAll(".tb-agrupada-fila").forEach((g, j) => {
      const r = g.querySelector(".tb-agrupada-relleno");
      if (r) poner(rect(L, r, `d:${cod}|${gc(j)}`, "dato", { nace: `o:${cod}|t`, g: j, gc: gc(j), oc: cod }), r);
      const raya = g.querySelector(".tb-comparado-raya");
      if (raya) poner(rect(L, raya, `r:${cod}|${gc(j)}`, "raya", { nace: `o:${cod}|t`, oc: cod }), raya);
    });
  });
  // Comparado: barras apiladas (la fila del Total y una por grupo).
  lam.querySelectorAll(".tb-comparado-apiladas > .tb-cruce-fila").forEach((fila, f) => {
    const pista = fila.querySelector(".tb-tramos");
    if (!pista) return;
    const total = fila.classList.contains("is-total");
    const j = total ? -1 : lam.querySelector(".tb-comparado-apiladas > .tb-cruce-fila.is-total") ? f - 1 : f;
    for (const x of tramos(L, pista, (i) => (total ? `o:#${i}|t` : `d:#${i}|${gc(j)}`), total ? "total" : "dato", (i) => (total ? oc(i) : { nace: `o:#${i}|t`, g: j, gc: gc(j), ...oc(i) }))) out.push(x);
  });
  // Comparado: batería apilada (por pregunta, la fila del Total y una por grupo).
  lam.querySelectorAll<HTMLElement>(".tb-bat > .tb-bat-fila[data-ancla]").forEach((fila) => {
    const p = fila.dataset.ancla ?? "";
    const delTotal = fila.querySelector(".tb-bat-grupo.is-total .tb-tramos");
    if (delTotal) for (const x of tramos(L, delTotal, (i) => `o:${p}#${i}|t`, "total", () => ({}))) out.push(x);
    fila.querySelectorAll(".tb-bat-grupo:not(.is-total)").forEach((g, j) => {
      const pista = g.querySelector(".tb-tramos");
      if (pista) for (const x of tramos(L, pista, (i) => `d:${p}#${i}|${gc(j)}`, "dato", (i) => ({ nace: `o:${p}#${i}|t`, g: j, gc: gc(j) }))) out.push(x);
    });
  });
  // Comparado: mapa de calor (derecho: respuestas en filas; girado: grupos en filas).
  lam.querySelectorAll<HTMLElement>(".tb-comparado-calor:not(.tb-comparado-girado) > .tb-calor-fila[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    let j = 0;
    fila.querySelectorAll(".tb-calor-celda").forEach((c) => {
      if (c.classList.contains("is-total")) poner(rect(L, c, `o:${cod}|t`, "total", { oc: cod }), c);
      else {
        poner(rect(L, c, `d:${cod}|${gc(j)}`, "dato", { nace: `o:${cod}|t`, g: j, gc: gc(j), oc: cod }), c);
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
      fila.querySelectorAll(".tb-calor-celda").forEach((c, i) => poner(rect(L, c, total ? `o:${cods[i]}|t` : `d:${cods[i]}|${gc(j)}`, total ? "total" : "dato", total ? { oc: cods[i] } : { nace: `o:${cods[i]}|t`, g: j, gc: gc(j), oc: cods[i] }), c));
      if (!total) j += 1;
    });
  }
  // Comparado: puntos, con su hilo y la raya del Total.
  lam.querySelectorAll<HTMLElement>(".tb-puntos-fila[data-ancla]").forEach((fila) => {
    const cod = fila.dataset.ancla ?? "";
    const raya = fila.querySelector(".tb-puntos-total");
    if (raya) poner(rect(L, raya, `r:${cod}|t`, "raya", { nace: `o:${cod}|t`, oc: cod }), raya);
    const hilo = fila.querySelector(".tb-puntos-hilo");
    if (hilo) poner(rect(L, hilo, `h:${cod}`, "hilo", { nace: `o:${cod}|t` }), hilo);
    fila.querySelectorAll<HTMLElement>(".tb-puntos-punto").forEach((p) => {
      const j = Number(p.dataset.cmpG ?? 0);
      const fig = p.querySelector(".tb-cmp-marca-fig");
      const m = rect(L, p, `d:${cod}|${gc(j)}`, "dato", { nace: `o:${cod}|t`, g: j, gc: gc(j), oc: cod }, fig ? getComputedStyle(fig).fill : undefined);
      poner({ ...m, r: Math.min(m.w, m.h) / 2 }, p);
    });
  });
  // Comparado: donas (el anillo de cada grupo, el fino del Total dentro y el del Total suelto).
  lam.querySelectorAll<SVGSVGElement>("svg[data-cmp-anillo]").forEach((svg) => {
    const j = svg.dataset.cmpAnillo === "total" ? null : Number(svg.dataset.cmpAnillo);
    const opcion = (c: SVGCircleElement, m: Marca) => c.dataset.cmpOp ?? claveDeColor(m.fill);
    svg.querySelectorAll<SVGCircleElement>(".tb-donas-grupo .tb-donas-arco").forEach((c) => {
      const m = arco(L, c, svg, "", "dato", { g: j ?? 0, gc: gc(j ?? 0) });
      if (m) poner({ ...m, k: `d:${opcion(c, m)}|${gc(j ?? 0)}`, nace: `o:${opcion(c, m)}|t`, ...(c.dataset.cmpOp !== undefined ? { oc: c.dataset.cmpOp } : {}) }, c);
    });
    svg.querySelectorAll<SVGCircleElement>(".tb-donas-total .tb-donas-arco").forEach((c) => {
      const m = arco(L, c, svg, "", j === null ? "total" : "totalg");
      const cod = c.dataset.cmpOp !== undefined ? { oc: c.dataset.cmpOp } : {};
      if (m) poner(j === null ? { ...m, k: `o:${opcion(c, m)}|t`, ...cod } : { ...m, k: `f:${opcion(c, m)}|${gc(j)}`, nace: `o:${opcion(c, m)}|t`, g: j, gc: gc(j), ...cod }, c);
    });
  });
  // Comparado: radar superpuesto (un contorno por grupo y el del Total, punteado).
  lam.querySelectorAll<SVGGElement>(".tb-rsup g[data-cmp-poligono]").forEach((g) => {
    const cual = g.dataset.cmpPoligono ?? "";
    const el = g.querySelector<SVGPolygonElement>("polygon");
    if (!el) return;
    if (cual === "total") poner(poligono(L, el, "o:radar|t", "total"), g);
    else {
      const j = Number(cual);
      poner(poligono(L, el, `d:radar|${gc(j)}`, "dato", { nace: "o:radar|t", g: j, gc: gc(j) }), g);
    }
  });
  // Comparado: cifras (el filete del color de cada grupo nace bajo la cifra del Total).
  lam.querySelectorAll<HTMLElement>(".tb-cifras-grupo-fila > .tb-cifras-grupo-celda").forEach((celda, j) => {
    const f = celda.querySelector(".tb-cifras-grupo-filete");
    if (f) poner(rect(L, f, `d:cifra|${gc(j)}`, "dato", { nace: "o:cifra|t", g: j, gc: gc(j) }), f);
  });
  return out;
}

/**
 * Las cifras del dibujo con clave (`partirEntre.ts`, `cifrasQueViajan`): la de una cifra sin comparar y la del Total y
 * cada grupo en cifras; en una tabla, la del Total de cada fila y la de cada grupo. Una fila de tabla sin comparar solo
 * entra si marca el código de su respuesta (`data-ancla`).
 */
export function cifrasDe(slot: HTMLElement, lam: HTMLElement): { c: CifraMarcada; el: HTMLElement }[] {
  const L = lectorDe(slot);
  const grupos = gruposDelLugar(slot);
  const gc = (j: number) => grupos[j] ?? `#${j}`;
  const out: { c: CifraMarcada; el: HTMLElement }[] = [];
  const poner = (el: HTMLElement | null, k: string, nace?: string) => {
    if (!el) return;
    const c = L.caja(el);
    if (c.w > 0.5 && c.h > 0.5) out.push({ c: { k, nace, ...c }, el });
  };
  const sueltas = lam.querySelectorAll<HTMLElement>(".tb-cifra .tb-cifra-num");
  if (sueltas.length === 1) poner(sueltas[0], "c:cifra|t");
  poner(lam.querySelector<HTMLElement>(".tb-cifras-grupo-total-num"), "c:cifra|t");
  lam.querySelectorAll<HTMLElement>(".tb-cifras-grupo-fila > .tb-cifras-grupo-celda").forEach((celda, j) => poner(celda.querySelector<HTMLElement>(".tb-cifras-grupo-num"), `c:cifra|${gc(j)}`, "c:cifra|t"));
  // Tabla sin comparar: la última columna de cifras de cada fila es su porcentaje.
  lam.querySelectorAll<HTMLElement>(".tb-tabla tbody tr[data-ancla]").forEach((tr) => {
    const nums = tr.querySelectorAll<HTMLElement>(":scope > td.is-num");
    poner(nums[nums.length - 1] ?? null, `c:${tr.dataset.ancla}|t`);
  });
  lam.querySelectorAll<HTMLElement>(".tb-tabla-cmp tbody tr[data-ancla]").forEach((tr) => {
    const cod = tr.dataset.ancla ?? "";
    poner(tr.querySelector<HTMLElement>(":scope > td.is-num.is-total"), `c:${cod}|t`);
    tr.querySelectorAll<HTMLElement>(":scope > td.is-num:not(.is-total)").forEach((td, j) => poner(td, `c:${cod}|${gc(j)}`, `c:${cod}|t`));
  });
  return out;
}

/**
 * ¿El elemento se ve? No si él o un antecesor hasta `hasta` (incluido) está oculto por la hoja: `visibility: hidden`,
 * `display: none` u opacidad 0 (la cifra de un tramo angosto, un rótulo que no cabe). Una transición no lo dibuja: si
 * viajara o entrara con su propia opacidad, se vería a media escena y después desaparecería (prueba con un estudio
 * real, D10).
 */
export function estaALaVista(el: Element, hasta: Element): boolean {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
    if (e === hasta) break;
  }
  return true;
}

/** ¿El elemento está oculto por su propia hoja? Lo que entra con un fundido no se anima si lo está (`estaALaVista`). */
export function ocultoPorSuHoja(el: Element): boolean {
  const cs = getComputedStyle(el);
  return cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0";
}

/** Los textos del dibujo: cada elemento con texto propio a la vista, fuera de los dibujos SVG y de lo que es solo para el lector. */
export function textosDe(slot: HTMLElement, lam: HTMLElement): { t: TextoDelDibujo; el: HTMLElement }[] {
  const L = lectorDe(slot);
  const out: { t: TextoDelDibujo; el: HTMLElement }[] = [];
  lam.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el instanceof SVGElement || el.closest("svg, .tb-solo-lector, [hidden]")) return;
    if (!estaALaVista(el, lam)) return;
    const propio = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
    if (!propio) return;
    const c = L.caja(el);
    if (c.w < 0.5 || c.h < 0.5) return;
    out.push({ t: { texto: el.textContent?.trim() ?? propio, x: c.x, y: c.y }, el });
  });
  return out;
}
