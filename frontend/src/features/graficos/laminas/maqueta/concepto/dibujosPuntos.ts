// Dibujos conceptuales que comparan las mismas preguntas entre públicos o mediciones: paneles de barras, pendiente entre
// dos mediciones y puntos por pregunta con su mediana.

import type { DibujoPaneles, DibujoPendiente, DibujoPuntos } from "../../../../../api/graficosMaqueta";
import { cifraDeBarra, colorTenue, columnaRotulos, letraFila, repartirFilas, rotulosDistintivos } from "./dibujosBarras";
import { enjambre, LETRA_MINIMA, plural, TINTA, type Caja, type Trazador } from "./piezas";

const resto = (t: Trazador, c: Caja, n: number, uno: string, varios: string): void => {
  if (n) t.texto(c.x, c.y + c.h - 4, plural(n, uno, varios), LETRA_MINIMA, { color: TINTA.suave });
};

/** Una columna por respuesta en cada panel, con su número debajo. */
function dibujarColumnas(t: Trazador, d: DibujoPaneles, c: Caja): void {
  const k = Math.max(1, d.columnas.length), n = Math.max(1, d.filas.length), sep = 24, w = (c.w - sep * (k - 1)) / k, paso = w / n, ancho = paso * 0.84;
  const tope = Math.max(0.01, ...d.filas.flatMap((f) => f.v.map((v) => v ?? 0))), y0 = c.y + (d.casos ? 56 : 44), y1 = c.y + c.h - 22 - (d.resumen ? 20 : 0) - (d.extremos ? 19 : 0);
  const mayor = (f: (s: string) => string) => Math.max(...d.filas.flatMap((r) => r.cifras.map((s) => t.ancho(f(s), LETRA_MINIMA, 700)))) <= paso + 2;
  const sinSigno = (s: string) => s.replace("%", ""), entera = mayor((s) => s), conCifra = entera || mayor(sinSigno);   // en columnas angostas, sin el signo
  d.columnas.forEach((s, j) => {
    const x0 = c.x + j * (w + sep);
    t.texto(x0 + w / 2, c.y + 12, s, LETRA_MINIMA, { ancla: "middle", peso: 700, max: w + sep - 4 });
    if (d.casos) t.texto(x0 + w / 2, c.y + 28, d.casos[j] ?? "", LETRA_MINIMA, { ancla: "middle", color: TINTA.suave, max: w });
    d.filas.forEach((f, i) => {
      const v = Math.max(0, f.v[j] ?? 0), h = (y1 - y0) * (v / tope), xc = x0 + paso * (i + 0.5);
      if (h > 0) t.datos("y", xc, y1, i, [{ x: xc - ancho / 2, y: y1 - h, w: ancho, h, color: f.color || TINTA.principal }]);
      if (conCifra) t.texto(xc, y1 - h - 5, entera ? f.cifras[j] ?? "" : sinSigno(f.cifras[j] ?? ""), LETRA_MINIMA, { ancla: "middle", peso: 700, cifra: true });
      t.texto(xc, y1 + 17, String(i + 1), LETRA_MINIMA, { ancla: "middle", color: TINTA.suave });
    });
    t.marco(x0, y1, w, 1, TINTA.linea);
    if (d.resumen) t.texto(x0 + w / 2, y1 + 38, d.resumen[j] ?? "", LETRA_MINIMA, { ancla: "middle", peso: 700, color: d.colorResumen || TINTA.principal, max: w + sep - 4 });
  });
  if (d.extremos) t.texto(c.x + c.w / 2, c.y + c.h - 4, d.extremos, LETRA_MINIMA, { ancla: "middle", color: TINTA.suave, max: c.w });
}

/** Una lista de respuestas a toda la lámina las muestra todas si hay alto, como el PPT; el límite general es para ranuras. */
const FILAS_LISTA = 12;

