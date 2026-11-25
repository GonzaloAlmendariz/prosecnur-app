/**
 * Medidas de lectura del arnés, válidas para cualquier bloque (barrido del 2026-11-25): lo que el dueño del producto ve
 * y `visualIssues` no. Cada una tiene su parte pura (rectángulos y colores), con su prueba, y su parte de pantalla, que
 * mide por layout en el navegador.
 *
 * - `palabra_partida`: una palabra cortada por dentro al pasar de línea ("Much" y "o").
 * - `aire`: una franja vacía de más de 48 px dentro del cuerpo, a lo alto o a lo ancho, o alrededor del dibujo dentro
 *   de su lienzo, que ninguna caja declara suya (`data-qa-geometry-capacity="owned"`).
 * - `bajo_el_pie`: contenido del cuerpo que queda sobre el pie del bloque o debajo de él.
 * - `fuera_de_caja`: un texto que se sale de la caja con borde o fondo que lo contiene (un panel, una celda, el cuerpo).
 * - `recortado`: un texto que una caja recorta por un lado sin puntos suspensivos, desvanecido ni desplazamiento.
 * - `contraste`: un texto que no llega a 4.5 a 1 contra lo que tiene debajo (3 a 1 desde 24 px, como pide WCAG AA).
 */

import { aRgb, conTexto, nombre, recortado, rectDeTexto, visible, type Hallazgo } from "./medir";

export type Rect = { left: number; top: number; right: number; bottom: number };
export type Rgba = { c: readonly [number, number, number]; a: number };
export type Franja = { eje: "alto" | "ancho"; desde: number; hasta: number };

export const AIRE_MINIMO = 48;
export const CONTRASTE_MINIMO = 4.5;
export const CONTRASTE_DE_LETRA_GRANDE = 3;
export const LETRA_GRANDE = 24;

/** Franjas de `caja` que nada ocupa, de más de `minimo` px, a lo alto y a lo ancho (medidas desde el borde de la caja). */
export function franjasVacias(caja: Rect, ocupados: readonly Rect[], minimo = AIRE_MINIMO): Franja[] {
  const delEje = (eje: Franja["eje"]): Franja[] => {
    const [lo, hi] = eje === "alto" ? [caja.top, caja.bottom] : [caja.left, caja.right];
    const tramos = ocupados
      .map((o) => (eje === "alto" ? [o.top, o.bottom] : [o.left, o.right]))
      .map(([a, b]) => [Math.max(lo, a), Math.min(hi, b)] as const)
      .filter(([a, b]) => b > a)
      .sort((p, q) => p[0] - q[0]);
    if (!tramos.length) return [];
    const out: Franja[] = [];
    let hasta = lo;
    for (const [a, b] of tramos) {
      if (a - hasta > minimo) out.push({ eje, desde: Math.round(hasta - lo), hasta: Math.round(a - lo) });
      hasta = Math.max(hasta, b);
    }
    if (hi - hasta > minimo) out.push({ eje, desde: Math.round(hasta - lo), hasta: Math.round(hi - lo) });
    return out;
  };
  return [...delEje("alto"), ...delEje("ancho")];
}

/** Cuánto sale `r` de `caja`, en píxeles (el mayor de sus cuatro lados); 0 si queda dentro. */
export function saleDe(r: Rect, caja: Rect): number {
  return Math.round(Math.max(0, caja.left - r.left, r.right - caja.right, caja.top - r.top, r.bottom - caja.bottom));
}

/**
 * ¿La caja puede ser la que contiene al texto? Una marca, un punto o una guía de 1 px tienen fondo y son antepasados
 * del rótulo que cuelgan, pero no lo contienen: el rótulo va a su lado por diseño. Solo cuenta una caja en la que el
 * texto cabría entero (con 2 px de holgura).
 */
export function puedeContener(caja: Rect, texto: Rect): boolean {
  return caja.right - caja.left >= texto.right - texto.left - 2 && caja.bottom - caja.top >= texto.bottom - texto.top - 2;
}

/** Cuánto pierde un texto por un lado al recortarlo su caja (izquierda, derecha o arriba; lo de abajo es `partido`), en píxeles. */
export function perdidoPorRecorte(entero: Rect, visto: Rect): number {
  return Math.round(Math.max(0, visto.left - entero.left, entero.right - visto.right, visto.top - entero.top));
}

