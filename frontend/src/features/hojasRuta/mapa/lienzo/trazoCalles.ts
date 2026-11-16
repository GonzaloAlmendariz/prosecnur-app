/**
 * Dibujo en Canvas de la capa "Calles" de la vista de distrito (Z3). Lo que decide (grosor, escala, dónde va cada
 * nombre) está en `calles.ts`, que es puro y tiene test.
 */

import type { RangoVia } from "../../../../api/hojasRuta";
import { mezclar } from "./capas";
import { anchoVia, BORDE_VIA_PX, candidatosCalles, claveDeVia, rangoVisible, ubicarRotulosCalles, type Punto, type RotuloCalle } from "./calles";
import type { PiezaVia } from "./piezas";
import type { Caja } from "./camara";
import type { ColoresLienzo, UtilLienzo } from "./LienzoMapa";

type Pincel = { borde: string; relleno: string };

/** Colores por rango: las vías expresas con el tono del módulo; avenidas y jirones en blanco con borde gris. */
export function pincelVia(col: ColoresLienzo, rango: RangoVia): Pincel {
  if (rango === 3) return { borde: mezclar(col.viaBorde, col.acento, 0.6), relleno: mezclar(col.via, col.acento, 0.2) };
  // Bordes más oscuros (loop de pulido, L17): a escala intermedia el borde mide menos de un píxel y una vía blanca con
  // borde gris claro se perdía sobre las manzanas; los nombres parecían flotar.
  if (rango === 2) return { borde: mezclar(col.viaBorde, col.texto, 0.42), relleno: col.via };
  return { borde: mezclar(col.viaBorde, col.texto, 0.2), relleno: col.via };
}

/** El relleno de las manzanas en la capa "Calles": gris muy tenue y sin borde, para que las vías manden. */
export const rellenoManzanaCalles = (col: ColoresLienzo) => mezclar(col.fondo, col.distrito, 0.85);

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

/** Peso y cuerpo de letra por rango; `cuerpo` < 1 achica el nombre que no cabe entero (sólo avenidas y vías expresas). */
const LETRA: Record<RangoVia, { peso: number; px: number }> = { 3: { peso: 650, px: 11.5 }, 2: { peso: 600, px: 11 }, 1: { peso: 500, px: 10 } };
const fuente = (rango: RangoVia, cuerpo = 1) => `${LETRA[rango].peso} ${Math.round(LETRA[rango].px * cuerpo * 10) / 10}px -apple-system, system-ui, sans-serif`;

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
  fracciones?: ReadonlyMap<PiezaVia, number>,
): { x: number; y: number; w: number; h: number }[] {
  const escala = u.camara.s;
  const [x0, y0] = [u.camara.x - u.tamano.w / 2 / escala, u.camara.y - u.tamano.h / 2 / escala];
  const vista: Caja = [x0, y0, x0 + u.tamano.w / escala, y0 + u.tamano.h / escala];
  const candidatos = candidatosCalles(vias, escala, vista, (x, y) => u.aPantalla(x, y), longitudPorClave, fracciones);
  const anchos = new Map<string, number>();
  const medir = (texto: string, rango: RangoVia) => {
    const k = `${rango}|${texto}`;
    let w = anchos.get(k);
    if (w === undefined) {
      ctx.font = fuente(rango);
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
  // Un nombre curvo ocupa la caja de cada tramo de letras, no la de su cuerda.
  return rotulos.flatMap((r) =>
    (r.curva?.piezas ?? [r]).map((p) => {
      const w = Math.abs(Math.cos(p.angulo)) * p.w + Math.abs(Math.sin(p.angulo)) * p.h;
      const h = Math.abs(Math.sin(p.angulo)) * p.w + Math.abs(Math.cos(p.angulo)) * p.h;
      return { x: p.x - w / 2, y: p.y - h / 2, w, h };
    }),
  );
}

function pintarRotulo(ctx: CanvasRenderingContext2D, u: UtilLienzo, r: RotuloCalle) {
  ctx.save();
  ctx.font = fuente(r.rango, r.cuerpo);
  // Halo del fondo: el nombre se lee sobre la vía, las manzanas y los cruces.
  ctx.strokeStyle = u.colores.fondo;
  ctx.lineWidth = 3.2 * r.cuerpo;
  // Los jirones y las vías de los vecinos (Z15 b), en el tono suave: mandan los nombres del distrito abierto.
  ctx.fillStyle = r.rango === 1 || r.ajena ? u.colores.suave : u.colores.texto;
  if (r.curva) {
    const letras = letrasEnTrazo(ctx, r.texto, r.curva.trazo);
    // Primero todos los halos y después las letras: el halo de una letra no tapa a la anterior.
    for (const pasada of ["halo", "letra"] as const) {
      for (const l of letras) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angulo);
        if (pasada === "halo") ctx.strokeText(l.c, 0, 0.5);
        else ctx.fillText(l.c, 0, 0.5);
        ctx.restore();
      }
    }
  } else {
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angulo);
    ctx.strokeText(r.texto, 0, 0.5);
    ctx.fillText(r.texto, 0, 0.5);
  }
  ctx.restore();
}

/** Cada letra del nombre sobre el trazo, centrada en su avance y girada con la tangente local; el nombre va al centro. */
function letrasEnTrazo(ctx: CanvasRenderingContext2D, texto: string, trazo: readonly Punto[]): { c: string; x: number; y: number; angulo: number }[] {
  const s: number[] = [0];
  for (let i = 1; i < trazo.length; i++) s.push(s[i - 1] + Math.hypot(trazo[i][0] - trazo[i - 1][0], trazo[i][1] - trazo[i - 1][1]));
  const letras = [...texto];
  // El avance de cada letra con su vecina (respeta el interletrado de la fuente sin medir pares a mano).
  const avances = letras.map((_, i) => ctx.measureText(letras.slice(0, i + 1).join("")).width - ctx.measureText(letras.slice(0, i).join("")).width);
  const total = avances.reduce((a, b) => a + b, 0);
  let pos = (s[s.length - 1] - total) / 2;
  let k = 1;
  return letras.map((c, i) => {
    const medio = pos + avances[i] / 2;
    pos += avances[i];
    while (k < trazo.length - 1 && s[k] < medio) k++;
    const [ax, ay] = trazo[k - 1], [bx, by] = trazo[k];
    const f = s[k] > s[k - 1] ? Math.min(1, Math.max(0, (medio - s[k - 1]) / (s[k] - s[k - 1]))) : 0;
    return { c, x: ax + (bx - ax) * f, y: ay + (by - ay) * f, angulo: Math.atan2(by - ay, bx - ax) };
  });
}
