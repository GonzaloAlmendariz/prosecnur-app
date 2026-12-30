// Dibujos conceptuales de filas y columnas: escala apilada, divergente, barras, columnas, series por categoría,
// histograma, brecha y rango. Cada uno acomoda sus filas al alto que tiene; la letra no baja de LETRA_MINIMA.

import type { DibujoBarras, DibujoBrecha, DibujoDivergente, DibujoEscala, DibujoGrupos, DibujoHistograma, DibujoRango, FilaEscala } from "../../../../../api/graficosMaqueta";
import { cifraSobreBarra, textoSobre } from "../../../estilo/modeloColoresRespuestas";
import { claveDeBarra } from "../../editorGrafico/clavesDeBarra";
import { partirPalabras, renglones } from "./medirTexto";
import { altoLeyenda, enjambre, figura, LETRA_MINIMA, MAX_FILAS, mayores, plural, suma, TINTA, type Caja, type Trazador } from "./piezas";

/** Alto mínimo de una fila con su rótulo en un renglón. */
const FILA_MIN = 19, FILA_JUNTA = 16.5;

/** Cuántas filas se dibujan y dónde termina su zona (deja el renglón de "y N más" si no caben todas). */
export function repartirFilas(n: number, alto: number, max = MAX_FILAS): { filas: number; alto: number; resto: number } {
  const caben = Math.max(1, Math.min(max, Math.floor(alto / FILA_MIN)));
  // Antes de callar una o dos filas, las filas se juntan un poco: la letra de 13 px aún tiene su renglón.
  if (n <= caben || (n <= max && alto >= n * FILA_JUNTA)) return { filas: n, alto, resto: 0 };
  const conNota = Math.max(1, Math.min(max, Math.floor((alto - 19) / FILA_MIN)));
  return { filas: conNota, alto: alto - 19, resto: n - conNota };
}

export const letraFila = (paso: number): number => (paso >= 39 ? 14 : LETRA_MINIMA);
/** ¿Caben dos renglones de rótulo en la fila? */
const dosRenglones = (paso: number, z: number): boolean => paso >= z * 2.4;
/** Separación máxima entre filas de una escala, para que dos barras no queden una en cada extremo. */
const PASO_MAX = 78;
const letraCifra = (paso: number): number => (paso >= 32 ? 19 : paso >= 24 ? 16 : 14);
const sobre = (color: string): string => (textoSobre(color) === "claro" ? TINTA.claro : TINTA.texto);

/** Columna de rótulos: lo que pide el más largo (en dos renglones si la fila los admite), hasta dos quintos del ancho. */
export function columnaRotulos(t: Trazador, rotulos: readonly string[], w: number, z: number, paso: number): number {
  const dos = dosRenglones(paso, z);
  const pide = Math.max(...rotulos.map((r) => { const a = t.ancho(r, z); return dos && a > w * 0.3 ? a * 0.56 + 14 : a; })) + 16;
  const comun = t.inicio && w >= 520 ? w * t.inicio : 0;   // solo un rótulo que no entra corre el inicio
  // Rótulos cortos: el gráfico empieza más a la izquierda, también en un solo lugar. Decide el tamaño que tendrán en la lámina
  // (14 pt en 12.3 in de ancho útil, lamina_inicio.R): la letra del lienzo es mayor y parte en dos lo que allá va en una línea.
  const mide = (q: number) => Math.max(...rotulos.map((r) => t.ancho(r, q)));
  if (comun && t.inicioCorto && mide(w * 0.0158) + w * 0.028 <= w * t.inicioCorto && (dos || mide(z) + 12 <= w * t.inicioCorto)) return w * t.inicioCorto;
  return Math.max(comun, Math.min(w * (w < 420 ? 0.5 : 0.42), Math.max(w * 0.16, pide)));
}

/** La cifra de una barra: dentro, en su extremo, si la lámina la lleva ahí y cabe; si no, al lado. */
export function cifraDeBarra(t: Trazador, cifra: string, x: number, y: number, largo: number, h: number, color: string, tope: number, z = 14): void {
  const a = t.ancho(cifra, z, 700);
  // En una barra más delgada que su cifra va al lado, salvo que ahí se monte con el extremo de la barra.
  if (largo >= a + 6 && (h >= z + 1 || x + largo + 6 + a > tope)) t.texto(x + largo - 4, y + z * 0.36, cifra, z, { ancla: "end", peso: 700, cifra: true, color: color === TINTA.principal ? TINTA.claro : cifraSobreBarra(color) === "claro" ? TINTA.claro : TINTA.texto });
  else t.texto(Math.min(x + largo + 6, tope - a), y + z * 0.36, cifra, z, { peso: 700, cifra: true });
}

/** El color de una fila sin diferencia marcada. */
export const colorTenue = (color: string): string => `color-mix(in srgb, ${color} 45%, var(--pulso-surface))`;