/** ¿Dos textos se pisan? Comparten más de `holgura` px a lo ancho y a lo alto. */
export function sePisan(a: Rect, b: Rect, holgura = 3): boolean {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > holgura && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > holgura;
}

/** Cuánto del contenido queda sobre el pie o debajo de él, en píxeles; 0 si todo queda encima. */
export function bajoElPie(contenidos: readonly Rect[], pie: Rect): number {
  let mayor = 0;
  for (const c of contenidos) {
    if (Math.min(c.right, pie.right) - Math.max(c.left, pie.left) <= 1) continue;
    mayor = Math.max(mayor, c.bottom - pie.top);
  }
  return Math.round(Math.max(0, mayor));
}

/** ¿Las líneas de una palabra están en más de un renglón? Dos cajas son del mismo renglón si comparten la mitad de su alto. */
export function enVariosRenglones(lineas: readonly Rect[]): boolean {
  for (let i = 1; i < lineas.length; i += 1) {
    const a = lineas[0];
    const b = lineas[i];
    const comun = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (comun < Math.min(a.bottom - a.top, b.bottom - b.top) / 2) return true;
  }
  return false;
}

/** Palabras de `texto` (dos letras o más) con su lugar: un guion o una barra separan palabras, y ahí sí puede partirse. */
export function palabrasDe(texto: string): { palabra: string; desde: number; hasta: number }[] {
  return [...texto.matchAll(/\p{L}{2,}/gu)].map((m) => ({ palabra: m[0], desde: m.index ?? 0, hasta: (m.index ?? 0) + m[0].length }));
}

/** Luminancia relativa (WCAG) de un color sRGB de 0 a 255. */
export function luminancia(c: readonly number[]): number {
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}

const sobre = (arriba: Rgba, abajo: readonly number[]): [number, number, number] => [0, 1, 2].map((i) => arriba.c[i] * arriba.a + abajo[i] * (1 - arriba.a)) as [number, number, number];

