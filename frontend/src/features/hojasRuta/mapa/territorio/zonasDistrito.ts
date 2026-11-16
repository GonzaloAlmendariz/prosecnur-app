import type { UtilLienzo } from "../lienzo/LienzoMapa";
import type { CajaOcupada } from "../lienzo/capas";
import type { PiezaManzana, PiezaZona } from "../lienzo/piezas";
import { manzanasDelFoco, mismoFoco, type FocoDistrito } from "./focoDistrito";
import { rotuloZona } from "./resumenDistrito";

/**
 * Zonas censales dentro del distrito abierto (checklist-panel-distrito-por-capa-2026-11-15, ítems 5, 6 y 8). En la capa
 * Zonas cada zona lleva un tono propio, distinto del de sus vecinas, en su borde y en la pastilla con su código. En las
 * demás capas la zona queda en segundo plano: un borde fino y neutro, sin rótulos (Gonzalo: "demasiada información
 * visual"), salvo la que el panel señala. Lo señalado (zona, manzana o tramo) va en el acento.
 */

/** Cómo se ven las zonas: en color (capa Zonas), o un borde neutro sobre fondo claro o sobre la coropleta. */
export type ModoZonas = "color" | "sobre-claro" | "sobre-color";

/** En coordenadas de mundo, después de las manzanas. */
export function dibujarZonasDistrito(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  o: { zonas: readonly PiezaZona[]; manzanas: readonly PiezaManzana[]; resaltado: FocoDistrito | null; encuadrado: FocoDistrito | null; tonos: ReadonlyMap<string, number>; modo: ModoZonas },
) {
  ctx.save();
  ctx.lineJoin = "round";
  if (o.modo !== "color") {
    // Segundo plano: sobre la coropleta, una línea del color del fondo que separa sin sumar color; sobre fondo claro, un gris tenue.
    ctx.globalAlpha = o.modo === "sobre-color" ? 0.95 : 0.4;
    ctx.strokeStyle = o.modo === "sobre-color" ? u.colores.fondo : u.colores.texto;
    ctx.lineWidth = (o.modo === "sobre-color" ? 2 : 1.1) * u.px;
    for (const z of o.zonas) ctx.stroke(u.trazo(z));
  }
  // Primero el halo de todas (para que un borde no tape el color de la vecina) y después cada borde en el tono de su zona.
  if (o.modo === "color") for (const z of o.zonas) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = u.colores.fondo;
    ctx.lineWidth = 4 * u.px;
    ctx.stroke(u.trazo(z));
  }
  if (o.modo === "color") for (const z of o.zonas) {
    const t = o.tonos.get(z.codigo.trim());
    ctx.globalAlpha = t === undefined ? 0.7 : 0.95;
    ctx.strokeStyle = t === undefined ? u.colores.texto : u.colores.tonos[t % u.colores.tonos.length];
    ctx.lineWidth = 2 * u.px;
    ctx.stroke(u.trazo(z));
  }
  ctx.globalAlpha = 1;
  const focos = [o.encuadrado, mismoFoco(o.resaltado, o.encuadrado) ? null : o.resaltado].filter((f): f is FocoDistrito => f !== null);
  for (const f of focos) {
    const zona = f.tipo === "zona" ? o.zonas.find((z) => z.codigo.trim() === f.codigo) : null;
    if (zona) {
      const t = u.trazo(zona);
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = u.colores.acento;
      ctx.fill(t, "evenodd");
      ctx.globalAlpha = 1;
      ctx.strokeStyle = u.colores.acento;
      ctx.lineWidth = 3 * u.px;
      ctx.stroke(t);
      continue;
    }
    // Relleno y borde (Gonzalo, 2026-11-16: "en vez de colorear el borde, colorear también el relleno"): con sólo el
    // contorno, un tramo de cientos de manzanas se perdía entre las demás.
    const senaladas = manzanasDelFoco(f, o.manzanas);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = u.colores.acento;
    for (const m of senaladas) ctx.fill(u.trazo(m), "evenodd");
    ctx.globalAlpha = 1;
    ctx.strokeStyle = u.colores.acento;
    ctx.lineWidth = 1.6 * u.px;
    for (const m of senaladas) ctx.stroke(u.trazo(m));
  }
  ctx.restore();
}

/** Dónde rotular cada zona: el centro de la manzana más cercana al promedio de las suyas, que siempre cae adentro. */
export function puntosDeZona(manzanas: readonly PiezaManzana[]): Map<string, [number, number]> {
  const grupos = new Map<string, PiezaManzana[]>();
  for (const m of manzanas) {
    const c = m.zona.trim();
    if (!c) continue;
    const g = grupos.get(c);
    if (g) g.push(m);
    else grupos.set(c, [m]);
  }
  const out = new Map<string, [number, number]>();
  for (const [codigo, ms] of grupos) {
    const cx = ms.reduce((a, m) => a + m.centro[0], 0) / ms.length;
    const cy = ms.reduce((a, m) => a + m.centro[1], 0) / ms.length;
    let mejor = ms[0];
    let d = Infinity;
    for (const m of ms) {
      const dm = (m.centro[0] - cx) ** 2 + (m.centro[1] - cy) ** 2;
      if (dm < d) { d = dm; mejor = m; }
    }
    out.set(codigo, mejor.centro);
  }
  return out;
}