/** Una columna de barras por grupo, encabezada por su nombre, sus casos y la franja de su color si los trae. */
export function dibujarPaneles(t: Trazador, d: DibujoPaneles, c: Caja): void {
  if (d.vertical) { dibujarColumnas(t, d, c); return; }
  const k = Math.max(1, d.columnas.length), conColor = d.colores?.length === k;
  // Los casos van junto al nombre si entran en todas las columnas; si no, debajo de él.
  const wMenor = (c.w * 0.6) / k - 14, bajo = d.columnas.some((s, j) => !!d.casos?.[j] && t.ancho(s, LETRA_MINIMA, 700) + 8 + t.ancho(d.casos[j], LETRA_MINIMA) > wMenor);
  const cab = (conColor ? 28 : 22) + (bajo ? 17 : 0), y0 = c.y + cab, r = repartirFilas(d.filas.length, c.h - cab, conColor ? Math.max(FILAS_LISTA, t.maxFilas) : t.maxFilas), filas = d.filas.slice(0, r.filas);
  const paso = r.alto / filas.length, z = letraFila(paso), h = Math.min(22, Math.max(paso * 0.56, d.dentro ? Math.min(15, paso - 5) : 0));   // la cifra de 14 px entra en su barra
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, z, paso), sep = 14, w = (c.w - wRot - sep * (k - 1)) / k;
  // Sin barra y con texto: el formulario de ese público no ofrece la opción, y la celda lo dice.
  const sinOpcion = (f: (typeof filas)[number], j: number) => (f.v[j] ?? null) === null && !!f.cifras[j];
  // En un panel angosto la cifra ocupa todo el ancho: la barra se retira antes que montarse con ella.
  const mayor = Math.max(...filas.flatMap((f) => f.cifras.map((s, j) => (sinOpcion(f, j) ? 0 : t.ancho(s, 14, 700))))) + 6, dentro = !!d.dentro && w >= mayor * 2, wc = dentro ? 0 : mayor, conBarra = w - wc >= 18;
  d.columnas.forEach((s, j) => {
    const x = c.x + wRot + j * (w + sep), casos = d.casos?.[j] ?? "", al = bajo ? 0 : t.ancho(s, LETRA_MINIMA, 700) + 8;
    t.texto(x, c.y + 12, s, LETRA_MINIMA, { peso: 700, max: w });
    if (casos) t.texto(x + al, c.y + (bajo ? 29 : 12), casos, LETRA_MINIMA, { color: TINTA.suave, cifra: true, max: w - al });
    if (conColor) t.marco(x, y0 - 10, w, 3, d.colores![j]);
  });
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5);
    if (conColor && i) t.marco(c.x, y0 + paso * i - 0.5, c.w, 1, TINTA.linea);
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, z);
    d.columnas.forEach((_, j) => {
      const x = c.x + wRot + j * (w + sep), v = f.v[j] ?? null, base = conColor ? d.colores![j] : TINTA.principal, largo = (w - wc) * Math.min(1, Math.max(0, v ?? 0));
      if (sinOpcion(f, j)) return t.texto(x, y + 4, f.cifras[j], LETRA_MINIMA, { color: TINTA.suave, max: w });
      if (conBarra) {
        t.marco(x, y - h / 2, w - wc, h, TINTA.pista);
        if (v !== null) t.datos("x", x, y, i, [{ x, y: y - h / 2, w: largo, h, color: f.tenue ? colorTenue(base) : base }]);
      }
      if (dentro) cifraDeBarra(t, f.cifras[j] ?? "", x, y, largo, h, f.tenue ? "#ffffff" : base, x + w);
      else t.texto(conBarra ? x + w : x, y + 5, f.cifras[j] ?? "", 14, { ancla: conBarra ? "end" : "start", peso: 700, cifra: true, max: w });
    });
  });
  const opciones = conColor && d.filasDe !== "preguntas";
  resto(t, c, r.resto, opciones ? "opción" : "pregunta", opciones ? "opciones" : "preguntas");
}

