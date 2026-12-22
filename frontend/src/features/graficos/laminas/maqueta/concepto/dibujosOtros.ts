// Dibujos conceptuales de torta y dona, mapa de calor, cuadrantes, serie, radar, tabla, nube, mapa y cifra.

import type { DibujoCalor, DibujoCifra, DibujoCuadrantes, DibujoMapa, DibujoNube, DibujoRadar, DibujoSerie, DibujoTabla, DibujoTorta } from "../../../../../api/graficosMaqueta";
import { repartirFilas } from "./dibujosBarras";
import { medirTexto } from "./medirTexto";
import { altoLeyenda, figura, LETRA_MINIMA, mayores, plural, TINTA, type Caja, type Trazador } from "./piezas";

export function dibujarTorta(t: Trazador, d: DibujoTorta, c: Caja): void {
  const partes = d.partes.filter((p) => p.v > 0), mayor = partes.reduce((a, b) => (b.v > a.v ? b : a), partes[0]);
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
    const m = mayores(partes);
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

export function dibujarCalor(t: Trazador, d: DibujoCalor, c: Caja): void {
  const wCaja = d.caja ? 88 : 0, z = 14;
  const wRot = Math.min(c.w * 0.32, Math.max(80, Math.max(...d.filas.map((f) => t.ancho(f.rotulo, z))) + 14));
  const libre = c.w - wRot - wCaja, nc = Math.max(1, Math.min(d.columnas.length, Math.floor(libre / 46))), cw = libre / nc;
  const dos = d.columnas.slice(0, nc).some((r) => t.ancho(r, LETRA_MINIMA, 700) > cw - 8), cab = dos ? 36 : 21, y0 = c.y + cab;
  d.columnas.slice(0, nc).forEach((r, j) => t.bloque(c.x + wRot + cw * (j + 0.5), c.y + cab / 2 - 2, r, cw - 8, cab, LETRA_MINIMA, { ancla: "middle", peso: 700 }));
  if (d.caja) t.texto(c.x + c.w, c.y + cab / 2 + 3, d.caja, LETRA_MINIMA, { ancla: "end", peso: 700, color: TINTA.mejor, max: wCaja - 6 });
  // Las filas de una tabla se leen más apretadas que las barras.
  const r = repartirFilas(d.filas.length, c.h - cab, 8), paso = Math.min(44, r.alto / r.filas);
  d.filas.slice(0, r.filas).forEach((f, i) => {
    const y = y0 + paso * i;
    t.bloque(c.x, y + paso / 2, f.rotulo, wRot - 12, paso, z, { peso: /^total\b/i.test(f.rotulo) ? 700 : 400 });
    for (let j = 0; j < nc; j++) {
      t.marco(c.x + wRot + cw * j + 1, y + 1, cw - 2, paso - 2, f.colores[j] || TINTA.pista);
      t.texto(c.x + wRot + cw * (j + 0.5), y + paso / 2 + 5, f.cifras[j] ?? "", z, { ancla: "middle", color: f.textos[j] || TINTA.texto, peso: 700, cifra: true });
    }
    if (f.caja) t.texto(c.x + c.w, y + paso / 2 + 6, f.caja, 17, { ancla: "end", peso: 700, color: TINTA.mejor, cifra: true });
  });
  const sobran = [r.resto ? plural(r.resto, "fila", "filas") : "", d.columnas.length > nc ? plural(d.columnas.length - nc, "columna", "columnas") : ""].filter(Boolean);
  if (sobran.length) t.texto(c.x, c.y + c.h - 4, sobran.join(" "), LETRA_MINIMA, { color: TINTA.suave });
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
  const mn = Math.min(...valores), mx = Math.max(...valores), aire = Math.max(5 - (mx - mn) / 2, (mx - mn) * 0.12, 0), lo = Math.max(d.eje[0], mn - aire), hi = Math.min(Math.max(d.eje[1], mx), mx + aire);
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
  const n = d.ejes.length, lateral = c.w >= 560 && c.h >= 150, wr = lateral ? c.w * 0.64 : c.w, hl = lateral ? 0 : altoLeyenda(d.grupos, c.x, c.x + c.w, t.familia);
  const cx = c.x + wr / 2, cy = c.y + (c.h - hl) / 2, R = Math.max(20, Math.min((c.h - hl) / 2 - 22, wr / 2 - 96));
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
  for (const g of d.grupos) t.piezas.push({ tipo: "trazo", d: poligono((i) => g.v[i] ?? d.lo), color: g.color, grosor: 2.6, relleno: g.color, opacidad: 0.07, dato: true });
  if (!lateral) { if (hl) t.leyenda(d.grupos, c.x, c.x + c.w, c.y + c.h - 3); return; }
  // Al costado, el criterio donde más se separan los públicos: es lo que el radar cuenta.
  const rango = d.ejes.map((_, i) => { const v = d.grupos.map((g) => g.v[i]).filter((q): q is number => q !== null && q !== undefined); return v.length ? Math.max(...v) - Math.min(...v) : 0; });
  const varios = d.grupos.length > 1, k = varios ? rango.indexOf(Math.max(...rango)) : 0, x = c.x + wr + 14, w = c.x + c.w - x;
  if (!varios) {
    const f = repartirFilas(n, c.h), paso = Math.min(36, f.alto / f.filas), y0 = c.y + (c.h - paso * f.filas) / 2;
    d.ejes.slice(0, f.filas).forEach((e, i) => { t.bloque(x, y0 + paso * (i + 0.5), e, w - 50, paso, 14); t.texto(c.x + c.w, y0 + paso * (i + 0.5) + 6, d.grupos[0].cifras[i] ?? "", 18, { ancla: "end", peso: 700, cifra: true }); });
    return;
  }
  const f = repartirFilas(d.grupos.length, c.h - 48), paso = Math.min(40, f.alto / f.filas), y0 = c.y + Math.max(0, (c.h - 48 - paso * f.filas) / 2);
  t.texto(x, y0 + 14, d.ejes[k], 15, { peso: 700, max: w });
  t.texto(x, y0 + 32, "Mayor diferencia", LETRA_MINIMA, { color: TINTA.suave, max: w });
  d.grupos.slice(0, f.filas).forEach((g, i) => {
    const y = y0 + 48 + paso * (i + 0.5);
    t.marco(x, y - 2, 20, 4, g.color);
    t.texto(x + 28, y + 5, g.rotulo, 14, { max: w - 84 });
    t.texto(c.x + c.w, y + 7, g.cifras[k] ?? "", 21, { ancla: "end", peso: 700, cifra: true });
  });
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
  const mx = Math.max(...d.palabras.map((p) => p.n)), mn = Math.min(...d.palabras.map((p) => p.n)), zMax = c.h >= 180 ? 36 : 26;
  const letra = (n: number) => 15 + ((n - mn) / (mx - mn || 1)) * (zMax - 15);
  // Renglones centrados y sin rotar: la más mencionada al centro, las demás alternan arriba y abajo.
  const nr = Math.max(1, Math.min(5, Math.floor(c.h / 44))), filas: { p: DibujoNube["palabras"][number]; z: number; w: number }[][] = Array.from({ length: nr }, () => []);
  const orden = Array.from({ length: nr }, (_, i) => Math.floor(nr / 2) + (i % 2 ? -Math.ceil(i / 2) : Math.ceil(i / 2))).filter((i) => i >= 0 && i < nr);
  const sep = 16, usado = filas.map(() => 0);
  for (const p of d.palabras) {
    const z = Math.round(letra(p.n)), an = t.ancho(p.rotulo, z, 700);
    const k = orden.filter((i) => usado[i] + an + (usado[i] ? sep : 0) <= w - 10).sort((a, b) => usado[a] - usado[b] || orden.indexOf(a) - orden.indexOf(b))[0];
    if (k === undefined) continue;
    if (filas[k].length % 2) filas[k].unshift({ p, z, w: an }); else filas[k].push({ p, z, w: an });
    usado[k] += an + (usado[k] ? sep : 0);
  }
  filas.forEach((f, i) => {
    let x = c.x + (w - usado[i]) / 2;
    const zf = Math.max(0, ...f.map((q) => q.z)), y = c.y + (c.h / nr) * (i + 0.5) + zf * 0.34;
    for (const q of f) { t.texto(x, y, q.p.rotulo, q.z, { peso: 700, color: q.p.color ?? TINTA.principal, cifra: true }); x += q.w + sep; }
  });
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
  t.piezas.push({ tipo: "mapa", caja: { x: c.x, y: c.y, w: wm, h: c.h }, vista: d.caja, areas: d.areas });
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
