// Dibujos conceptuales de torta y dona, mapa de calor, cuadrantes, serie, radar, tabla, nube, mapa y cifra.

import type { DibujoCalor, LeyendaCalor, DibujoCifra, DibujoCuadrantes, DibujoMapa, DibujoNube, DibujoRadar, DibujoSerie, DibujoTabla, DibujoTorta } from "../../../../../api/graficosMaqueta";
import { repartirFilas } from "./dibujosBarras";
import { medirTexto, partirPalabras, renglones } from "./medirTexto";
import { altoLeyenda, figura, LETRA_MINIMA, mayores, plural, TINTA, type Caja, type Trazador } from "./piezas";

export function dibujarTorta(t: Trazador, d: DibujoTorta, c: Caja): void {
  const partes = d.partes.filter((p) => p.v > 0), mayor = (d.hueco && d.centro) || partes.reduce((a, b) => (b.v > a.v ? b : a), partes[0]);
  const torta = (x: number, y: number, r: number) => t.piezas.push({ tipo: "torta", x, y, r, hueco: d.hueco ? r * 0.6 : 0, partes: partes.map((p) => ({ v: p.v, color: p.color })) });
  // Compacta: la dona chica y su respuesta mayor en grande (cuatro gráficos en una lámina).
  if (c.h < 170) {
    const r = Math.min(c.h / 2 - 3, c.w * 0.19), x = c.x + r * 2 + 18, y = c.y + c.h / 2;
    torta(c.x + r + 2, y, r);
    if (c.h >= 125 && c.w >= 300) {
      const f = repartirFilas(partes.length, c.h, 5), paso = Math.min(30, f.alto / f.filas), yl = y - (paso * (f.filas - 1)) / 2;
      partes.slice(0, f.filas).forEach((p, i) => {
        t.marco(x, yl + paso * i - 6, 12, 12, p.color, { rx: 2 });
        t.texto(x + 19, yl + paso * i + 5, p.rotulo, 14, { max: c.x + c.w - x - 74 });
        t.texto(c.x + c.w, yl + paso * i + 6, p.cifra, 17, { ancla: "end", peso: 700, cifra: true });
      });
      if (f.resto) t.texto(x, c.y + c.h - 3, plural(f.resto, "opción", "opciones"), LETRA_MINIMA, { color: TINTA.suave });
      return;
    }
    const m = (d.hueco && d.centro) || mayores(partes);
    figura(t, x, c, m.cifra, m.rotulo);
    return;
  }
  // Angosta: la dona arriba y sus respuestas debajo.
  if (c.w < 400) {
    const n = Math.min(4, partes.length), resto = partes.length - n, alto = n * 21 + (resto ? 18 : 0) + 8, r = Math.min((c.h - alto) / 2 - 2, c.w / 2 - 6), cx = c.x + c.w / 2, cy = c.y + r + 2;
    torta(cx, cy, r);
    if (d.hueco && r >= 34) t.texto(cx, cy + 8, mayor.cifra, r >= 52 ? 26 : 20, { ancla: "middle", peso: 700, cifra: true });
    partes.slice(0, n).forEach((p, i) => {
      const y = c.y + c.h - alto + 20 + i * 21;
      t.marco(c.x, y - 11, 12, 12, p.color, { rx: 2 });
      t.texto(c.x + 19, y, p.rotulo, 14, { max: c.w - 70 });
      t.texto(c.x + c.w, y + 1, p.cifra, 16, { ancla: "end", peso: 700, cifra: true });
    });
    if (resto) t.texto(c.x, c.y + c.h - 3, plural(resto, "opción", "opciones"), LETRA_MINIMA, { color: TINTA.suave });
    return;
  }
  const r = Math.min(c.h / 2 - 4, 122), cx = c.x + Math.max(r + 8, c.w * 0.24), cy = c.y + c.h / 2, x = cx + r + Math.min(64, c.w * 0.08);
  torta(cx, cy, r);
  if (d.hueco) {
    t.texto(cx, cy + 7, mayor.cifra, r > 90 ? 36 : 26, { ancla: "middle", peso: 700, cifra: true });
    t.texto(cx, cy + 27, mayor.rotulo, LETRA_MINIMA, { ancla: "middle", max: r * 1.02 });
  }
  const f = repartirFilas(partes.length, c.h), paso = Math.min(54, f.alto / f.filas), y0 = cy - (paso * (f.filas - 1)) / 2, z = paso >= 38 ? 24 : 17;
  const wc = Math.max(...partes.map((p) => t.ancho(p.cifra, z, 700)));
  partes.slice(0, f.filas).forEach((p, i) => {
    const y = y0 + paso * i;
    t.marco(x, y - 8, 16, 16, p.color, { rx: 3 });
    t.texto(x + 28 + wc, y + z * 0.35, p.cifra, z, { ancla: "end", peso: 700, cifra: true });
    t.bloque(x + 44 + wc, y, p.rotulo, c.x + c.w - x - 44 - wc, paso, 16);
  });
  if (f.resto) t.texto(x, c.y + c.h - 4, plural(f.resto, "opción", "opciones"), LETRA_MINIMA, { color: TINTA.suave });
}