/** Rótulos que comparten el comienzo y no caben enteros: se muestra la parte que los distingue. */
export function rotulosDistintivos(rotulos: readonly string[], cabe: (r: string) => boolean): string[] {
  const palabras = rotulos.map((r) => r.split(" ")), comun = palabras.map((a, i) => Math.max(0, ...palabras.map((b, j) => {
    let n = 0;
    while (i !== j && n < a.length - 1 && n < b.length - 1 && a[n] === b[n]) n += 1;
    return n;
  })));
  const clave = (i: number) => palabras[i].slice(0, comun[i]).join(" ");
  const cortos = new Set(rotulos.flatMap((r, i) => (comun[i] >= 4 && !cabe(r) ? [clave(i)] : [])));
  return rotulos.map((r, i) => (cortos.has(clave(i)) ? `…${palabras[i].slice(comun[i]).join(" ")}` : r));
}

/** Los segmentos de una fila apilada; las cifras de adentro sólo cuando no hay una columna que las resuma. */
function apilada(t: Trazador, f: FilaEscala, colores: readonly string[], x: number, y: number, w: number, h: number, orden: number, conCifras: boolean): void {
  const total = suma(f.u) || 1;
  let a = x;
  const cifras: { x: number; texto: string; color: string }[] = [];
  t.datos("x", x, y, orden, f.u.map((v, i) => {
    const an = (w * v) / total, r = { x: a, y: y - h / 2, w: an > 1.5 ? an - 1 : an, h, color: colores[i] };
    if (conCifras && f.cifras[i] && an >= t.ancho(f.cifras[i], LETRA_MINIMA, 700) + 6) cifras.push({ x: a + an / 2, texto: f.cifras[i], color: sobre(colores[i]) });
    a += an;
    return r;
  }));
  for (const c of cifras) t.texto(c.x, y + 5, c.texto, LETRA_MINIMA, { ancla: "middle", peso: 700, color: c.color, cifra: true });
}

/** Una sola fila: la barra grande con sus cifras y el Top Two Box aparte. */
function escalaUna(t: Trazador, d: DibujoEscala, c: Caja): void {
  const f = d.filas[0], colores = d.categorias.map((k) => k.color), ley = d.categorias.filter((k, i) => k.leyenda && f.u[i] > 0);
  const conCaja = !!f.caja && c.w >= 200, wCaja = conCaja ? (c.w >= 480 ? 128 : 84) : 0, w = c.w - wCaja;
  const hl = altoLeyenda(ley, c.x, c.x + w, t.familia), alto = c.h - (hl && c.h - hl > 40 ? hl : 0);
  const h = Math.min(58, Math.max(22, alto * 0.4)), y = c.y + alto / 2, total = suma(f.u) || 1;
  let a = c.x;
  const textos: { x: number; s: string; z: number; color: string }[] = [];
  t.datos("x", c.x, y, 0, f.u.map((v, i) => {
    const an = (w * v) / total, s = f.cifras[i] ?? "", z = h >= 44 && an >= t.ancho(s, 21, 700) + 14 ? 21 : 14;
    if (s && an >= t.ancho(s, z, 700) + 6) textos.push({ x: a + an / 2, s, z, color: sobre(colores[i]) });
    const r = { x: a, y: y - h / 2, w: an > 1.5 ? an - 1 : an, h, color: colores[i] };
    a += an;
    return r;
  }));
  for (const s of textos) t.texto(s.x, y + s.z * 0.36, s.s, s.z, { ancla: "middle", peso: 700, color: s.color, cifra: true });
  if (conCaja) {
    const z = Math.max(14, ...textos.map((s) => s.z));   // del tamaño de las cifras de la barra (Gonzalo, 2026-12-22)
    t.texto(c.x + c.w, y + z * 0.36, f.caja as string, z, { ancla: "end", peso: 700, color: TINTA.mejor, cifra: true });
    // El rótulo va sobre la cifra, en los renglones que haga falta para no pisar la barra.
    t.texto(c.x + c.w, y - Math.max(h / 2, z * 0.4) - 7, d.caja ?? "", LETRA_MINIMA, { ancla: "end", peso: 700, color: TINTA.mejor, max: Math.max(wCaja + 40, d.filas[0].rotulo ? 120 : c.w * 0.6) });
  }
  if (alto < c.h) t.leyenda(ley, c.x, c.x + w, c.y + c.h - 3);
  t.zona(claveDeBarra(t.bloqueActual, f), { x: c.x - 6, y: y - h / 2 - 6, w: c.w + 12, h: h + 12 });
}

/** Las filas que se dibujan: temas completos mientras quepan. */
function filasPorTema(filas: readonly FilaEscala[], max: number): FilaEscala[] {
  if (filas.length <= max || !filas[0]?.tema) return filas.slice(0, max);
  let n = 0;
  while (n < filas.length) {
    let fin = n;
    while (fin < filas.length && filas[fin].tema === filas[n].tema) fin += 1;
    if (fin > max) break;
    n = fin;
  }
  return filas.slice(0, n || max);
}

