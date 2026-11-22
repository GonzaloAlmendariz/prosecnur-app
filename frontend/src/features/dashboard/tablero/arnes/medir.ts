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
 */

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
  hallazgos: Hallazgo[];
};

const visible = (el: Element): boolean => {
  if (el.closest(".tb-solo-lector, .tb-ficha-oculto, [hidden]")) return false;
  const s = getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0.5 && r.height > 0.5;
};

/** Rectángulo visible de un elemento: el suyo recortado por los antepasados que recortan, hasta `tope`. */
function recortado(el: Element, tope: Element): DOMRect | null {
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
      if (cx) {
        x1 = Math.max(x1, r.left);
        x2 = Math.min(x2, r.right);
      }
      if (cy) {
        y1 = Math.max(y1, r.top);
        y2 = Math.min(y2, r.bottom);
      }
    }
    if (p === tope) break;
  }
  if (x2 - x1 < 0.5 || y2 - y1 < 0.5) return null;
  return new DOMRect(x1, y1, x2 - x1, y2 - y1);
}

/** Elementos con texto propio (un nodo de texto hijo con contenido). */
function conTexto(raiz: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  raiz.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (!visible(el)) return;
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
function rectDeTexto(el: HTMLElement, tope: Element): DOMRect | null {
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

const nombre = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;

export function medirCelda(celda: HTMLElement): MedidaDeCelda {
  const clave = celda.dataset.arnesClave ?? "";
  const declarado = { ancho: Number(celda.dataset.arnesAncho), alto: Number(celda.dataset.arnesAlto) };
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
  if (pie && visible(pie)) {
    const r = pie.getBoundingClientRect();
    if (r.bottom > rb.bottom + 1.5 || rb.bottom - r.bottom > 6 || r.top < rb.top) hallazgos.push({ codigo: "pie", detalle: `a ${Math.round(rb.bottom - r.bottom)} px del borde` });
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
    const desplazable = (e: HTMLElement) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2;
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
      const r = el.getBoundingClientRect();
      arriba = Math.min(arriba, r.top);
      abajo = Math.max(abajo, r.bottom);
    });
    if (Number.isFinite(arriba)) {
      const libreArriba = arriba - rcu.top - parseFloat(estilo.paddingTop);
      const libreAbajo = rcu.bottom - parseFloat(estilo.paddingBottom) - abajo;
      // Una tabla y un texto se leen desde arriba: su vacío queda debajo, dentro del marco del bloque (C3).
      const anclaArriba = bloque.matches('[data-tipo="tabla"], [data-tipo="texto"]');
      if (!anclaArriba && libreAbajo > 56 && libreAbajo > rcu.height / 3 && libreAbajo - libreArriba > 40) {
        hallazgos.push({ codigo: "vacio", detalle: `${Math.round(libreAbajo)} px libres debajo, ${Math.round(Math.max(0, libreArriba))} arriba` });
      }
      const recorta = estilo.overflowY !== "visible";
      const declarado = !!cuerpo.dataset.quedan || cuerpo.dataset.recorta === "si";
      if (!desplaza && recorta && !declarado && abajo > rcu.bottom + 2) hallazgos.push({ codigo: "oculto", detalle: `${Math.round(abajo - rcu.bottom)} px sin alcance` });
      if (!recorta && abajo > rb.bottom + 2 && !fuera.length) hallazgos.push({ codigo: "desborda", detalle: `contenido ${Math.round(abajo - rb.bottom)} px bajo el marco` });
    }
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
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 3 && h > 3) {
        pisados.push(`${nombre(a.el)} con ${nombre(b.el)}`);
        break;
      }
    }
  }
  if (pisados.length) hallazgos.push({ codigo: "montado", detalle: [...new Set(pisados)].slice(0, 3).join("; ") });

  return { clave, declarado, medido, desplaza, crecio: Math.max(0, Math.round(rc.height - declarado.alto)), quedan: Number(cuerpo?.dataset.quedan ?? 0), desvanece: cuerpo?.dataset.recorta === "si", estadoChico: [...bloque.querySelectorAll("[data-tb-chico]")].some(visible), hallazgos };
}

/** Mide todas las celdas de la hoja. */
export function medirHoja(raiz: ParentNode = document): MedidaDeCelda[] {
  return [...raiz.querySelectorAll<HTMLElement>("[data-arnes-clave]")].map(medirCelda);
}