/** La letra más grande con la que ningún nombre de columna se corta, hasta tres renglones. Con ocho o nueve públicos baja de
    LETRA_MINIMA, como en la lámina: tres columnas que dicen "Posgr…" no se distinguen. Si ni así cabe, parte palabras por sílabas. */
function nombresDeColumna(t: Trazador, nombres: readonly string[], w: number, muchas: boolean): { z: number; lineas: number; titulos: readonly string[] } {
  const minimo = muchas ? 8.5 : LETRA_MINIMA;
  const probar = (titulos: readonly string[], z: number) => {
    const filas = titulos.map((s) => renglones(s, w, z, 700, 4, t.familia));
    return filas.every((f) => f.length <= 3 && !f.some((l) => l.endsWith("…"))) ? { z, lineas: Math.max(1, ...filas.map((f) => f.length)), titulos } : null;
  };
  for (let z = LETRA_MINIMA; z >= minimo; z -= 0.5) { const r = probar(nombres, z); if (r) return r; }
  for (let z = LETRA_MINIMA; z >= minimo; z -= 0.5) { const r = probar(nombres.map((s) => partirPalabras(s, w, z, 700, t.familia)), z); if (r) return r; }
  return { z: LETRA_MINIMA, lineas: 2, titulos: nombres };
}

export function dibujarCalor(t: Trazador, d: DibujoCalor, c: Caja): void {
  const wCaja = d.caja ? 88 : 0, z = 14;
  const wRot = Math.min(c.w * 0.32, Math.max(80, Math.max(...d.filas.map((f) => t.ancho(f.rotulo, z))) + 14));
  const wN = d.casos && c.w >= 420 ? 46 : 0, x0 = c.x + wRot + wN, hl = d.leyenda && c.h >= 180 ? (d.leyenda.escala ? 34 : 22) : 0;
  const libre = c.w - wRot - wN - wCaja, nc = Math.max(1, Math.min(d.columnas.length, Math.floor(libre / 46))), cw = libre / nc;
  const { z: zn, lineas, titulos } = nombresDeColumna(t, d.columnas.slice(0, nc), cw - 5, nc > 6), conN = !!d.casosColumnas?.every((n) => t.ancho(n, zn) <= cw - 2), wn = conN ? 15 : 0;
  const cab = Math.max(21, lineas * zn * 1.2 + 6) + wn, y0 = c.y + cab;
  titulos.forEach((r, j) => {
    const x = x0 + cw * (j + 0.5);
    t.bloque(x, c.y + (cab - wn) / 2 - 2, r, cw - 5, cab - wn + 4, zn, { ancla: "middle", peso: 700 });
    if (conN) t.texto(x, y0 - 5, d.casosColumnas?.[j] ?? "", zn, { ancla: "middle", color: TINTA.suave, max: cw - 2 });
  });
  if (d.caja) t.texto(c.x + c.w, c.y + cab / 2 + 3, d.caja, LETRA_MINIMA, { ancla: "end", peso: 700, color: d.neutra ? TINTA.suave : TINTA.mejor, max: wCaja - 6 });
  if (wN) t.texto(x0 - 10, c.y + cab / 2 + 3, d.casos ?? "", LETRA_MINIMA, { ancla: "end", color: TINTA.suave, max: wN - 6 });
  // Las filas de una tabla se leen más apretadas que las barras.
  const r = repartirFilas(d.filas.length, c.h - cab - hl, d.leyenda ? 14 : 8), paso = Math.min(44, r.alto / r.filas);
  d.filas.slice(0, r.filas).forEach((f, i) => {
    const y = y0 + paso * i;
    t.bloque(c.x, y + paso / 2, f.rotulo, wRot - 12, paso, z, { peso: /^total\b/i.test(f.rotulo) ? 700 : 400 });
    if (wN && f.n) t.texto(x0 - 10, y + paso / 2 + 4, f.n, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, cifra: true });
    for (let j = 0; j < nc; j++) {
      t.marco(x0 + cw * j + 1, y + 1, cw - 2, paso - 2, f.colores[j] || TINTA.pista);
      t.texto(x0 + cw * (j + 0.5), y + paso / 2 + 5, f.cifras[j] ?? "", z, { ancla: "middle", color: f.textos[j] || TINTA.texto, peso: 700, cifra: true });
    }
    if (f.caja) t.texto(c.x + c.w, y + paso / 2 + 5, f.caja, z, { ancla: "end", peso: 700, color: d.neutra ? TINTA.texto : TINTA.mejor, cifra: true });
  });
  const sobran = [r.resto ? plural(r.resto, "fila", "filas") : "", d.columnas.length > nc ? plural(d.columnas.length - nc, "columna", "columnas") : ""].filter(Boolean);
  if (sobran.length) t.texto(c.x, c.y + c.h - hl - 4, sobran.join(" "), LETRA_MINIMA, { color: TINTA.suave });
  if (d.leyenda && hl) leyendaDeTabla(t, d.leyenda, c);
}