/** `leyenda: false` cuando varios bloques comparten la suya. */
export function dibujarEscala(t: Trazador, d: DibujoEscala, c: Caja, conRotulos = true, leyenda = true): void {
  if (d.filas.length === 1 && !conRotulos) { escalaUna(t, d, c); return; }
  const colores = d.categorias.map((k) => k.color);
  const conCaja = d.filas.some((f) => f.caja), conCaja2 = d.filas.some((f) => f.caja2) && c.w >= 420;
  const ley = d.categorias.filter((k, i) => k.leyenda && d.filas.some((f) => f.u[i] > 0));
  const hl = altoLeyenda(ley, c.x, c.x + c.w, t.familia);
  // La segunda columna de cifras va al borde y la primera, a su izquierda; sus títulos, en uno a tres renglones.
  const wSuma = d.suma && c.w >= 420 ? 88 : 0, tituloSuma = wSuma ? partirPalabras(d.suma ?? "", wSuma - 4, LETRA_MINIMA, 400, t.familia) : "";
  const cabeza = wSuma ? [18, 36, 56][renglones(tituloSuma, wSuma - 4, LETRA_MINIMA, 400, c.h >= 260 ? 3 : 2, t.familia).length - 1] ?? 18 : 18;
  let y0 = c.y + (conCaja ? cabeza : 0);
  const conLeyenda = leyenda && hl > 0 && c.h - hl - (y0 - c.y) >= FILA_MIN * Math.min(3, d.filas.length);
  const libre = c.h - (y0 - c.y) - (conLeyenda ? hl : 0);
  const r = repartirFilas(d.filas.length, libre, t.maxFilas), filas = filasPorTema(d.filas, r.filas), resto = d.filas.length - filas.length;
  const temas = [...new Set(filas.map((f) => f.tema))].filter((x): x is string => !!x);
  // Los temas van en su columna sólo si agrupan filas y hay ancho; si no, acompañan al rótulo.
  const colTema = temas.length && c.w >= 520 && filas.length > temas.length ? Math.min(210, c.w * 0.27, Math.max(90, 18 + Math.max(...temas.map((x) => t.ancho(x, 14, 700))))) : 0;
  // Las filas sin tema cierran la lista, separadas como un tema más.
  const sinTema = colTema > 0 && filas.some((f) => !f.tema), huecos = colTema ? temas.length - 1 + (sinTema ? 1 : 0) : 0;
  // Entre dos temas hay aire, que es lo que los separa cuando la línea está apagada.
  const util = resto ? libre - 19 : libre, aire = huecos ? Math.min(16, (util / filas.length) * 0.3) : 0;
  const paso = Math.min(PASO_MAX, (util - aire * huecos) / filas.length), z = letraFila(paso), h = Math.min(26, paso * 0.6);
  const rotulo = (f: FilaEscala) => (f.tema && !colTema && temas.length > 1 ? (f.rotulo ? `${f.tema}, ${f.rotulo}` : f.tema) : f.rotulo);
  const xCaja = c.x + c.w - wSuma;
  const wCaja = (conCaja ? (c.w >= 420 ? 64 : 50) : 0) + wSuma, wCaja2 = conCaja2 ? 64 : 0;
  const rotulos = rotulosDistintivos(filas.map(rotulo), (r) => dosRenglones(paso, z) || t.ancho(r, z) <= (c.w - colTema) * (c.w - colTema < 420 ? 0.5 : 0.42) - 16);
  // El inicio común cuenta desde el margen: la columna de temas es parte de él.
  // Con grupos y rótulos cortos cabe en el inicio corto si las dos columnas, con la letra de la lámina (13 pt), entran en él.
  const mayor = (xs: readonly string[], q: number, peso: number) => Math.max(...xs.map((x) => t.ancho(x, q, peso)));
  const corto = colTema && t.inicioCorto && mayor(temas, c.w * 0.0144, 700) + mayor(rotulos, c.w * 0.0144, 400) + c.w * 0.038 <= c.w * t.inicioCorto
    && (dosRenglones(paso, z) || colTema + mayor(rotulos, z, 400) + 16 <= c.w * t.inicioCorto) ? t.inicioCorto : null;
  const wRot = colTema && t.inicio ? (corto ? c.w * corto - colTema : Math.max(90, c.w * t.inicio - colTema)) : columnaRotulos(t, rotulos, c.w - colTema, z, paso);
  const bx = c.x + colTema + wRot, bw = c.w - colTema - wRot - wCaja - wCaja2;
  // Con dos o tres filas el bloque no se estira a todo el alto: queda junto y centrado.
  if (!resto) y0 += (libre - paso * filas.length - aire * huecos) / 2;
  const colorCaja = d.parcial ? undefined : d.cajaNeutra ? TINTA.texto : TINTA.mejor;
  if (conCaja) t.texto(xCaja, c.y + cabeza - 7, d.caja ?? "", LETRA_MINIMA, { ancla: "end", peso: 700, color: colorCaja, max: wSuma ? 110 : conCaja2 ? 84 : c.w * 0.5 });
  if (wSuma) t.bloque(c.x + c.w, c.y + cabeza / 2 - 2, tituloSuma, wSuma - 4, cabeza, LETRA_MINIMA, { ancla: "end", color: TINTA.suave });
  if (conCaja2) t.texto(bx, c.y + 11, `${d.caja2 ?? ""}, a la izquierda`, LETRA_MINIMA, { peso: 700, color: TINTA.peor, max: bw * 0.6 });
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5) + (aire ? aire * (f.tema ? temas.indexOf(f.tema) : huecos) : 0), xb = bx + wCaja2;
    t.bloque(c.x + colTema, y, rotulos[i], wRot - 16, paso, z, { peso: f.total ? 700 : 400 });
    apilada(t, f, colores, xb, y, bw, h, i, !conCaja || !!d.parcial);
    if (conCaja2 && f.caja2) t.texto(xb - 10, y + 6, f.caja2, z, { ancla: "end", peso: 700, color: TINTA.peor, cifra: true });
    if (wSuma && f.suma) t.texto(c.x + c.w, y + z * 0.36, f.suma, z, { ancla: "end", color: TINTA.suave, cifra: true });
    if (f.caja) t.texto(xCaja, y + z * 0.36, f.caja, z, { ancla: "end", peso: 700, color: colorCaja, cifra: true });
    t.zona(claveDeBarra(t.bloqueActual, f), { x: c.x + colTema - 6, y: y - paso / 2 + 1, w: c.w - colTema + 12, h: paso - 2 });
  });
  if (colTema) {
    let y = y0;
    const altos = temas.map((tema) => paso * filas.filter((f) => f.tema === tema).length);
    // Si un enunciado no entra completo, todos bajan un punto o dos: antes una letra menor que un texto cortado.
    const entra = (q: number) => temas.every((tema, k) => !t.seCorta(tema, colTema - 16, altos[k], q, 700));
    const zt = [z, z - 1, z - 2].find((q) => q >= LETRA_MINIMA && entra(q)) ?? z;
    temas.forEach((tema, k) => {
      if (k && t.filete) t.marco(c.x, y - aire / 2 - 0.5, c.w, 1, TINTA.linea);
      t.bloque(c.x, y + altos[k] / 2, tema, colTema - 16, altos[k], zt, { peso: 700 });
      y += altos[k] + aire;
    });
  }
  if (resto) t.texto(c.x, y0 + libre - 4, plural(resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
  if (conLeyenda) t.leyenda(ley, c.x, c.x + c.w, c.y + c.h - 3);
}

export function dibujarDivergente(t: Trazador, d: DibujoDivergente, c: Caja): void {
  const orden = [...d.ordenNeg].reverse().concat(d.categorias.flatMap((k, i) => (k.lado === "neu" ? [i] : [])), d.ordenPos);
  const ley = orden.map((k) => d.categorias[k]).filter(Boolean), hl = altoLeyenda(ley, c.x, c.x + c.w, t.familia);
  const conLeyenda = hl > 0 && c.h - hl >= FILA_MIN * 3, libre = c.h - (conLeyenda ? hl : 0);
  const r = repartirFilas(d.filas.length, libre, t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, z = letraFila(paso), h = Math.min(24, paso * 0.6);
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), zc = Math.min(17, letraCifra(paso));
  const neu = d.categorias.findIndex((k) => k.lado === "neu");
  const lado = (f: (typeof filas)[number], ks: readonly number[]) => suma(ks.map((k) => f.u[k] ?? 0)) + (neu >= 0 ? (f.u[neu] ?? 0) / 2 : 0);
  const mn = Math.max(0.02, ...filas.map((f) => lado(f, d.ordenNeg))), mp = Math.max(0.02, ...filas.map((f) => lado(f, d.ordenPos)));
  const x0 = c.x + wRot + 44, esc = (c.w - wRot - 44 - 46) / (mn + mp), eje = x0 + mn * esc;
  filas.forEach((f, i) => {
    const y = c.y + paso * (i + 0.5);
    t.bloque(c.x, y, f.rotulo, wRot - 12, paso, z);
    const rects: { x: number; y: number; w: number; h: number; color: string }[] = [];
    const medio = neu >= 0 ? ((f.u[neu] ?? 0) / 2) * esc : 0;
    if (medio) rects.push({ x: eje - medio, y: y - h / 2, w: medio * 2, h, color: d.categorias[neu].color });
    let a = eje - medio, b = eje + medio;
    for (const k of d.ordenNeg) { const w = (f.u[k] ?? 0) * esc; a -= w; rects.push({ x: a, y: y - h / 2, w: Math.max(0, w - 1), h, color: d.categorias[k]?.color ?? TINTA.linea }); }
    for (const k of d.ordenPos) { const w = (f.u[k] ?? 0) * esc; rects.push({ x: b + 1, y: y - h / 2, w: Math.max(0, w - 1), h, color: d.categorias[k]?.color ?? TINTA.linea }); b += w; }
    t.datos("x", eje, y, i, rects);
    t.texto(a - 7, y + zc * 0.36, f.neg, zc, { ancla: "end", peso: 700, color: TINTA.peor, cifra: true });
    t.texto(b + 8, y + zc * 0.36, f.pos, zc, { peso: 700, color: TINTA.mejor, cifra: true });
  });
  t.marco(eje, c.y, 1.2, r.alto, TINTA.texto);
  if (r.resto) t.texto(c.x, c.y + libre - 4, plural(r.resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
  if (conLeyenda) t.leyenda(ley, c.x, c.x + c.w, c.y + c.h - 3);
}

const colorBarra = (f: { color: string | null; destacada: boolean }, hayDestacada: boolean): string =>
  f.color ?? (hayDestacada && !f.destacada ? "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 42%, var(--pulso-surface))" : TINTA.principal);

/** Devuelve dónde quedaron las filas, para la llave de una dependencia. */
export function dibujarBarras(t: Trazador, d: DibujoBarras, c: Caja): { y0: number; paso: number; h: number; n: number } | null {
  if (d.orientacion === "columnas" && c.h >= (d.pedida ? 80 : 110) && c.w / d.filas.length >= 44) { columnas(t, d, c); return null; }
  const y0 = c.y + (d.encabezado ? 18 : 0), alto = c.h - (y0 - c.y);
  const r = repartirFilas(d.filas.length, alto, t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, z = letraFila(paso), zc = letraCifra(paso);
  if (r.resto && c.h < 130) { barrasResumen(t, d, c); return null; }
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), dentro = !!d.dentro && !d.punto, wc = dentro ? 0 : Math.max(...filas.map((f) => t.ancho(f.cifra, zc, 700))) + 12;
  const x = c.x + wRot, w = c.w - wRot - wc, h = Math.min(28, paso * 0.62), dest = filas.some((f) => f.destacada);
  if (d.encabezado) t.texto(c.x + c.w, c.y + 11, d.encabezado, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, max: c.w * 0.7 });
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5);
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, z, { peso: f.destacada ? 700 : 400 });
    const largo = w * Math.min(1, f.v / d.tope), color = colorBarra(f, dest);
    if (d.punto) {
      const r0 = Math.min(8, paso * 0.26);
      t.marco(x, y - 0.5, w, 1, TINTA.linea);
      t.datos("x", x, y, i, [{ x, y: y - 1.5, w: largo, h: 3, color }]);
      t.piezas.push({ tipo: "punto", x: x + Math.max(r0, Math.min(w - r0, largo)), y, r: r0, color });
    } else {
      t.marco(x, y - h / 2, w, h, TINTA.pista);
      t.datos("x", x, y, i, [{ x, y: y - h / 2, w: largo, h, color }]);
    }
    if (dentro) cifraDeBarra(t, f.cifra, x, y, largo, h, color, c.x + c.w, Math.min(zc, h >= 20 ? 16 : 14));
    else t.texto(c.x + c.w, y + zc * 0.36, f.cifra, zc, { ancla: "end", peso: 700, cifra: true });
  });
  if (r.resto) t.texto(c.x, c.y + c.h - 4, plural(r.resto, "opción", "opciones"), LETRA_MINIMA, { color: TINTA.suave });
  return { y0, paso, h, n: filas.length };
}

