/**
 * Imagen PNG de un bloque o de la página (plan, etapa E5; prototipo `exportar.js`).
 *
 * Se dibuja en el navegador con `html-to-image` a partir de lo que ya está en
 * pantalla: ninguna cifra se recalcula. La imagen lleva arriba el estudio y el
 * título, y al pie el filtro activo y la base, para que diga de dónde salen sus
 * cifras fuera del tablero. Los controles (acciones del bloque, asas del editor)
 * no entran: se marcan con `data-exportar="no"` o con las clases de `FUERA`.
 *
 * Sin dependencias de la app (el visor lo usa igual) y sin región viva de avisos
 * propia: quien llama anuncia el resultado con lo que ya tenga. Tampoco entrega el
 * archivo: devuelve el PNG y quien monta el botón lo entrega (la app, con el kit de
 * entregables; el visor, con el suyo). `html-to-image` se carga solo al exportar.
 */

/** Clases que nunca salen en la imagen: acciones, asas y medidas del editor. */
export const FUERA = ["tb-bloque-acciones", "tablero-celda-asa", "tablero-medida", "tb-detalle"];

/** Nombre de archivo a partir del título: minúsculas, sin tildes ni signos, con ".png". */
export function nombreDeArchivo(titulo: string): string {
  const limpio = titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  return `${limpio || "tablero"}.png`;
}

/**
 * Líneas del pie de la imagen: el filtro (o el total del estudio) y la base. `filtros`
 * ya viene en palabras ("Sexo, Mujer"); un filtro fijo de la página va aparte.
 */
export function pieDeLaImagen(o: { filtros: readonly string[]; filtroFijo?: string | null; base?: string | null }): string[] {
  const lineas: string[] = [];
  const partes: string[] = [];
  if (o.filtroFijo) partes.push(`Filtro fijo de la página: ${o.filtroFijo}`);
  partes.push(o.filtros.length ? `Filtros: ${o.filtros.join("; ")}` : "Sin filtros: total del estudio");
  lineas.push(`${partes.join(". ")}.`);
  if (o.base) lineas.push(o.base);
  return lineas;
}

/** Parte un título en líneas enteras al ancho dado; nunca lo corta con puntos suspensivos. */
export function partirEnLineas(texto: string, ancho: number, medir: (t: string) => number): string[] {
  const lineas: string[] = [];
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const ultima = lineas[lineas.length - 1];
    const unida = ultima ? `${ultima} ${palabra}` : palabra;
    if (ultima !== undefined && medir(unida) <= ancho) lineas[lineas.length - 1] = unida;
    else lineas.push(palabra);
  }
  return lineas;
}

/** ¿El nodo entra en la imagen? Fuera los controles. */
export function entraEnLaImagen(nodo: Node): boolean {
  if (!(nodo instanceof Element)) return true;
  if (nodo.getAttribute("data-exportar") === "no") return false;
  return !FUERA.some((c) => nodo.classList.contains(c));
}

export type Encabezado = {
  titulo: string;
  antetitulo?: string | null;
  pie: readonly string[];
  /** Logos de la identidad, ya cargados en pantalla: van arriba de la imagen, como en la cabecera del tablero. */
  logos?: readonly HTMLImageElement[];
};

const MARGEN = 24;
const ESCALA = 2;
/** Alto de los logos en la imagen y separación entre ellos y con el título. */
export const ALTO_DEL_LOGO = 32;
const ENTRE_LOGOS = 14;

export type CajaDeLogo = { x: number; ancho: number; alto: number };

/**
 * Cajas de los logos en una fila, al alto de la cabecera y con su proporción. Los que no caben en el ancho de la
 * imagen quedan fuera enteros (nunca se aplastan); un logo sin medidas no se dibuja.
 */
export function cajasDeLogos(medidas: readonly { ancho: number; alto: number }[], anchoUtil: number, alto = ALTO_DEL_LOGO): (CajaDeLogo | null)[] {
  let x = 0;
  return medidas.map((m) => {
    if (!(m.ancho > 0 && m.alto > 0)) return null;
    const ancho = (m.ancho / m.alto) * alto;
    if (x + ancho > anchoUtil) return null;
    const caja = { x, ancho, alto };
    x += ancho + ENTRE_LOGOS;
    return caja;
  });
}

/**
 * ¿Se puede pintar el logo sin manchar el lienzo? Un logo leído de otro origen (un zip abierto desde el disco con
 * `file:`) lo mancharía y el PNG entero fallaría: ese logo se omite. La prueba no deja error en la consola.
 */