/** Contraste de una tinta (con su opacidad) sobre las capas que tiene debajo, de arriba hacia abajo, y un fondo opaco. */
export function contrasteDe(tinta: Rgba, capas: readonly Rgba[], fondo: readonly [number, number, number]): number {
  let debajo: readonly number[] = fondo;
  for (let i = capas.length - 1; i >= 0; i -= 1) debajo = sobre(capas[i], debajo);
  const [x, y] = [luminancia(sobre(tinta, debajo)), luminancia(debajo)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** El contraste que se le pide a un texto según su letra. */
export function contrasteExigido(letraPx: number): number {
  return letraPx >= LETRA_GRANDE ? CONTRASTE_DE_LETRA_GRANDE : CONTRASTE_MINIMO;
}

// ------------------------------------------------------------------ en pantalla

const rectDe = (r: DOMRect): Rect => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
const GRAFICOS = "path, circle, rect, line, polyline, polygon, ellipse, text, image, use";

/** Unión de rectángulos; `null` si no hay ninguno. */
function union(rs: readonly Rect[]): Rect | null {
  if (!rs.length) return null;
  return { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) };
}

/** ¿El elemento pinta su caja (fondo, imagen de fondo o borde)? */
function pintado(s: CSSStyleDeclaration): boolean {
  const fondo = aRgb(s.backgroundColor);
  if (fondo && fondo.a > 0.02) return true;
  if (s.backgroundImage && s.backgroundImage !== "none") return true;
  return ["Top", "Right", "Bottom", "Left"].some((l) => parseFloat(s.getPropertyValue(`border-${l.toLowerCase()}-width`)) > 0 && s.getPropertyValue(`border-${l.toLowerCase()}-style`) !== "none" && (aRgb(s.getPropertyValue(`border-${l.toLowerCase()}-color`))?.a ?? 0) > 0.02);
}

/** Lo que tiene tinta dentro de un SVG: la unión de sus trazos y textos visibles. */
function tintaDelSvg(svg: Element): Rect | null {
  const rs: Rect[] = [];
  svg.querySelectorAll<SVGGraphicsElement>(GRAFICOS).forEach((g) => {
    if (g.closest("defs, clipPath, mask, pattern, symbol")) return;
    const s = getComputedStyle(g);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return;
    const sinRelleno = s.fill === "none" || (aRgb(s.fill)?.a ?? 1) === 0;
    const sinTrazo = s.stroke === "none" || parseFloat(s.strokeWidth) === 0 || (aRgb(s.stroke)?.a ?? 1) === 0;
    if (sinRelleno && sinTrazo && g.tagName !== "image" && g.tagName !== "use") return;
    const r = g.getBoundingClientRect();
    if (r.width > 0.5 || r.height > 0.5) rs.push(rectDe(r));
  });
  return union(rs);
}

/** Opacidad con que se ve un elemento: la suya por la de cada caja que lo contiene, hasta `tope`. */
function opacidadDe(el: Element, tope: Element | null): number {
  let o = 1;
  for (let p: Element | null = el; p && p !== tope?.parentElement; p = p.parentElement) {
    const v = Number(getComputedStyle(p).opacity);
    o *= Number.isFinite(v) ? v : 1;
  }
  return o;
}

/** ¿El elemento pinta su caja con un fondo? Un borde solo no hace suyo el vacío que encierra. */
function conFondo(s: CSSStyleDeclaration): boolean {
  const fondo = aRgb(s.backgroundColor);
  return (!!fondo && fondo.a > 0.02) || (!!s.backgroundImage && s.backgroundImage !== "none");
}

/** Filas de una lista: cada una es dueña de su alto (su ritmo no es aire), no de su ancho. */
const FILAS_DE_LISTA = "li, tr, .tb-barra, [role='row']";

/**
 * Lo que ocupa el cuerpo, recortado por las cajas que recortan: cada texto por sus líneas, cada caja con fondo (un
 * riel, una celda), cada imagen, la tinta de cada SVG y cada caja que declara suyo su vacío. Un contenedor sin fondo
 * no ocupa: ocupa lo que tiene dentro. `filas`: además, la caja de cada fila de lista, que solo cuenta a lo alto.
 */
function ocupadosDe(cuerpo: HTMLElement, bloque: HTMLElement): { tinta: Rect[]; filas: Rect[] } {
  const tinta: Rect[] = [];
  const filas: Rect[] = [];
  const visto = (el: Element): Rect | null => {
    const r = recortado(el, bloque);
    return r ? rectDe(r) : null;
  };
  const poner = (lista: Rect[], r: Rect | null) => {
    if (r) lista.push(r);
  };
  const duenos = [...cuerpo.querySelectorAll<HTMLElement>('[data-qa-geometry-capacity="owned"]')].filter(visible);
  for (const d of duenos) poner(tinta, visto(d));
  cuerpo.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") return;
    if (!visible(el) || opacidadDe(el, bloque) < 0.05 || el.closest(".tb-detalle") || duenos.some((d) => d !== el && d.contains(el))) return;
    const etiqueta = el.tagName.toLowerCase();
    if (etiqueta === "svg") {
      const t = tintaDelSvg(el);
      const caja = visto(el);
      if (t && caja) poner(tinta, { left: Math.max(t.left, caja.left), top: Math.max(t.top, caja.top), right: Math.min(t.right, caja.right), bottom: Math.min(t.bottom, caja.bottom) });
      return;
    }
    if (etiqueta === "img" || etiqueta === "canvas") return poner(tinta, visto(el));
    if ([...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim())) {
      const r = rectDeTexto(el, bloque);
      if (r) tinta.push(rectDe(r));
    }
    if (conFondo(getComputedStyle(el))) poner(tinta, visto(el));
    if (el.matches(FILAS_DE_LISTA)) poner(filas, visto(el));
  });
  return { tinta: tinta.filter((r) => r.right > r.left && r.bottom > r.top), filas };
}

/**
 * Tipos cuyo vacío queda debajo, dentro del marco del bloque, porque se leen desde arriba (C3): una tabla, un texto y
 * una ficha técnica no se estiran para llenar su caja. Su franja de abajo no cuenta como aire.
 */
const SE_LEEN_DESDE_ARRIBA = '[data-tipo="tabla"], [data-tipo="texto"], [data-tipo="ficha_tecnica"]';
/** Tipos cuyo contenido es una frase o una cifra sola, centrada en su caja: sus márgenes son suyos. */
const DE_UNA_PIEZA = '[data-tipo="cifra"], [data-tipo="hallazgo"], [data-tipo="texto"], [data-tipo="imagen"], [data-tipo="ficha_tecnica"]';