/** Panel chico donde no caben todas las filas: la silueta de todas y la mayor en grande, en vez de cortar la lista. */
function barrasResumen(t: Trazador, d: DibujoBarras, c: Caja): void {
  const m = mayores(d.filas), w = c.w * (c.w >= 480 ? 0.3 : 0.38), paso = Math.min(18, c.h / d.filas.length), y0 = c.y + (c.h - paso * d.filas.length) / 2;
  d.filas.forEach((f, i) => t.datos("x", c.x, y0 + paso * i, i, [{ x: c.x, y: y0 + paso * i + 1, w: (w * f.v) / (m.filas[0].v || 1), h: Math.max(2, paso - 3), color: f.color ?? colorBarra({ color: null, destacada: m.filas.includes(f) }, true) }]));
  figura(t, c.x + w + 18, c, m.cifra, m.rotulo);
}

function columnas(t: Trazador, d: DibujoBarras, c: Caja): void {
  const paso = c.w / d.filas.length, z = 14, dos = d.filas.some((f) => t.ancho(f.rotulo, z) > paso - 8), pie = dos ? 38 : 22;
  const b = c.y + c.h - pie, zc = paso >= 62 ? 20 : 16, top = c.y + zc + 8, m = Math.max(...d.filas.map((f) => f.v)) || 1, dest = d.filas.some((f) => f.destacada);
  d.filas.forEach((f, i) => {
    const x = c.x + paso * (i + 0.5), h = ((b - top) * f.v) / m, w = Math.min(86, paso * 0.6);
    t.datos("y", x, b, i, [{ x: x - w / 2, y: b - h, w, h, color: colorBarra(f, dest) }]);
    t.texto(x, b - h - 7, f.cifra, zc, { ancla: "middle", peso: 700, cifra: true });
    t.bloque(x, b + pie / 2 + 1, f.rotulo, paso - 6, pie, dos ? LETRA_MINIMA : z, { ancla: "middle" });
  });
  t.marco(c.x, b, c.w, 1.2, TINTA.linea);
}