function sePuedePintar(img: HTMLImageElement): boolean {
  if (!img.complete || !img.naturalWidth) return false;
  const prueba = document.createElement("canvas");
  prueba.width = 1;
  prueba.height = 1;
  const g = prueba.getContext("2d");
  if (!g) return false;
  try {
    g.drawImage(img, 0, 0, 1, 1);
    g.getImageData(0, 0, 1, 1);
    return true;
  } catch {
    return false;
  }
}

/** Propiedades de pintura de un dibujo SVG que sus clases dan por CSS. */
export const PINTURA_SVG = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "visibility",
  "color",
  "stop-color",
  "stop-opacity",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "dominant-baseline",
  "paint-order",
] as const;

/**
 * Corre `hacer` con la pintura de cada dibujo SVG del nodo escrita en línea, y la deja como estaba al terminar.
 * `html-to-image` copia un `<svg>` entero sin sus estilos calculados: el anillo de la dona, que toma el trazo de
 * sus clases (`stroke: var(--tb-tono)`), salía vacío porque la imagen no lleva las hojas de estilo.
 */
export async function conPinturaEnLinea<T>(nodo: Element, hacer: () => Promise<T>): Promise<T> {
  const antes: [Element, string | null][] = [];
  for (const el of nodo.querySelectorAll("svg *")) {
    if (!(el instanceof SVGElement)) continue;
    const calculado = getComputedStyle(el);
    antes.push([el, el.getAttribute("style")]);
    for (const p of PINTURA_SVG) {
      const v = calculado.getPropertyValue(p);
      if (v) el.style.setProperty(p, v);
    }
  }
  try {
    return await hacer();
  } finally {
    for (const [el, estilo] of antes) {
      if (estilo === null) el.removeAttribute("style");
      else el.setAttribute("style", estilo);
    }
  }
}

/**
 * Sin fuentes web en el documento no hay nada que incrustar: entonces `html-to-image` no lee las hojas de estilo,
 * que abiertas desde el disco no se dejan leer y dejaban errores en la consola. Si el navegador no dice sus fuentes,
 * se conserva la lectura.
 */
export function sinFuentesWeb(documento: Document): boolean {
  const fuentes = (documento as Document & { fonts?: { size: number } }).fonts;
  return fuentes !== undefined && fuentes.size === 0;
}

const DESPLAZA = /^(auto|scroll|overlay)$/;

/**
 * Despliega, mientras se dibuja la imagen, cada caja del nodo que se desplaza por dentro (el cuerpo de un bloque con una
 * lista larga, la lista de un mapa): sin alto tope, sin desplazamiento y sin el desvanecido de su borde, para que la
 * imagen muestre cada bloque entero y sin barras (prueba con un estudio real, R12: el PNG traía las barras grises y
 * cortaba la última fila). La fila de la página crece con el bloque (`grid-auto-rows: minmax(..., auto)`). Una caja que
 * se desplaza a lo ancho solo pierde la barra si su contenido cabe. Devuelve con qué dejarlo todo como estaba.
 */
export function desplegarParaLaImagen(nodo: HTMLElement): () => void {
  const antes: [HTMLElement, string | null][] = [];
  const cajas = [nodo, ...nodo.querySelectorAll<HTMLElement>("*")].filter((el) => {
    const c = getComputedStyle(el);
    return DESPLAZA.test(c.overflowY) || DESPLAZA.test(c.overflowX);
  });
  for (const el of cajas) {
    const c = getComputedStyle(el);
    const enAlto = DESPLAZA.test(c.overflowY);
    const anchoCabe = el.scrollWidth <= el.clientWidth + 1;
    antes.push([el, el.getAttribute("style")]);
    if (enAlto) {
      el.style.setProperty("overflow-y", "visible");
      el.style.setProperty("max-height", "none");
      if (el.scrollHeight > el.clientHeight + 1) el.style.setProperty("height", "auto");
      el.style.setProperty("mask-image", "none");
      el.style.setProperty("-webkit-mask-image", "none");
    }
    // Con `visible` en un eje, el otro tiene que ser `clip` o también se desplazaría.
    if (enAlto) el.style.setProperty("overflow-x", "clip");
    else if (anchoCabe) el.style.setProperty("overflow-x", "hidden");
    el.style.setProperty("scrollbar-width", "none");
  }
  return () => {
    for (const [el, estilo] of antes) {
      if (estilo === null) el.removeAttribute("style");
      else el.setAttribute("style", estilo);
    }
  };
}