/** La leyenda al pie de una tabla: claves con su nombre, o una franja con sus cortes. */
function leyendaDeTabla(t: Trazador, l: LeyendaCalor, c: Caja): void {
  if (!l.escala) { t.leyenda(l.colores.map((color, i) => ({ color, rotulo: l.rotulos[i] ?? "" })), c.x, c.x + c.w, c.y + c.h - 3); return; }
  const wt = l.titulo ? t.ancho(l.titulo, LETRA_MINIMA) + 14 : 0, w = Math.min(44, (c.w - wt) / l.colores.length), x = c.x + (c.w - wt - w * l.colores.length) / 2, y = c.y + c.h - 28;
  if (l.titulo) t.texto(x, y + 10, l.titulo, LETRA_MINIMA, { color: TINTA.suave });
  l.colores.forEach((color, i) => t.marco(x + wt + w * i, y, w, 11, color));
  l.rotulos.forEach((r, i) => { if (r) t.texto(x + wt + w * i, y + 25, r, LETRA_MINIMA, { ancla: "middle", color: TINTA.suave, cifra: true }); });
}

export function dibujarCuadrantes(t: Trazador, d: DibujoCuadrantes, c: Caja): void {
  const x0 = c.x + 24, x1 = c.x + c.w, y0 = c.y, y1 = c.y + c.h - 20;
  const X = (v: number) => x0 + ((v - d.limX[0]) / (d.limX[1] - d.limX[0])) * (x1 - x0), Y = (v: number) => y1 - ((v - d.limY[0]) / (d.limY[1] - d.limY[0])) * (y1 - y0);
  const cx = X(d.cx), cy = Y(d.cy);
  const zonas: Record<string, Caja> = {
    arriba_izq: { x: x0, y: y0, w: cx - x0, h: cy - y0 }, arriba_der: { x: cx, y: y0, w: x1 - cx, h: cy - y0 },
    abajo_izq: { x: x0, y: cy, w: cx - x0, h: y1 - cy }, abajo_der: { x: cx, y: cy, w: x1 - cx, h: y1 - cy },
  };
  t.marco(x0, y0, x1 - x0, y1 - y0, "var(--pulso-surface)");
  const dest = zonas[d.destacado];
  if (dest) t.marco(dest.x, dest.y, dest.w, dest.h, "color-mix(in srgb, var(--pulso-danger-fg) 11%, var(--pulso-surface))");
  t.marco(cx - 0.6, y0, 1.2, y1 - y0, TINTA.linea);
  t.marco(x0, cy - 0.6, x1 - x0, 1.2, TINTA.linea);
  type Ocupado = { x0: number; x1: number; y0: number; y1: number };
  const ocupado: Ocupado[] = [];
  const libre = (o: Ocupado) => o.x0 >= x0 && o.x1 <= x1 && o.y0 >= y0 && o.y1 <= y1 && !ocupado.some((q) => o.x0 < q.x1 && o.x1 > q.x0 && o.y0 < q.y1 && o.y1 > q.y0);
  const puntos = d.puntos.map((p) => ({ ...p, px: X(p.x), py: Y(p.y) }));
  for (const p of puntos) { ocupado.push({ x0: p.px - 8, x1: p.px + 8, y0: p.py - 8, y1: p.py + 8 }); }
  // El nombre de cada cuadrante en su esquina; donde lo pisaría un punto, en la otra.
  for (const [k, z] of Object.entries(zonas)) {
    const s = d.nombres[k] ?? "", izq = k.endsWith("izq"), arriba = k.startsWith("arriba");
    const max = z.w - 16, w = Math.min(max, t.ancho(s, LETRA_MINIMA, 700));
    if (!s || max < 50 || z.h < 24) continue;
    for (const alReves of [false, true]) {
      const ax = izq !== alReves ? z.x + 8 : z.x + z.w - 8 - w, ay = arriba ? z.y + 17 : z.y + z.h - 8, caja = { x0: ax - 2, x1: ax + w + 2, y0: ay - 13, y1: ay + 5 };
      if (!libre(caja)) continue;
      ocupado.push(caja);
      t.texto(ax, ay, s, LETRA_MINIMA, { peso: 700, color: k === d.destacado ? TINTA.peor : TINTA.suave, max: max + 1 });
      break;
    }
  }
  let sinNombre = 0;
  for (const p of puntos) {
    t.piezas.push({ tipo: "punto", x: p.px, y: p.py, r: 7, color: p.cuadrante === d.destacado ? TINTA.peor : TINTA.principal });
    const w = Math.min(170, t.ancho(p.rotulo, LETRA_MINIMA));
    const opciones = [[p.px + 12, p.py + 5], [p.px - 12 - w, p.py + 5], [p.px - w / 2, p.py - 13], [p.px - w / 2, p.py + 22]];
    const sitios = opciones.map(([x, y]) => ({ x, y, o: { x0: x, x1: x + w, y0: y - 11, y1: y + 4 } }));
    // Primero donde no cruce las líneas del corte; si no hay, donde quepa.
    const cruza = (o: Ocupado) => (o.x0 < cx && o.x1 > cx) || (o.y0 < cy && o.y1 > cy);
    const sitio = sitios.find((s) => libre(s.o) && !cruza(s.o)) ?? sitios.find((s) => libre(s.o));
    if (!sitio) { sinNombre += 1; continue; }
    ocupado.push(sitio.o);
    t.texto(sitio.x, sitio.y, p.rotulo, LETRA_MINIMA, { max: w + 1, halo: true });
  }
  const corte = d.linea === "mediana" ? "mediana" : d.linea === "promedio" ? "promedio" : "corte";
  const pie = `${d.ejeX}${d.corteX ? ` (${corte} ${d.corteX})` : ""}`, nota = sinNombre ? `${sinNombre} ${sinNombre === 1 ? "punto" : "puntos"} sin nombre por espacio` : "";
  t.texto(nota ? x0 : (x0 + x1) / 2, c.y + c.h - 4, pie, LETRA_MINIMA, { ancla: nota ? "start" : "middle", color: TINTA.suave, max: (x1 - x0) * (nota ? 0.55 : 1) });
  if (nota) t.texto(x1, c.y + c.h - 4, nota, LETRA_MINIMA, { ancla: "end", color: TINTA.suave, max: (x1 - x0) * 0.42 });
  const vertical = `${d.ejeY}${d.corteY ? ` (${corte} ${d.corteY})` : ""}`;
  t.piezas.push({ tipo: "texto", x: c.x + 12, y: (y0 + y1) / 2, texto: medirTexto(vertical, LETRA_MINIMA, 400, t.familia) <= y1 - y0 ? vertical : d.ejeY, z: LETRA_MINIMA, color: TINTA.suave, peso: 400, ancla: "middle", giro: true });
}

