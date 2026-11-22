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

export type Encabezado = { titulo: string; antetitulo?: string | null; pie: readonly string[] };

const MARGEN = 24;
const ESCALA = 2;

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
  const cuerpo = await toCanvas(nodo, { pixelRatio: ESCALA, backgroundColor: fondo, filter: entraEnLaImagen, cacheBust: true });
  const w = cuerpo.width / ESCALA;
  const h = cuerpo.height / ESCALA;
  const familia = getComputedStyle(nodo).fontFamily || "sans-serif";
  const texto = colorDe(nodo, "--tb-texto", getComputedStyle(nodo).color || "#1d2430");
  const suave = colorDe(nodo, "--tb-texto-suave", texto);

  const medidor = document.createElement("canvas").getContext("2d");
  if (!medidor) throw new Error("El navegador no permite dibujar la imagen.");
  medidor.font = `700 18px ${familia}`;
  const lineas = partirEnLineas(encabezado.titulo, w, (t) => medidor.measureText(t).width);
  const ante = encabezado.antetitulo ? 20 : 0;
  const cab = ante + lineas.length * 24 + 12;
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
  if (encabezado.antetitulo) {
    g.fillStyle = suave;
    g.font = `600 12.5px ${familia}`;
    g.fillText(encabezado.antetitulo, MARGEN, MARGEN);
  }
  g.fillStyle = texto;
  g.font = `700 18px ${familia}`;
  lineas.forEach((l, i) => g.fillText(l, MARGEN, MARGEN + ante + i * 24));
  g.drawImage(cuerpo, MARGEN, MARGEN + cab, w, h);
  g.fillStyle = suave;
  g.font = `500 12.5px ${familia}`;
  encabezado.pie.forEach((l, i) => g.fillText(l, MARGEN, MARGEN + cab + h + 14 + i * 18));
  return new Promise<Blob>((resolver, rechazar) => {
    lienzo.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error("El navegador no pudo dibujar la imagen."))), "image/png");
  });
}