function medirAire(bloque: HTMLElement, cuerpo: HTMLElement, ocupados: { tinta: readonly Rect[]; filas: readonly Rect[] }): Hallazgo | null {
  if (cuerpo.querySelector(".tb-estado:not(.tb-bloque-chico)") || bloque.querySelector("[data-tb-chico]") && [...bloque.querySelectorAll("[data-tb-chico]")].some(visible)) return null;
  const s = getComputedStyle(cuerpo);
  const rc = cuerpo.getBoundingClientRect();
  const caja: Rect = { left: rc.left + parseFloat(s.paddingLeft), top: rc.top + parseFloat(s.paddingTop), right: rc.right - parseFloat(s.paddingRight), bottom: rc.bottom - parseFloat(s.paddingBottom) };
  const alto = caja.bottom - caja.top;
  const ancho = caja.right - caja.left;
  const dichos: string[] = [];
  if (!bloque.matches(DE_UNA_PIEZA)) {
    // A lo alto cuentan también las filas de las listas; a lo ancho, solo la tinta.
    const franjas = [...franjasVacias(caja, [...ocupados.tinta, ...ocupados.filas]).filter((f) => f.eje === "alto"), ...franjasVacias(caja, ocupados.tinta).filter((f) => f.eje === "ancho")];
    for (const f of franjas) {
      const abajo = f.eje === "alto" && f.hasta >= alto - 1;
      if (abajo && bloque.matches(SE_LEEN_DESDE_ARRIBA)) continue;
      const donde = f.eje === "alto" ? (f.desde <= 1 ? "arriba" : abajo ? "abajo" : "entre piezas") : f.desde <= 1 ? "a la izquierda" : f.hasta >= ancho - 1 ? "a la derecha" : "entre columnas";
      dichos.push(`${f.hasta - f.desde} px ${donde}`);
    }
  }
  // Dentro de cada dibujo: el margen entre su tinta y su lienzo.
  cuerpo.querySelectorAll<SVGSVGElement>("svg").forEach((svg) => {
    const r = svg.getBoundingClientRect();
    if (r.width < 120 || r.height < 120 || !visible(svg) || svg.closest('[data-qa-geometry-capacity="owned"]')) return;
    const t = tintaDelSvg(svg);
    if (!t) return;
    const lados: [string, number][] = [["a la izquierda", t.left - r.left], ["a la derecha", r.right - t.right], ["arriba", t.top - r.top], ["abajo", r.bottom - t.bottom]];
    for (const [lado, px] of lados) if (px > AIRE_MINIMO) dichos.push(`${Math.round(px)} px ${lado} del dibujo`);
  });
  return dichos.length ? { codigo: "aire", detalle: [...new Set(dichos)].slice(0, 4).join("; ") } : null;
}

/** ¿Es la marca escrita de una guía de eje (`tb-lineas-guia`, `tb-dcmp-guia-x`, `tb-lsup-guia`…)? */
export function esMarcaDeEje(el: Element): boolean {
  const padre = el.parentElement;
  return !!padre && [...padre.classList].some((c) => /-guia(-[xy])?$/.test(c));
}

/** La caja con borde o fondo que contiene a un texto, hasta el cuerpo: la primera en la que el texto cabría. */
function cajaDe(el: HTMLElement, cuerpo: HTMLElement, texto: Rect): HTMLElement {
  for (let p = el.parentElement; p && p !== cuerpo; p = p.parentElement) {
    if (p.closest("svg")) continue;
    if (pintado(getComputedStyle(p)) && puedeContener(rectDe(p.getBoundingClientRect()), texto)) return p;
  }
  return cuerpo;
}