export function dibujarSerie(t: Trazador, d: DibujoSerie, c: Caja): void {
  const n = d.periodos.length, una = d.series.length === 1, hl = una ? 0 : altoLeyenda(d.series, c.x, c.x + c.w, t.familia);
  const y0 = c.y + 24, y1 = c.y + c.h - 26 - hl, lado = una && n === 2 ? Math.min(150, c.w * 0.22) : Math.min(64, c.w * 0.1), x0 = c.x + lado, x1 = c.x + c.w - lado;
  const valores = d.series.flatMap((s) => s.v.filter((v): v is number => v !== null));
  // La línea se lee por su pendiente: el eje se ciñe a los datos con aire, nunca más estrecho que diez puntos.
  const mn = Math.min(...valores), mx = Math.max(...valores), aire = Math.max(5 - (mx - mn) / 2, (mx - mn) * 0.12, 0), lo = d.ejeFijo ? d.eje[0] : Math.max(d.eje[0], mn - aire), hi = d.ejeFijo ? Math.max(d.eje[1], mx) : Math.min(Math.max(d.eje[1], mx), mx + aire);
  const X = (i: number) => (n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1)), Y = (v: number) => y1 - ((v - lo) / (hi - lo || 1)) * (y1 - y0);
  const paso = n > 1 ? (x1 - x0) / (n - 1) : c.w, grande = una && n === 2 && c.h >= 150;
  d.periodos.forEach((p, i) => {
    t.marco(X(i) - 0.5, y0 - 6, 1, y1 - y0 + 12, TINTA.linea);
    const w = Math.min(paso, lado * 2 + 20) - 8, extremo = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
    const cabe = t.ancho(p, 14) / 2 <= lado, ancla = cabe || extremo === "middle" ? "middle" : extremo;
    t.texto(ancla === "middle" ? X(i) : i === 0 ? c.x : c.x + c.w, c.y + c.h - hl - 6, p, 14, { ancla, max: Math.max(w, 60) });
  });
  const puestas: { x: number; y: number }[] = [];
  for (const s of d.series) {
    const pts = s.v.flatMap((v, i) => (v === null ? [] : [{ i, x: X(i), y: Y(v), s: s.cifras[i] ?? "" }]));
    if (pts.length > 1) t.piezas.push({ tipo: "trazo", d: `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`, color: s.color, grosor: una ? 4.5 : 3, dato: true });
    for (const p of pts) {
      t.piezas.push({ tipo: "punto", x: p.x, y: p.y, r: una ? 9 : 6, color: s.color });
      if (grande) { t.texto(p.x + (p.i ? 22 : -22), p.y + 12, p.s, 34, { ancla: p.i ? "start" : "end", peso: 700, cifra: true }); continue; }
      const y = p.y - (una ? 15 : 11);
      if (puestas.some((q) => Math.abs(q.x - p.x) < 30 && Math.abs(q.y - y) < 14)) continue;   // dos series juntas: una sola cifra legible
      puestas.push({ x: p.x, y });
      t.texto(p.x, y, p.s, una ? 17 : LETRA_MINIMA, { ancla: "middle", peso: 700, cifra: true, color: una ? TINTA.texto : s.color });
    }
    if (grande && s.diferencia) { const p = pts[pts.length - 1]; if (p) t.texto(p.x + 24, p.y + 34, s.diferencia, 15, { color: TINTA.suave, cifra: true, max: lado - 26 }); }
  }
  if (hl) t.leyenda(d.series, c.x, c.x + c.w, c.y + c.h - 3);
}