const seTocan = (a: CajaOcupada, b: CajaOcupada) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 4 && b.y < a.y + a.h + 4;

/** En pantalla: "Zona 001" en una pastilla por zona, sin pisar los rótulos de calles ni a otra pastilla. */
export function dibujarRotulosZonas(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  puntos: ReadonlyMap<string, [number, number]>,
  resaltada: string | null,
  ocupadas: readonly CajaOcupada[],
  reserva: { arriba: number; abajo: number },
  tonos: ReadonlyMap<string, number> = new Map(),
  todas = true,
): CajaOcupada[] {
  ctx.save();
  ctx.font = "650 11px -apple-system, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const pintadas: CajaOcupada[] = [];
  // La resaltada primero: es la que no puede quedar fuera.
  const orden = [...puntos.keys()].sort((a, b) => Number(b === resaltada) - Number(a === resaltada) || a.localeCompare(b));
  for (const codigo of orden) {
    if (!todas && codigo !== resaltada) continue;
    const [mx, my] = puntos.get(codigo) as [number, number];
    const [x, y] = u.aPantalla(mx, my);
    const texto = `Zona ${rotuloZona(codigo)}`;
    const w = ctx.measureText(texto).width + 14;
    const h = 20;
    const caja = { x: x - w / 2, y: y - h / 2, w, h };
    if (x < 12 || x > u.tamano.w - 12 || y < reserva.arriba + h || y > Math.min(u.tamano.h - reserva.abajo, u.libreAbajo ?? Infinity) - h) continue;
    if (pintadas.some((p) => seTocan(p, caja)) || (codigo !== resaltada && ocupadas.some((p) => seTocan(p, caja)))) continue;
    const activa = codigo === resaltada;
    ctx.beginPath();
    ctx.roundRect(caja.x, caja.y, w, h, h / 2);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = activa ? u.colores.acento : u.colores.fondo;
    ctx.fill();
    ctx.globalAlpha = 1;
    const tono = tonos.get(codigo);
    ctx.lineWidth = activa ? 1 : 1.6;
    ctx.strokeStyle = activa ? u.colores.acento : tono === undefined ? u.colores.suave : u.colores.tonos[tono % u.colores.tonos.length];
    ctx.stroke();
    ctx.fillStyle = activa ? u.colores.fondo : u.colores.texto;
    ctx.fillText(texto, x, y + 0.5);
    pintadas.push(caja);
  }
  ctx.restore();
  return pintadas;
}

/** Cuántos tonos categóricos tiene el lienzo (`--pulso-mapa-tono-0` a `-7`). */
export const TONOS_ZONA = 8;

/**
 * Un tono por zona censal, distinto del de sus vecinas (ítem 5, "las zonas se distinguen entre ellas"): coloreo
 * voraz en el orden del código, donde son vecinas dos zonas cuyas cajas de manzanas se tocan con `aire` metros de
 * holgura (el ancho de una calle). Con más vecinas que tonos, toma el menos usado entre ellas.
 */
export function tonosDeZonas(manzanas: readonly PiezaManzana[], aire = 25): Map<string, number> {
  const cajas = new Map<string, [number, number, number, number]>();
  for (const m of manzanas) {
    const c = m.zona.trim();
    if (!c) continue;
    const k = cajas.get(c);
    cajas.set(c, k ? [Math.min(k[0], m.caja[0]), Math.min(k[1], m.caja[1]), Math.max(k[2], m.caja[2]), Math.max(k[3], m.caja[3])] : [...m.caja]);
  }
  const codigos = [...cajas.keys()].sort();
  const tocan = (a: [number, number, number, number], b: [number, number, number, number]) =>
    a[0] - aire <= b[2] && b[0] - aire <= a[2] && a[1] - aire <= b[3] && b[1] - aire <= a[3];
  const tono = new Map<string, number>();
  for (const c of codigos) {
    const usados = new Map<number, number>();
    for (const [otra, t] of tono) if (tocan(cajas.get(c)!, cajas.get(otra)!)) usados.set(t, (usados.get(t) ?? 0) + 1);
    let elegido = -1;
    for (let t = 0; t < TONOS_ZONA; t++) if (!usados.has(t)) { elegido = t; break; }
    if (elegido < 0) elegido = [...usados.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0][0];
    tono.set(c, elegido);
  }
  return tono;
}

/** Una manzana señalada fuera de la vista de distrito (la ficha abierta): relleno del módulo y borde, como el resaltado. */
export function dibujarManzanaSenalada(ctx: CanvasRenderingContext2D, u: UtilLienzo, m: PiezaManzana) {
  ctx.save();
  const t = u.trazo(m);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = u.colores.acento;
  ctx.fill(t, "evenodd");
  ctx.globalAlpha = 1;
  ctx.strokeStyle = u.colores.acento;
  ctx.lineWidth = 2 * u.px;
  ctx.stroke(t);
  ctx.restore();
}