/** Lo que pinta un elemento en un punto: su fondo (HTML) o su relleno (SVG), con su opacidad. `null` si no pinta; `"?"` si no se sabe. */
function pinturaDe(e: Element): Rgba | "?" | null {
  const s = getComputedStyle(e);
  if (e instanceof SVGElement && e.tagName.toLowerCase() !== "svg") {
    if (!e.matches(GRAFICOS) || e.tagName === "text") return null;
    if (s.fill === "none") return null;
    if (s.fill.includes("url(")) return "?";
    const f = aRgb(s.fill);
    if (!f) return null;
    const a = f.a * (Number(s.fillOpacity) || (s.fillOpacity === "0" ? 0 : 1)) * opacidadDe(e, null);
    return a > 0.01 ? { c: f.c, a } : null;
  }
  const f = aRgb(s.backgroundColor);
  const conImagen = s.backgroundImage && s.backgroundImage !== "none";
  if (f && f.a > 0.01) return { c: f.c, a: f.a * opacidadDe(e, null) };
  return conImagen ? "?" : null;
}

function medirContraste(bloque: HTMLElement, textos: readonly HTMLElement[]): Hallazgo | null {
  const bajos: string[] = [];
  const vistos = new Set<string>();
  const fondoDelDocumento = aRgb(getComputedStyle(document.body).backgroundColor);
  const fondo: [number, number, number] = fondoDelDocumento && fondoDelDocumento.a > 0 ? fondoDelDocumento.c : [255, 255, 255];
  for (const el of textos) {
    const s = getComputedStyle(el);
    const esSvg = el instanceof SVGElement;
    const color = aRgb(esSvg ? s.fill : s.color);
    if (!color) continue;
    const rango = document.createRange();
    rango.selectNodeContents(el);
    const linea = [...rango.getClientRects()].find((r) => r.width > 2 && r.height > 4);
    if (!linea) continue;
    const tinta: Rgba = { c: color.c, a: color.a * opacidadDe(el, null) };
    const trazo = esSvg && s.paintOrder.startsWith("stroke") && s.stroke !== "none" && parseFloat(s.strokeWidth) >= 0.2 * (parseFloat(s.fontSize) || 13) ? aRgb(s.stroke) : null;
    const halo: Rgba | null = trazo && trazo.a > 0.5 ? { c: trazo.c, a: trazo.a } : null;
    const y = (linea.top + linea.bottom) / 2;
    let peor = Infinity;
    let incierto = false;
    for (const x of [linea.left + 2, (linea.left + linea.right) / 2, linea.right - 2]) {
      if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
        incierto = true;
        continue;
      }
      const pila = document.elementsFromPoint(x, y);
      // Solo cuenta lo que está debajo del texto: desde él hacia abajo, sin él ni lo que lleva dentro. En un SVG el
      // punto puede caer entre dos letras y no tocar el texto: ahí debajo está todo lo que se pinta antes que él (lo
      // que le precede en el documento), que es como pinta un SVG.
      const desde = pila.findIndex((e) => e === el || e.contains(el));
      if (desde < 0) {
        incierto = true;
        continue;
      }
      const debajo = esSvg ? pila.filter((e) => e !== el && !el.contains(e) && (el.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) !== 0) : pila.slice(desde);
      const capas: Rgba[] = [];
      for (const e of debajo) {
        if (e === el && esSvg) continue;
        const p = pinturaDe(e);
        if (p === "?") {
          incierto = true;
          break;
        }
        if (!p) continue;
        capas.push(p);
        if (p.a >= 0.995) break;
      }
      if (incierto) break;
      // Un texto de SVG con halo (`paint-order: stroke`, un trazo de al menos un quinto de su letra) se lee contra su
      // halo, que queda entre la letra y lo que tiene debajo: el halo es la capa de arriba.
      if (halo) capas.unshift(halo);
      peor = Math.min(peor, contrasteDe(tinta, capas, fondo));
    }
    if (incierto || !Number.isFinite(peor)) continue;
    const pide = contrasteExigido(parseFloat(s.fontSize) || 13);
    if (peor < pide - 0.05) {
      const clave = nombre(el);
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      bajos.push(`${clave} "${(el.textContent ?? "").trim().slice(0, 18)}" a ${peor.toFixed(1)} (pide ${pide})`);
    }
  }
  return bajos.length ? { codigo: "contraste", detalle: `${bajos.length}: ${bajos.slice(0, 4).join("; ")}` } : null;
}