export function dibujarGrupos(t: Trazador, d: DibujoGrupos, c: Caja): void {
  const hl = altoLeyenda(d.series, c.x, c.x + c.w, t.familia), conLeyenda = hl > 0 && c.h - hl >= 60, libre = c.h - (conLeyenda ? hl : 0);
  // Cada fila lleva una barra por serie: caben menos filas, cada barra con su cifra.
  const n = Math.max(1, d.series.length), max = Math.max(1, Math.min(t.maxFilas, Math.floor(libre / (n * 15 + 6)))), filas = d.filas.slice(0, d.filas.length > max ? Math.max(1, Math.floor((libre - 19) / (n * 15 + 6))) : max);
  const resto = d.filas.length - filas.length, paso = (libre - (resto ? 19 : 0)) / filas.length, hb = Math.min(20, (paso - 6) / n), z = letraFila(paso);
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), x = c.x + wRot, w = c.w - wRot - (d.dentro ? 0 : 48);
  filas.forEach((f, i) => {
    const y = c.y + paso * i + (paso - hb * n) / 2;
    t.bloque(c.x, c.y + paso * (i + 0.5), f.rotulo, wRot - 14, paso, z);
    d.series.forEach((s, j) => {
      const an = w * Math.min(1, (f.v[j] ?? 0) / d.tope), yy = y + hb * j, color = f.tenue ? colorTenue(s.color) : s.color;
      if (d.dentro) t.marco(x, yy + 1, w, hb - 2, TINTA.pista);
      t.datos("x", x, yy, i, [{ x, y: yy + 1, w: an, h: hb - 2, color }]);
      if (d.dentro) cifraDeBarra(t, f.cifras[j] ?? "", x, yy + hb / 2, an, hb - 2, f.tenue ? "#ffffff" : s.color, c.x + c.w, LETRA_MINIMA);
      else t.texto(x + an + 6, yy + hb / 2 + 5, f.cifras[j] ?? "", LETRA_MINIMA, { peso: 700, cifra: true });
    });
  });
  if (resto) t.texto(c.x, c.y + libre - 4, plural(resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
  if (conLeyenda) t.leyenda(d.series, c.x, c.x + c.w, c.y + c.h - 3);
}

export function dibujarHistograma(t: Trazador, d: DibujoHistograma, c: Caja): void {
  const hl = altoLeyenda(d.grupos, c.x, c.x + c.w, t.familia), conLeyenda = hl > 0 && c.h - hl >= 90, y0 = c.y + (d.nota ? 18 : 0);
  const b = c.y + c.h - 21 - (conLeyenda ? hl : 0), paso = c.w / d.filas.length, zc = paso >= 40 ? 17 : LETRA_MINIMA, top = y0 + zc + 6;
  const m = Math.max(...d.filas.map((f) => suma(f.v))) || 1, cada = Math.max(1, Math.ceil(Math.max(...d.rotulos.map((r) => t.ancho(r, LETRA_MINIMA) + 8)) / paso));
  if (d.nota) t.texto(c.x + c.w, c.y + 11, d.nota, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, max: c.w });
  d.filas.forEach((f, i) => {
    const x = c.x + paso * (i + 0.5);
    let y = b;
    t.datos("y", x, b, i, f.v.map((v, j) => { const h = ((b - top) * v) / m; y -= h; return { x: x - paso * 0.42, y, w: paso * 0.84, h, color: d.grupos[j]?.color ?? TINTA.principal }; }));
    if (t.ancho(f.cifra, zc, 700) <= paso + 2) t.texto(x, y - 6, f.cifra, zc, { ancla: "middle", peso: 700, cifra: true });
    if (i % cada === 0) t.texto(x, b + 17, d.rotulos[i] ?? "", LETRA_MINIMA, { ancla: "middle" });
  });
  t.marco(c.x, b, c.w, 1.2, TINTA.linea);
  if (conLeyenda) t.leyenda(d.grupos, c.x, c.x + c.w, c.y + c.h - 3);
}