/** Espera a que la página vuelva a pintarse con las cajas desplegadas (dos cuadros: el cambio de alto y lo que dispara). */
const dosCuadros = (): Promise<void> =>
  new Promise((listo) => {
    if (typeof requestAnimationFrame !== "function") {
      listo();
      return;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => listo()));
  });

function colorDe(nodo: HTMLElement, propiedad: string, respaldo: string): string {
  const v = getComputedStyle(nodo).getPropertyValue(propiedad).trim();
  return v || respaldo;
}

/** Fondo efectivo del nodo: el suyo o el del primer ancestro que pinta uno. */
function fondoDe(nodo: HTMLElement): string {
  for (let el: HTMLElement | null = nodo; el; el = el.parentElement) {
    const c = getComputedStyle(el).backgroundColor;
    if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) return c;
  }
  return "#ffffff";
}

/** Dibuja el nodo con su encabezado y su pie. Devuelve el PNG. */
export async function imagenDeNodo(nodo: HTMLElement, encabezado: Encabezado): Promise<Blob> {
  const { toCanvas } = await import("html-to-image");
  const fondo = fondoDe(nodo);
  const opciones = { pixelRatio: ESCALA, backgroundColor: fondo, filter: entraEnLaImagen, cacheBust: true, skipFonts: sinFuentesWeb(document) };
  const volver = desplegarParaLaImagen(nodo);
  let cuerpo: HTMLCanvasElement;
  try {
    await dosCuadros();
    cuerpo = await conPinturaEnLinea(nodo, () => toCanvas(nodo, opciones));
  } finally {
    volver();
  }
  const w = cuerpo.width / ESCALA;
  const h = cuerpo.height / ESCALA;
  const familia = getComputedStyle(nodo).fontFamily || "sans-serif";
  const texto = colorDe(nodo, "--tb-texto", getComputedStyle(nodo).color || "#1d2430");
  const suave = colorDe(nodo, "--tb-texto-suave", texto);

  const medidor = document.createElement("canvas").getContext("2d");
  if (!medidor) throw new Error("El navegador no permite dibujar la imagen.");
  medidor.font = `700 18px ${familia}`;
  const lineas = partirEnLineas(encabezado.titulo, w, (t) => medidor.measureText(t).width);
  const logos = (encabezado.logos ?? []).filter(sePuedePintar);
  const cajas = cajasDeLogos(logos.map((l) => ({ ancho: l.naturalWidth, alto: l.naturalHeight })), w);
  const conLogos = cajas.some((c) => c !== null);
  const fila = conLogos ? ALTO_DEL_LOGO + ENTRE_LOGOS : 0;
  const ante = encabezado.antetitulo ? 20 : 0;
  const cab = fila + ante + lineas.length * 24 + 12;
  const pie = 14 + encabezado.pie.length * 18;

  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round((w + MARGEN * 2) * ESCALA);
  lienzo.height = Math.round((h + MARGEN * 2 + cab + pie) * ESCALA);
  const g = lienzo.getContext("2d");
  if (!g) throw new Error("El navegador no permite dibujar la imagen.");
  g.scale(ESCALA, ESCALA);
  g.fillStyle = fondo;
  g.fillRect(0, 0, w + MARGEN * 2, h + MARGEN * 2 + cab + pie);
  g.textBaseline = "top";
  cajas.forEach((c, i) => {
    if (c) g.drawImage(logos[i], MARGEN + c.x, MARGEN, c.ancho, c.alto);
  });
  if (encabezado.antetitulo) {
    g.fillStyle = suave;
    g.font = `600 12.5px ${familia}`;
    g.fillText(encabezado.antetitulo, MARGEN, MARGEN + fila);
  }
  g.fillStyle = texto;
  g.font = `700 18px ${familia}`;
  lineas.forEach((l, i) => g.fillText(l, MARGEN, MARGEN + fila + ante + i * 24));
  g.drawImage(cuerpo, MARGEN, MARGEN + cab, w, h);
  g.fillStyle = suave;
  g.font = `500 12.5px ${familia}`;
  encabezado.pie.forEach((l, i) => g.fillText(l, MARGEN, MARGEN + cab + h + 14 + i * 18));
  return new Promise<Blob>((resolver, rechazar) => {
    lienzo.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error("El navegador no pudo dibujar la imagen."))), "image/png");
  });
}