export function dibujarRadar(t: Trazador, d: DibujoRadar, c: Caja): void {
  const n = d.ejes.length, lateral = d.tabla && c.w >= 560 && c.h >= 150, alLado = !lateral && c.h < 170 && c.w >= 300 && d.grupos.length <= 5;
  // Bajo y ancho: la leyenda va en columna al costado y el radar gana ese alto.
  const wl = alLado ? Math.min(c.w * 0.34, Math.max(...d.grupos.map((g) => t.ancho(g.rotulo, LETRA_MINIMA))) + 22) : 0, hl = lateral || alLado ? 0 : altoLeyenda(d.grupos, c.x, c.x + c.w, t.familia);
  const wr = lateral ? c.w * (d.grupos.length > 3 ? 0.5 : 0.54) : c.w - wl;
  const cx = c.x + wr / 2, cy = c.y + (c.h - hl) / 2, R = Math.max(20, Math.min((c.h - hl) / 2 - 20, wr / 2 - (alLado ? 84 : 96)));
  const P = (i: number, v: number) => { const a = (i / n) * 2 * Math.PI, q = R * Math.max(0, Math.min(1, (v - d.lo) / (d.hi - d.lo || 1))); return [cx + q * Math.sin(a), cy - q * Math.cos(a)] as const; };
  const poligono = (v: (i: number) => number) => `M${d.ejes.map((_, i) => P(i, v(i)).map((q) => q.toFixed(1)).join(" ")).join("L")}Z`;
  for (const f of [0.5, 1]) t.piezas.push({ tipo: "trazo", d: poligono(() => d.lo + (d.hi - d.lo) * f), color: TINTA.linea, grosor: 1 });
  d.ejes.forEach((e, i) => {
    const [x, y] = P(i, d.hi);
    t.piezas.push({ tipo: "trazo", d: `M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}`, color: TINTA.linea, grosor: 1 });
    const a = (i / n) * 2 * Math.PI, sx = Math.sin(a), sy = -Math.cos(a), centro = Math.abs(sx) < 0.2, tx = x + sx * 9, max = centro ? wr * 0.6 : sx > 0 ? c.x + wr - tx : tx - c.x;
    if (centro) t.texto(tx, y + (sy < 0 ? -7 : 17), e, LETRA_MINIMA, { ancla: "middle", max });
    else t.bloque(tx, y + sy * 6, e, max, 34, LETRA_MINIMA, { ancla: sx > 0 ? "start" : "end" });
  });
  for (const g of d.grupos) {
    if (!g.v.some((v) => v === null)) { t.piezas.push({ tipo: "trazo", d: poligono((i) => g.v[i] as number), color: g.color, grosor: 2.6, relleno: g.color, opacidad: 0.07, dato: true }); continue; }
    // Lo que un público no respondió no vale 0: su línea se corta ahí, como en la lámina.
    const xy = (i: number) => { const v = g.v[i]; return v === null ? null : P(i, v).map((q) => q.toFixed(1)).join(" "); };
    let linea = "";
    d.ejes.forEach((_, i) => { const p = xy(i), q = xy((i + 1) % n); if (p && q) linea += `M${p}L${q}`; });
    if (linea) t.piezas.push({ tipo: "trazo", d: linea, color: g.color, grosor: 2.6, dato: true });
    d.ejes.forEach((_, i) => { const v = g.v[i]; if (v !== null) { const [x, y] = P(i, v); t.piezas.push({ tipo: "punto", x, y, r: 4, color: g.color }); } });
  }
  // El eje ajustado a los datos se dice: el centro no es 0 ni el borde 100 %. Sólo si cabe junto al criterio de arriba.
  const eje = d.lo > 0 || d.hi < 1 ? `Eje: ${Math.round(d.lo * 100)} a ${Math.round(d.hi * 100)}%` : "";
  if (eje && t.ancho(eje, LETRA_MINIMA) + 12 < cx - c.x - Math.min(wr * 0.3, t.ancho(d.ejes[0], LETRA_MINIMA) / 2)) t.texto(c.x, cy - R - 7, eje, LETRA_MINIMA, { color: TINTA.suave });
  d.grupos.forEach((g, j) => {
    if (!alLado) return;
    const y = cy + (j - (d.grupos.length - 1) / 2) * 20;
    t.marco(c.x + wr, y - 6, 12, 12, g.color, { rx: 2 });
    t.texto(c.x + wr + 19, y + 5, g.rotulo, LETRA_MINIMA, { max: wl - 19 });
  });
  if (!lateral) { if (hl) t.leyenda(d.grupos, c.x, c.x + c.w, c.y + c.h - 3); return; }
  // Al costado, la tabla de la lámina: una fila por criterio y una columna por público, con su color en la cabecera.
  const x = c.x + wr + 14, x1 = c.x + c.w, w = x1 - x, ng = d.grupos.length, cw = Math.min(84, (w * (ng > 3 ? 0.68 : 0.62)) / ng), xr = x1 - cw * ng;
  // Con columnas angostas el nombre del público va en la leyenda, no recortado en la cabecera.
  const nombres = ng > 1 && d.grupos.every((g) => t.ancho(g.rotulo, LETRA_MINIMA, 700) <= cw - 8), hg = ng > 1 && !nombres ? altoLeyenda(d.grupos, x, x1, t.familia) + 6 : 0;
  const cab = ng > 1 ? (nombres ? 30 : 16) : 0, r = repartirFilas(n, c.h - cab - hg, 9), paso = Math.min(36, r.alto / r.filas), y0 = c.y + Math.max(0, (c.h - hg - cab - paso * r.filas - (r.resto ? 18 : 0)) / 2) + cab;
  if (ng > 1) d.grupos.forEach((g, j) => {
    const xc = xr + cw * (j + 0.5);
    if (nombres) t.texto(xc, y0 - 13, g.rotulo, LETRA_MINIMA, { ancla: "middle", peso: 700 });
    t.marco(xc - cw / 2 + 4, y0 - 6, cw - 8, 4, g.color);
  });
  d.ejes.slice(0, r.filas).forEach((e, i) => {
    const y = y0 + paso * i, mejor = d.grupos.reduce((a, g) => ((g.v[i] ?? -1) > (a.v[i] ?? -1) ? g : a), d.grupos[0]).cifras[i];
    if (i % 2 === 0) t.marco(x, y, w, paso, "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 5%, transparent)");
    t.bloque(x + 6, y + paso / 2, e, xr - x - 10, paso, LETRA_MINIMA);
    d.grupos.forEach((g, j) => t.texto(xr + cw * (j + 0.5), y + paso / 2 + 5, g.cifras[i] ?? "", ng > 3 ? 14 : 16, { ancla: "middle", peso: ng === 1 || g.cifras[i] === mejor ? 700 : 400, cifra: true, max: cw }));
  });
  if (r.resto) t.texto(x + 6, y0 + paso * r.filas + 14, plural(r.resto, "criterio", "criterios"), LETRA_MINIMA, { color: TINTA.suave });
  if (hg) t.leyenda(d.grupos, x, x1, c.y + c.h - 3);
}