export function dibujarBrecha(t: Trazador, d: DibujoBrecha, c: Caja): void {
  if (d.barras && d.grupos.length === 2) { dibujarBarrasDeDiferencia(t, d, c); return; }
  const conDif = d.filas.some((f) => f.diferencia), tope = c.x + c.w - (conDif && c.w >= 420 ? 90 : 0);
  // La leyenda pasa a otro renglón antes que cortar un nombre. Con el más alto y el más bajo, el nombre va en cada fila.
  const lugares: { x: number; k: number }[] = [];
  let lx = c.x, k = 0;
  for (const g of d.extremos ? [] : d.grupos) {
    const w = t.ancho(g.rotulo, 14) + 19;
    if (lx > c.x && lx + w > tope) { lx = c.x; k += 1; }
    lugares.push({ x: lx, k });
    lx += w + 19;
  }
  const cab = 24 + k * 19, y0 = c.y + cab;
  lugares.forEach((l, i) => {
    t.piezas.push({ tipo: "punto", x: l.x + 7, y: c.y + 7 + l.k * 19, r: 6, color: d.grupos[i].color });
    t.texto(l.x + 19, c.y + 12 + l.k * 19, d.grupos[i].rotulo, 14, { max: tope - l.x - 19 });
  });
  if (conDif && c.w >= 420) t.texto(c.x + c.w, c.y + 12, d.encabezado, LETRA_MINIMA, { ancla: "end", peso: 700, color: TINTA.suave, max: 86 });
  const r = repartirFilas(d.filas.length, c.h - cab, t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, z = letraFila(paso), zc = letraCifra(paso);
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), wDif = conDif ? 52 : 0, x0 = c.x + wRot + 34, x1 = c.x + c.w - wDif - 36;
  const X = (v: number) => x0 + (Math.min(d.eje[1], Math.max(d.eje[0], v)) - d.eje[0]) / (d.eje[1] - d.eje[0]) * (x1 - x0), rad = Math.min(8, paso * 0.26);
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5), con = f.v.flatMap((v, j) => (v === null ? [] : [{ v, j, x: X(v) }])).sort((a, b) => a.v - b.v);
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, z);
    t.marco(c.x + wRot, y - 0.5, x1 - c.x - wRot + 34, 1, TINTA.linea);
    if (!con.length) return;
    const a = con[0], b = con[con.length - 1];
    if (con.length > 1) t.datos("x", a.x, y, i, [{ x: a.x, y: y - 2.5, w: b.x - a.x, h: 5, color: "color-mix(in srgb, var(--pulso-text-muted) 45%, var(--pulso-surface))" }]);
    const iguales = con.length === 2 && Math.abs(a.x - b.x) < 1;
    // Dos públicos con la misma cifra o casi: sus puntos se separan a lo alto, como en la lámina.
    const dy = con.length > 2 && !d.extremos ? enjambre(con.map((p) => p.x), rad * 1.25, Math.max(rad * 1.25, paso / 2 - rad)) : con.map(() => 0);
    const medio = (v: number) => !!d.extremos && v !== a.v && v !== b.v;
    [...con.keys()].sort((p, q) => Number(medio(con[q].v)) - Number(medio(con[p].v))).forEach((k) => {
      const p = con[k];
      t.piezas.push({ tipo: "punto", x: p.x, y: y + dy[k], r: medio(p.v) ? rad * 0.7 : rad, color: medio(p.v) ? "color-mix(in srgb, var(--pulso-text-muted) 60%, var(--pulso-surface))" : d.grupos[p.j]?.color ?? TINTA.principal, ...(iguales && k === 1 ? { mitad: true } : {}) });
    });
    if (d.extremos && paso >= 36) {
      const nombres = (v: number) => con.filter((p) => p.v === v).map((p) => d.grupos[p.j]?.rotulo ?? "").join(" y "), na = nombres(a.v), nb = a.v === b.v ? "" : nombres(b.v), zn = LETRA_MINIMA, wa = t.ancho(na, zn), wb = t.ancho(nb, zn);
      const xa = Math.max(c.x + wRot, a.x + rad - wa), xb = Math.max(xa + wa + 10, Math.min(c.x + c.w - wDif - wb, b.x - rad));
      t.texto(xa, y + rad + zn, na, zn, { color: TINTA.suave, halo: true });
      if (nb) t.texto(xb, y + rad + zn, nb, zn, { color: TINTA.suave, halo: true });
    }
    t.texto(a.x - rad - 5, y + 5, f.cifras[a.j] ?? "", LETRA_MINIMA, { ancla: "end", cifra: true, halo: true });
    if (con.length > 1 && !iguales) t.texto(b.x + rad + 5, y + 5, f.cifras[b.j] ?? "", LETRA_MINIMA, { cifra: true, halo: true });
    if (!f.diferencia) return;
    // La diferencia marcada va en un recuadro y las demás en gris, como en la lámina.
    if (f.marca === "grande") { const w = t.ancho(f.diferencia, zc, 700) + 14; t.marco(c.x + c.w - w + 5, y - zc * 0.68, w, zc * 1.4, TINTA.principal, { rx: 2 }); }
    t.texto(c.x + c.w - (f.marca === "grande" ? 2 : 0), y + zc * 0.36, f.diferencia, zc, { ancla: "end", peso: 700, cifra: true, ...(f.marca ? { color: f.marca === "grande" ? "#ffffff" : TINTA.suave } : {}) });
  });
  if (r.resto) t.texto(c.x, c.y + c.h - 4, plural(r.resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
}

/** La diferencia entre dos grupos en barras: a la derecha del cero donde el primero es mayor, a la izquierda donde lo es el segundo. */
function dibujarBarrasDeDiferencia(t: Trazador, d: DibujoBrecha, c: Caja): void {
  const dif = d.filas.map((f) => (typeof f.v[0] === "number" && typeof f.v[1] === "number" ? f.v[0] - f.v[1] : null));
  const conN = !!d.casos && !!d.conCifras && c.w >= 560 && c.h >= 200, cab = (d.lados?.some(Boolean) && c.h >= 200 ? 42 : 24) + (conN ? 15 : 0), y0 = c.y + cab, yc = c.y + (cab - 10) / 2;
  const r = repartirFilas(d.filas.length, c.h - cab, t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, z = letraFila(paso);
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), wCif = d.conCifras && c.w >= 560 ? Math.min(118, Math.max(56, ...d.grupos.map((g) => Math.max(...g.rotulo.split(" ").map((p) => t.ancho(p, LETRA_MINIMA, 700))) + 10))) : 0, x0 = c.x + wRot + 2 * wCif + 40, x1 = c.x + c.w - 40, h = Math.min(22, paso * 0.5);
  const izq = Math.max(0.01, ...dif.map((v) => Math.max(0, -(v ?? 0)))), der = Math.max(0.01, ...dif.map((v) => Math.max(0, v ?? 0)));
  const lo = Math.max(izq, der * 0.25), hi = Math.max(der, izq * 0.25);   // el lado sin barras conserva sitio para su nombre
  const cero = x0 + (x1 - x0) * (lo / (lo + hi)), esc = (x1 - x0) / (lo + hi), nombre = (j: number) => (d.lados?.length ? d.lados[1 - j] : d.grupos[j]?.rotulo) ?? "";
  t.bloque(cero + 8, yc, nombre(0), c.x + c.w - cero - 8, cab, LETRA_MINIMA, { peso: 700, color: TINTA.suave });
  t.bloque(cero - 8, yc, nombre(1), cero - 16 - (wCif ? c.x + wRot + 2 * wCif : c.x), cab, LETRA_MINIMA, { ancla: "end", peso: 700, color: TINTA.suave });
  const xCif = (j: number) => c.x + wRot + wCif * (j + 0.5);
  if (wCif) d.grupos.forEach((g, j) => { t.bloque(xCif(j), yc - (conN ? 8 : 0), g.rotulo, wCif - 4, cab - (conN ? 15 : 0), LETRA_MINIMA, { ancla: "middle", peso: 700 }); if (conN) t.texto(xCif(j), y0 - 11, d.casos![j] ?? "", LETRA_MINIMA, { ancla: "middle", color: TINTA.suave, max: wCif - 2 }); t.marco(xCif(j) - wCif / 2 + 4, y0 - 5, wCif - 8, 2, g.color); });
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5), v = dif[i];
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, z);
    if (wCif) f.cifras.forEach((s, j) => t.texto(xCif(j), y + 5, s, LETRA_MINIMA, { ancla: "middle", cifra: true }));
    if (v === null) return;
    const w = Math.abs(v) * esc, x = v < 0 ? cero - w : cero;
    t.datos("x", cero, y, i, [{ x, y: y - h / 2, w, h, color: f.marca === "menor" ? TINTA.pista : d.grupos[v < 0 ? 1 : 0]?.color ?? TINTA.principal }]);
    t.texto(v < 0 ? x - 6 : x + w + 6, y + 5, (f.diferencia ?? "").replace(/^[+-]/, ""), LETRA_MINIMA, { ancla: v < 0 ? "end" : "start", peso: 700, cifra: true });
  });
  t.marco(cero - 0.6, y0, 1.2, paso * filas.length, TINTA.linea);
  if (r.resto) t.texto(c.x, c.y + c.h - 4, plural(r.resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
}

export function dibujarRango(t: Trazador, d: DibujoRango, c: Caja): void {
  const r = repartirFilas(d.filas.length, c.h, t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, z = letraFila(paso), zc = letraCifra(paso);
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), wc = Math.max(...filas.map((f) => t.ancho(f.cifra, zc, 700))) + 16;
  const x0 = c.x + wRot, x1 = c.x + c.w - wc, X = (v: number) => x0 + ((v - d.eje[0]) / (d.eje[1] - d.eje[0])) * (x1 - x0), h = Math.min(22, paso * 0.5);
  filas.forEach((f, i) => {
    const y = c.y + paso * (i + 0.5);
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, z);
    if (f.lo !== null && f.hi !== null) t.datos("x", X(f.lo), y, i, [{ x: X(f.lo), y: y - 1.5, w: X(f.hi) - X(f.lo), h: 3, color: "color-mix(in srgb, var(--pulso-text-muted) 45%, var(--pulso-surface))" }]);
    if (f.q1 !== null && f.q3 !== null) t.datos("x", X(f.q1), y, i, [{ x: X(f.q1), y: y - h / 2, w: Math.max(2, X(f.q3) - X(f.q1)), h, color: "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 34%, var(--pulso-surface))" }]);
    if (f.centro !== null) t.piezas.push({ tipo: "punto", x: X(f.centro), y, r: 6, color: TINTA.principal });
    t.texto(c.x + c.w, y + zc * 0.36, f.cifra, zc, { ancla: "end", peso: 700, cifra: true });
  });
  if (r.resto) t.texto(c.x, c.y + c.h - 4, plural(r.resto, "fila", "filas"), LETRA_MINIMA, { color: TINTA.suave });
}
