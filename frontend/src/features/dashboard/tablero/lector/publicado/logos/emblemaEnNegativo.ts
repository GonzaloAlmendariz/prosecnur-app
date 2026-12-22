// La estrella del emblema de PULSO y de la PUCP va siempre clara (Gonzalo, 2026-12-22). Sobre fondo claro la da el
// emblema relleno, donde la estrella es un hueco; pasar ese mismo archivo a blanco sobre un fondo oscuro la deja oscura.
// Aquí se reconoce el emblema en un logo subido al estudio y se arma su versión para fondo oscuro: las letras en blanco
// y el emblema de contorno, con la estrella y el barco en blanco. Cualquier otro logo no se toca.
import { EMBLEMA_BLANCO } from "./emblemaBlanco";

/** Tinta (0 a 9) del emblema relleno en una rejilla de 24 x 24. Es la misma de `collection_mail_logo_emblema.R`. */
export const EMBLEMA_RELLENO = [
  "000000014688886410000000",
  "000001599999999996100000",
  "000038999999999999930000",
  "000399999999999999994000",
  "003999899999999999999300",
  "018999699999995599999910",
  "059997247999999689999960",
  "199997248999620001489991",
  "499999589998001000089994",
  "699999599950000320299997",
  "899999899900000410499998",
  "999999999700000600599999",
  "999999999812100610599999",
  "899999999985762530499999",
  "699999999852026796399997",
  "486567999814000389887994",
  "012144236933000003424970",
  "069835972120000000006400",
  "019996399635420000013610",
  "003999639995489888899300",
  "000499972899843799994000",
  "000039997269998532200000",
  "000001699833799996100000",
  "000000014787213310000000",
].join("");

const LADO = 24;
const PARECIDO_MINIMO = 0.9;
const ANCHO_DE_TRABAJO = 720;

export type Caja = { x: number; y: number; ancho: number; alto: number };

/** Cuánta tinta tiene cada píxel (0 a 1): lo oscuro y opaco. Un logo que ya es blanco se mide por su opacidad. */
export function tintaDe(px: Uint8ClampedArray): Float32Array {
  const n = px.length / 4;
  const luz = new Float32Array(n);
  let minima = 1;
  for (let i = 0; i < n; i += 1) {
    luz[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    if (px[i * 4 + 3] > 250 && luz[i] < minima) minima = luz[i];
  }
  const claro = minima > 0.9;
  const tinta = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = claro ? 1 : Math.min(1, Math.max(0, (1 - luz[i]) / (1 - minima)));
    tinta[i] = (t * px[i * 4 + 3]) / 255;
  }
  return tinta;
}

/** El emblema relleno al inicio del logo (la primera pieza hasta el primer espacio en blanco), o `null` si no es ese. */
export function buscarEmblema(tinta: Float32Array, ancho: number, alto: number): Caja | null {
  const columna = (x: number) => {
    for (let y = 0; y < alto; y += 1) if (tinta[y * ancho + x] > 0.3) return true;
    return false;
  };
  let x0 = 0;
  while (x0 < ancho && !columna(x0)) x0 += 1;
  let x1 = x0;
  while (x1 < ancho && columna(x1)) x1 += 1;
  const fila = (y: number) => {
    for (let x = x0; x < x1; x += 1) if (tinta[y * ancho + x] > 0.3) return true;
    return false;
  };
  let y0 = 0;
  while (y0 < alto && !fila(y0)) y0 += 1;
  let y1 = y0;
  while (y1 < alto && fila(y1)) y1 += 1;
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < LADO || h < LADO || Math.abs(w / h - 1) > 0.08) return null;

  const suma = new Float32Array(LADO * LADO);
  const cuenta = new Float32Array(LADO * LADO);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const k = Math.floor((y * LADO) / h) * LADO + Math.floor((x * LADO) / w);
      suma[k] += tinta[(y0 + y) * ancho + x0 + x];
      cuenta[k] += 1;
    }
  }
  const visto = Array.from(suma, (s, k) => s / cuenta[k]);
  const patron = Array.from(EMBLEMA_RELLENO, (c) => Number(c) / 9);
  return correlacion(visto, patron) >= PARECIDO_MINIMO ? { x: x0, y: y0, ancho: w, alto: h } : null;
}

function correlacion(a: number[], b: number[]): number {
  const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const ma = media(a);
  const mb = media(b);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i += 1) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

let emblemaCargado: Promise<HTMLImageElement> | null = null;
function cargarEmblema(): Promise<HTMLImageElement> {
  emblemaCargado ??= new Promise((listo, falla) => {
    const img = new Image();
    img.onload = () => listo(img);
    img.onerror = () => falla(new Error("No se pudo leer el emblema para fondo oscuro."));
    img.src = EMBLEMA_BLANCO;
  });
  return emblemaCargado;
}

const hechos = new Map<string, Promise<string | null>>();

/** El logo para fondo oscuro (data URI con las proporciones del original), o `null` si no lleva el emblema. */
export function logoEnNegativo(img: HTMLImageElement): Promise<string | null> {
  const clave = img.currentSrc || img.src;
  let hecho = hechos.get(clave);
  if (!hecho) {
    // Un logo que el navegador no deja leer (otro origen, sin lienzo) se queda con el blanco por filtro de siempre.
    hecho = componer(img).catch(() => null);
    hechos.set(clave, hecho);
  }
  return hecho;
}

async function componer(img: HTMLImageElement): Promise<string | null> {
  if (!img.naturalWidth || !img.naturalHeight) return null;
  const escala = Math.min(1, ANCHO_DE_TRABAJO / img.naturalWidth);
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(img.naturalWidth * escala);
  lienzo.height = Math.round(img.naturalHeight * escala);
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const tinta = tintaDe(datos.data);
  const caja = buscarEmblema(tinta, lienzo.width, lienzo.height);
  if (!caja) return null;
  for (let i = 0; i < tinta.length; i += 1) {
    const x = i % lienzo.width;
    const y = Math.floor(i / lienzo.width);
    const enEmblema = x <= caja.x + caja.ancho && y >= caja.y - 1 && y <= caja.y + caja.alto;
    datos.data.set([255, 255, 255, enEmblema ? 0 : Math.round(tinta[i] * 255)], i * 4);
  }
  ctx.putImageData(datos, 0, 0);
  ctx.drawImage(await cargarEmblema(), caja.x, caja.y, caja.ancho, caja.alto);
  return lienzo.toDataURL("image/png");
}