export function dibujarTabla(t: Trazador, d: DibujoTabla, c: Caja): void {
  const max = Math.max(1, Math.floor((c.w * 0.62) / 72)), nc = Math.min(max, d.columnas.length), cw = Math.min(150, (c.w * (nc > 3 ? 0.62 : 0.55)) / nc), xr = c.x + c.w - cw * nc;
  const dos = d.columnas.slice(0, nc).some((r) => t.ancho(r, LETRA_MINIMA, 700) > cw - 10), cab = dos ? 38 : 24, y0 = c.y + cab;
  t.bloque(c.x + 8, c.y + cab / 2 - 1, d.encabezado, xr - c.x - 16, cab, LETRA_MINIMA, { peso: 700 });
  d.columnas.slice(0, nc).forEach((r, j) => t.bloque(xr + cw * (j + 1) - 8, c.y + cab / 2 - 1, r, cw - 12, cab, LETRA_MINIMA, { ancla: "end", peso: 700 }));
  const r = repartirFilas(d.filas.length, c.h - cab, 8), paso = Math.min(40, r.alto / r.filas);
  t.marco(c.x, y0 - 1, c.w, 1.4, TINTA.texto);
  d.filas.slice(0, r.filas).forEach((f, i) => {
    const y = y0 + paso * i;
    if (i % 2 === 0) t.marco(c.x, y + 1, c.w, paso - 1, "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 5%, transparent)");
    t.bloque(c.x + 8, y + paso / 2, f.rotulo, xr - c.x - 16, paso, paso >= 26 ? 15 : LETRA_MINIMA);
    for (let j = 0; j < nc; j++) t.texto(xr + cw * (j + 1) - 8, y + paso / 2 + 6, f.cifras[j] ?? "", paso >= 26 ? 17 : 14, { ancla: "end", peso: 700, cifra: true, max: cw - 8 });
  });
  const sobran = [r.resto ? plural(r.resto, "fila", "filas") : "", d.columnas.length > nc ? plural(d.columnas.length - nc, "columna", "columnas") : ""].filter(Boolean);
  if (sobran.length) t.texto(c.x, c.y + c.h - 4, sobran.join(" "), LETRA_MINIMA, { color: TINTA.suave });
}