/** Separa los rótulos lo justo para que no se pisen, sin salir de [arriba, abajo]. */
export function separar(ys: readonly number[], alto: number, arriba: number, abajo: number): number[] {
  const orden = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  orden.forEach((o, k) => { o.y = Math.max(o.y, arriba, k ? orden[k - 1].y + alto : -Infinity); });
  for (let k = orden.length - 1; k >= 0; k--) orden[k].y = Math.min(orden[k].y, k === orden.length - 1 ? abajo : orden[k + 1].y - alto);
  const salida = [...ys];
  for (const o of orden) salida[o.i] = o.y;
  return salida;
}

export function dibujarPendiente(t: Trazador, d: DibujoPendiente, c: Caja): void {
  const caben = Math.max(1, Math.floor((c.h - 34) / 17)), max = Math.min(caben, t.maxFilas);
  const n = d.filas.length <= max ? d.filas.length : Math.max(1, Math.min(max, Math.floor((c.h - 53) / 17))), filas = d.filas.slice(0, n), falta = d.filas.length - n;
  const y0 = c.y + 32, y1 = c.y + c.h - (falta ? 28 : 9), wc = 42, xa = c.x + Math.max(wc, t.ancho(d.mediciones[0] ?? "", 14, 700) / 2), xb = c.x + c.w * 0.42;
  const valores = filas.flatMap((f) => f.v.filter((v): v is number => v !== null)), mn = Math.min(...valores), mx = Math.max(...valores), aire = Math.max(0, 0.05 - (mx - mn) / 2);
  const Y = (v: number) => (valores.length ? y1 - ((v - mn + aire) / (mx - mn + 2 * aire || 1)) * (y1 - y0) : (y0 + y1) / 2);
  d.mediciones.slice(0, 2).forEach((m, i) => {
    t.texto(i ? xb : xa, c.y + 13, m, 14, { ancla: "middle", peso: 700, max: i ? (xb - xa) * 0.9 : 2 * (xa - c.x) + 2 });
    t.marco((i ? xb : xa) - 0.5, y0 - 8, 1, y1 - y0 + 16, TINTA.linea);
  });
  const color = d.color || TINTA.principal, paso = Math.min(17, (y1 - y0) / Math.max(1, n - 1));
  const der = separar(filas.map((f) => Y(f.v[1] ?? f.v[0] ?? mn)), paso, y0, y1), izq = separar(filas.map((f) => Y(f.v[0] ?? f.v[1] ?? mn)), paso, y0, y1);
  const vistas = new Set<string>(), wRot = c.x + c.w - xb - 21 - wc, rotulos = rotulosDistintivos(filas.map((f) => f.rotulo), (x) => t.ancho(x, LETRA_MINIMA) <= wRot);
  filas.forEach((f, i) => {
    const [a = null, b = null] = f.v;
    if (a !== null && b !== null) t.piezas.push({ tipo: "trazo", d: `M${xa.toFixed(1)} ${Y(a).toFixed(1)}L${xb.toFixed(1)} ${Y(b).toFixed(1)}`, color, grosor: 2.5, dato: true });
    if (a !== null) {
      t.piezas.push({ tipo: "punto", x: xa, y: Y(a), r: 5, color });
      // Las preguntas que parten de la misma cifra la comparten.
      if (!vistas.has(f.cifras[0])) t.texto(xa - 10, izq[i] + 5, f.cifras[0] ?? "", LETRA_MINIMA, { ancla: "end", peso: 700, cifra: true, max: xa - c.x - 9 });
      vistas.add(f.cifras[0]);
    }
    if (b !== null) {
      t.piezas.push({ tipo: "punto", x: xb, y: Y(b), r: 5, color });
      if (Math.abs(der[i] - Y(b)) > 2) t.piezas.push({ tipo: "trazo", d: `M${(xb + 7).toFixed(1)} ${Y(b).toFixed(1)}L${(xb + 18).toFixed(1)} ${der[i].toFixed(1)}`, color: TINTA.linea, grosor: 1 });
      t.texto(xb + 21, der[i] + 5, f.cifras[1] ?? "", LETRA_MINIMA, { peso: 700, cifra: true });
    }
    t.texto(xb + 21 + wc, der[i] + 5, rotulos[i], LETRA_MINIMA, { max: wRot });
  });
  resto(t, c, falta, "pregunta", "preguntas");
}