/** Hallazgos de lectura de un bloque: palabra partida, aire, bajo el pie, fuera de su caja, recortado y contraste. */
export function medirLectura(bloque: HTMLElement, cuerpo: HTMLElement | null, pie: HTMLElement | null): Hallazgo[] {
  const out: Hallazgo[] = [];
  // Un texto dentro de una caja apagada (una cifra que no cabe en su tramo, con opacidad 0) no se ve: no se mide.
  const textos = conTexto(bloque).filter((el) => !el.closest(".tb-detalle") && opacidadDe(el, bloque) >= 0.05);

  const partidas: string[] = [];
  for (const el of textos) {
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE) continue;
      const texto = n.textContent ?? "";
      if (texto.trim().length < 2) continue;
      const rango = document.createRange();
      rango.selectNodeContents(n);
      const lineas = (r: Range) => [...r.getClientRects()].filter((x) => x.width > 0.5 && x.height > 4).map(rectDe);
      if (!enVariosRenglones(lineas(rango))) continue;
      for (const p of palabrasDe(texto)) {
        rango.setStart(n, p.desde);
        rango.setEnd(n, p.hasta);
        if (enVariosRenglones(lineas(rango))) {
          partidas.push(`"${p.palabra}" en ${nombre(el)}`);
          break;
        }
      }
    }
  }
  if (partidas.length) out.push({ codigo: "palabra_partida", detalle: `${partidas.length}: ${[...new Set(partidas)].slice(0, 4).join("; ")}` });

  if (cuerpo) {
    const ocupados = ocupadosDe(cuerpo, bloque);
    const aire = medirAire(bloque, cuerpo, ocupados);
    if (aire) out.push(aire);
    if (pie && visible(pie)) {
      const px = bajoElPie(ocupados.tinta, rectDe(pie.getBoundingClientRect()));
      if (px > 2) out.push({ codigo: "bajo_el_pie", detalle: `${px} px sobre el pie o debajo de él` });
    }
    const fuera: string[] = [];
    const recortados: string[] = [];
    for (const el of textos) {
      if (!cuerpo.contains(el)) continue;
      const rango = document.createRange();
      rango.selectNodeContents(el);
      const entero = union([...rango.getClientRects()].filter((r) => r.width > 0.5 && r.height > 4).map(rectDe));
      const visto = rectDeTexto(el, bloque);
      if (!entero || !visto) continue;
      const caja = cajaDe(el, cuerpo, entero);
      const sale = saleDe(rectDe(visto), rectDe(caja.getBoundingClientRect()));
      // La marca de un eje (el "100" de una guía) va fuera del plano por diseño, junto a su línea: no sale de nada.
      if (sale > 2 && !esMarcaDeEje(el)) fuera.push(`${nombre(el)} sale ${sale} px de ${nombre(caja)}`);
      // Recortado por un lado (el de abajo lo ven `partido` y `oculto`): la caja que lo corta no se desplaza ni desvanece.
      const perdido = perdidoPorRecorte(entero, rectDe(visto));
      if (perdido <= 2) continue;
      const propio = getComputedStyle(el);
      if (propio.textOverflow === "ellipsis" || (propio.webkitLineClamp !== "none" && propio.webkitLineClamp !== "")) continue;
      for (let p = el.parentElement; p && bloque.contains(p); p = p.parentElement) {
        const sp = getComputedStyle(p);
        if (sp.overflowX === "visible" && sp.overflowY === "visible") continue;
        const rp = p.getBoundingClientRect();
        const corta = entero.left < rp.left - 2 || entero.right > rp.right + 2 || entero.top < rp.top - 2;
        if (!corta) continue;
        const seDesplaza = /(auto|scroll)/.test(sp.overflowX + sp.overflowY);
        const desvanece = sp.maskImage !== "none" && sp.maskImage !== "";
        if (!seDesplaza && !desvanece && sp.textOverflow !== "ellipsis") recortados.push(`${nombre(el)} pierde ${Math.round(perdido)} px en ${nombre(p)}`);
        break;
      }
    }
    if (fuera.length) out.push({ codigo: "fuera_de_caja", detalle: `${fuera.length}: ${[...new Set(fuera)].slice(0, 3).join("; ")}` });
    if (recortados.length) out.push({ codigo: "recortado", detalle: `${recortados.length}: ${[...new Set(recortados)].slice(0, 3).join("; ")}` });
  }

  const contraste = medirContraste(bloque, textos);
  if (contraste) out.push(contraste);
  return out;
}