export function dibujarNube(t: Trazador, d: DibujoNube, c: Caja): void {
  const lateral = d.ranking.length > 0 && c.w >= 420, w = lateral ? c.w * 0.6 : c.w;
  const mx = Math.max(...d.palabras.map((p) => p.n)), mn = Math.min(...d.palabras.map((p) => p.n)), zMax = c.h >= 180 ? 46 : 28;
  // De mayor a menor, cada palabra en el primer hueco de una espiral que sale del centro: la más mencionada queda en medio.
  const cx = c.x + w / 2, cy = c.y + c.h / 2, puestas: { x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const p of [...d.palabras].sort((a, b) => b.n - a.n)) {
    const z = Math.round(LETRA_MINIMA + Math.pow((p.n - mn) / (mx - mn || 1), 0.8) * (zMax - LETRA_MINIMA)), mw = t.ancho(p.rotulo, z, 700) / 2 + 4, mh = z * 0.5 + 1;
    for (let k = 0; k < 900; k++) {
      const a = k * 0.35, q = k * 0.19, x = cx + q * Math.cos(a) * (w / c.h), y = cy + q * Math.sin(a), b = { x0: x - mw, x1: x + mw, y0: y - mh, y1: y + mh };
      if (b.x0 < c.x || b.x1 > c.x + w || b.y0 < c.y || b.y1 > c.y + c.h) continue;
      if (puestas.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)) continue;
      puestas.push(b);
      t.texto(x, y + z * 0.34, p.rotulo, z, { ancla: "middle", peso: 700, color: p.color ?? TINTA.principal, cifra: true });
      break;
    }
  }
  if (!lateral) return;
  const x = c.x + w + 22, x1 = c.x + c.w, r = repartirFilas(d.ranking.length, c.h - 22, 8), paso = Math.min(34, r.alto / r.filas), lista = d.ranking.slice(0, r.filas), wr = (x1 - x) * 0.46, tope = Math.max(...lista.map((p) => p.n));
  t.texto(x, c.y + 11, "Menciones", LETRA_MINIMA, { peso: 700 });
  lista.forEach((p, i) => {
    const y = c.y + 22 + paso * (i + 0.5), xb = x + wr, wb = x1 - xb - 44;
    t.texto(x, y + 5, p.rotulo, 14, { max: wr - 8 });
    t.datos("x", xb, y, i, [{ x: xb, y: y - 6, w: (wb * p.n) / tope, h: 12, color: TINTA.principal }]);
    t.texto(x1, y + 6, String(p.n), 16, { ancla: "end", peso: 700, cifra: true });
  });
}

