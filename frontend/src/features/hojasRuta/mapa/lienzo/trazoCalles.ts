/**
 * Dibujo en Canvas de la capa "Calles" de la vista de distrito (Z3). Lo que decide (grosor, escala, dónde va cada
 * nombre) está en `calles.ts`, que es puro y tiene test.
 */

import type { RangoVia } from "../../../../api/hojasRuta";
import { mezclar } from "./capas";
import { anchoVia, BORDE_VIA_PX, claveDeVia, ESCALA_ROTULO_JIRONES, nombreVia, rangoVisible, ubicarRotulosCalles, type CandidatoCalle, type Punto, type RotuloCalle } from "./calles";
import { seTocan, type PiezaVia } from "./piezas";
import type { Caja } from "./camara";
import type { ColoresLienzo, UtilLienzo } from "./LienzoMapa";

type Pincel = { borde: string; relleno: string };

/** Colores por rango: las vías expresas con el tono del módulo; avenidas y jirones en blanco con borde gris. */
export function pincelVia(col: ColoresLienzo, rango: RangoVia): Pincel {
  if (rango === 3) return { borde: mezclar(col.viaBorde, col.acento, 0.6), relleno: mezclar(col.via, col.acento, 0.2) };
  if (rango === 2) return { borde: mezclar(col.viaBorde, col.texto, 0.24), relleno: col.via };
  return { borde: col.viaBorde, relleno: col.via };
}

/** El relleno de las manzanas en la capa "Calles": gris muy tenue y sin borde, para que las vías manden. */
export const rellenoManzanaCalles = (col: ColoresLienzo) => mezclar(col.fondo, col.distrito, 0.6);

/**
 * Las vías del distrito en tres grosores, de menor a mayor jerarquía (la mayor queda encima en los cruces), cada una
 * con su borde. Los jirones sólo con zoom suficiente. Se llama dentro de la capa base, en coordenadas de mundo.
 */
export function dibujarViasCalles(ctx: CanvasRenderingContext2D, vias: readonly PiezaVia[], escala: number, col: ColoresLienzo, trazo: (v: PiezaVia) => Path2D) {
  const px = 1 / escala;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const rango of [1, 2, 3] as const) {
    if (!rangoVisible(rango, escala)) continue;
    const delRango = vias.filter((v) => v.rango === rango);
    if (!delRango.length) continue;
    const p = pincelVia(col, rango);
    const ancho = anchoVia(rango, escala);
    ctx.strokeStyle = p.borde;
    ctx.lineWidth = (ancho + 2 * BORDE_VIA_PX) * px;
    for (const v of delRango) ctx.stroke(trazo(v));
    ctx.strokeStyle = p.relleno;
    ctx.lineWidth = ancho * px;
    for (const v of delRango) ctx.stroke(trazo(v));
  }
  ctx.restore();
}

/** La vía que se señala en la lista de la tarjeta, encima de todo y con el acento del módulo. */
export function dibujarViaResaltada(ctx: CanvasRenderingContext2D, u: UtilLienzo, vias: readonly PiezaVia[], clave: string) {
  const tramos = vias.filter((v) => claveDeVia(v.nombre) === clave);
  if (!tramos.length) return;
  const ancho = anchoVia(Math.max(...tramos.map((t) => t.rango)) as RangoVia, u.camara.s);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = u.colores.fondo;
  ctx.lineWidth = (ancho + 6) * u.px;
  for (const t of tramos) ctx.stroke(u.trazo(t));
  ctx.strokeStyle = u.colores.acento;
  ctx.lineWidth = (ancho + 2) * u.px;
  for (const t of tramos) ctx.stroke(u.trazo(t));
  ctx.restore();
}

const FUENTE: Record<RangoVia, string> = {
  3: "650 11.5px -apple-system, system-ui, sans-serif",
  2: "600 11px -apple-system, system-ui, sans-serif",
  1: "500 10px -apple-system, system-ui, sans-serif",
};

/**
 * Nombres de las vías a lo largo de su trazo, sin choques (en coordenadas de pantalla). Devuelve las cajas que ocupan
 * para que los nombres de los distritos vecinos no las pisen.
 */
export function dibujarRotulosCalles(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  vias: readonly PiezaVia[],
  longitudPorClave: ReadonlyMap<string, number>,
  reserva: { arriba: number; abajo: number },
): { x: number; y: number; w: number; h: number }[] {
  const escala = u.camara.s;
  const [x0, y0] = [u.camara.x - u.tamano.w / 2 / escala, u.camara.y - u.tamano.h / 2 / escala];
  const vista: Caja = [x0, y0, x0 + u.tamano.w / escala, y0 + u.tamano.h / escala];
  const candidatos: CandidatoCalle[] = [];
  for (const v of vias) {
    if (!v.nombre || (v.rango === 1 && escala < ESCALA_ROTULO_JIRONES) || !rangoVisible(v.rango, escala) || !seTocan(v.caja, vista)) continue;
    // Un tramo que en pantalla no llega a 40 px no tiene dónde llevar un nombre.
    if (Math.max(v.caja[2] - v.caja[0], v.caja[3] - v.caja[1]) * escala < 40) continue;
    const clave = claveDeVia(v.nombre);
    candidatos.push({
      clave,
      texto: nombreVia(v.nombre),
      rango: v.rango,
      longitudM: longitudPorClave.get(clave) ?? v.longitudM,
      lineas: v.anillos.map((l) => {
        const pts: Punto[] = [];
        for (let i = 0; i < l.length - 1; i += 2) pts.push(u.aPantalla(l[i], l[i + 1]));
        return pts;
      }),
    });
  }
  const anchos = new Map<string, number>();
  const medir = (texto: string, rango: RangoVia) => {
    const k = `${rango}|${texto}`;
    let w = anchos.get(k);
    if (w === undefined) {
      ctx.font = FUENTE[rango];
      w = ctx.measureText(texto).width;
      anchos.set(k, w);
    }
    return w;
  };
  const rotulos = ubicarRotulosCalles(candidatos, medir, { ancho: u.tamano.w, alto: u.tamano.h, reservaArriba: reserva.arriba, reservaAbajo: reserva.abajo });
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const r of rotulos) pintarRotulo(ctx, u, r);
  ctx.restore();
  return rotulos.map((r) => {
    const w = Math.abs(Math.cos(r.angulo)) * r.w + Math.abs(Math.sin(r.angulo)) * r.h;
    const h = Math.abs(Math.sin(r.angulo)) * r.w + Math.abs(Math.cos(r.angulo)) * r.h;
    return { x: r.x - w / 2, y: r.y - h / 2, w, h };
  });
}

function pintarRotulo(ctx: CanvasRenderingContext2D, u: UtilLienzo, r: RotuloCalle) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.angulo);
  ctx.font = FUENTE[r.rango];
  // Halo del fondo: el nombre se lee sobre la vía, las manzanas y los cruces.
  ctx.strokeStyle = u.colores.fondo;
  ctx.lineWidth = 3.2;
  ctx.strokeText(r.texto, 0, 0.5);
  ctx.fillStyle = r.rango === 1 ? u.colores.suave : u.colores.texto;
  ctx.fillText(r.texto, 0, 0.5);
  ctx.restore();
}