export function dibujarPuntos(t: Trazador, d: DibujoPuntos, c: Caja): void {
  const conDetalle = !!d.encabezadoDetalle && c.w >= 560, zc = 16, eje = c.h >= 130;
  const r = repartirFilas(d.filas.length, c.h - 22 - (eje ? 18 : 0), t.maxFilas), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, y0 = c.y + 22;
  const wRot = columnaRotulos(t, filas.map((f) => f.rotulo), c.w, 14, paso), wCifra = Math.max(t.ancho(d.encabezado, LETRA_MINIMA), ...filas.map((f) => t.ancho(f.cifra, zc, 700))) + 14;
  const wDet = conDetalle ? Math.max(t.ancho(d.encabezadoDetalle, LETRA_MINIMA), ...filas.map((f) => t.ancho(f.detalle, LETRA_MINIMA))) + 18 : 0;
  const x0 = c.x + wRot + 6, x1 = c.x + c.w - wCifra - wDet - 6, X = (v: number) => x0 + (Math.min(d.eje[1], Math.max(d.eje[0], v)) - d.eje[0]) / (d.eje[1] - d.eje[0]) * (x1 - x0);
  t.texto(c.x + c.w - wDet, c.y + 12, d.encabezado, LETRA_MINIMA, { ancla: "end", color: TINTA.suave });
  if (conDetalle) t.texto(c.x + c.w, c.y + 12, d.encabezadoDetalle, LETRA_MINIMA, { ancla: "end", color: TINTA.suave });
  const abajo = y0 + r.alto;
  if (d.referencia !== null) t.piezas.push({ tipo: "trazo", d: `M${X(d.referencia).toFixed(1)} ${y0}V${abajo.toFixed(1)}`, color: "color-mix(in srgb, var(--pulso-text-muted) 45%, var(--pulso-surface))", grosor: 1 });
  const rad = Math.max(2.5, Math.min(4.5, paso * 0.09));
  filas.forEach((f, i) => {
    const y = y0 + paso * (i + 0.5), xs = f.v.map(X), alto = Math.max(0, paso * 0.4 - rad), dy = enjambre(xs, rad * 2 + 0.6, alto);
    if (i) t.marco(c.x, y0 + paso * i, c.w, 1, TINTA.linea);
    t.bloque(c.x, y, f.rotulo, wRot - 14, paso, 14);
    xs.forEach((x, j) => t.piezas.push({ tipo: "punto", x, y: y + dy[j], r: rad, color: f.color || TINTA.principal }));
    if (f.centro !== null) t.marco(X(f.centro) - 1.25, y - paso * 0.36, 2.5, paso * 0.72, TINTA.principal);
    t.texto(c.x + c.w - wDet, y + 6, f.cifra, zc, { ancla: "end", peso: 700, cifra: true });
    if (conDetalle) t.texto(c.x + c.w, y + 5, f.detalle, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, cifra: true });
  });
  if (eje) {
    const ye = abajo + 14;
    if (d.referencia === null || X(d.referencia) - x0 > 50) t.texto(x0, ye, `${Math.round(d.eje[0])}%`, LETRA_MINIMA, { color: TINTA.suave, cifra: true });
    if (d.referencia !== null) t.texto(X(d.referencia), ye, `${d.referencia}%`, LETRA_MINIMA, { ancla: "middle", color: TINTA.suave, cifra: true });
    if (d.referencia === null || x1 - X(d.referencia) > 60) t.texto(x1, ye, `${Math.round(d.eje[1])}%`, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, cifra: true });
  }
  if (r.resto && !eje) resto(t, c, r.resto, "público", "públicos");
}