export function dibujarMapa(t: Trazador, d: DibujoMapa, c: Caja): void {
  const lateral = (d.filas.length > 0 || !!d.cifra) && c.w >= 400, prop = d.caja[0] / d.caja[1];
  const wm = lateral ? Math.min(c.w * 0.5, Math.max(c.w * 0.3, c.h * prop)) : c.w;
  t.piezas.push({ tipo: "mapa", caja: { x: c.x, y: c.y, w: wm, h: c.h }, vista: d.caja, areas: d.areas, ...(lateral ? {} : { entero: true }) });
  if (!lateral) return;
  const x = c.x + wm + 24, x1 = c.x + c.w;
  if (d.cifra && !d.filas.length) {
    const y = c.y + c.h / 2;
    t.texto(x, y, d.cifra.valor, 46, { peso: 700, cifra: true });
    t.bloque(x, y + 28, d.cifra.rotulo, x1 - x, 36, 15);
    t.texto(x, y + 62, d.cifra.detalle, LETRA_MINIMA, { color: TINTA.suave, max: x1 - x });
    return;
  }
  const cab = d.titulo ? 20 : 0;
  if (cab) t.texto(x, c.y + 12, d.titulo, LETRA_MINIMA, { peso: 700, max: x1 - x });
  const r = repartirFilas(Math.ceil(d.filas.length), c.h - cab), filas = d.filas.slice(0, r.filas), paso = r.alto / filas.length, dosPisos = paso >= 34, wc = Math.max(...filas.map((f) => t.ancho(f.cifra, 19, 700))) + 12;
  // Sin pista: el motor mide estas barras contra la mayor, no contra el 100 %.
  const tope = Math.max(...filas.map((f) => f.v)) > 0.5 ? 1 : Math.max(...filas.map((f) => f.v)) || 1;
  filas.forEach((f, i) => {
    const y = c.y + cab + paso * (i + 0.5), xb = dosPisos ? x : x + (x1 - x) * 0.46, w = x1 - xb - wc, yb = dosPisos ? y + 5 : y - 5;
    t.texto(x, dosPisos ? y - 4 : y + 5, f.rotulo, 14, { max: dosPisos ? x1 - x - wc : (x1 - x) * 0.44 });
    t.datos("x", xb, yb, i, [{ x: xb, y: yb, w: (w * f.v) / tope, h: 10, color: f.color || TINTA.principal }]);
    t.texto(x1, dosPisos ? y + 12 : y + 6, f.cifra, dosPisos ? 19 : 15, { ancla: "end", peso: 700, cifra: true });
  });
  if (r.resto) t.texto(x, c.y + c.h - 4, plural(r.resto, "lugar", "lugares"), LETRA_MINIMA, { color: TINTA.suave });
}

export function dibujarCifra(t: Trazador, d: DibujoCifra, c: Caja): void {
  const z = Math.min(34, Math.max(22, c.h * 0.42)), al = c.x + c.w / 2, renglon = c.h - z - 6 >= 32 ? 34 : 17, y = c.y + (c.h - z - renglon) / 2 + z * 0.85;
  t.texto(al, y, d.valor, z, { ancla: "middle", peso: 700, cifra: true, max: c.w });
  t.bloque(al, y + 6 + renglon / 2 + 2, d.rotulo || d.detalle, c.w - 8, renglon, LETRA_MINIMA, { ancla: "middle", color: TINTA.suave });
}
