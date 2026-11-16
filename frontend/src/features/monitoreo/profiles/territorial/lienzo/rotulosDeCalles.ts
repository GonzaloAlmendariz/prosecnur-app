import type { RangoVia } from "../../../../../api/hojasRuta";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { PiezaVia } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { candidatosCalles, ubicarRotulosCalles, type Punto, type RotuloCalle } from "../../../../hojasRuta/mapa/lienzo/calles";
import type { CajaEnPantalla } from "./separar";

/**
 * Nombres de las calles del lienzo de Monitoreo que NO pasan bajo los
 * marcadores ni bajo los rótulos propios. `dibujarRotulosCalles` de Hojas de
 * ruta no recibe cajas ocupadas y en el distrito ponía "Av. Universitaria" o
 * "Carretera Panamericana Norte" partidos bajo los números de las UMP; aquí se
 * usa la misma colocación (`ubicarRotulosCalles`, que sí acepta `ocupadas`) y
 * se pinta igual que en Hojas de ruta: halo del fondo, letra por rango y el
 * nombre curvo letra por letra.
 *
 * API: `dibujarRotulosCallesSinPisar(ctx, util, vias, longitudPorClave, reserva, ocupadas)`
 * devuelve las cajas que ocuparon los nombres.
 */

/** Peso y cuerpo por rango, los de `trazoCalles.ts` de Hojas de ruta (allí no se exportan). */
const LETRA: Record<RangoVia, { peso: number; px: number }> = { 3: { peso: 650, px: 11.5 }, 2: { peso: 600, px: 11 }, 1: { peso: 500, px: 10 } };
const fuente = (rango: RangoVia, cuerpo = 1) => `${LETRA[rango].peso} ${Math.round(LETRA[rango].px * cuerpo * 10) / 10}px -apple-system, system-ui, sans-serif`;

export function dibujarRotulosCallesSinPisar(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  vias: readonly PiezaVia[],
  longitudPorClave: ReadonlyMap<string, number>,
  reserva: { arriba: number; abajo: number },
  ocupadas: readonly CajaEnPantalla[] = [],
): CajaEnPantalla[] {
  const escala = u.camara.s;
  const x0 = u.camara.x - u.tamano.w / 2 / escala;
  const y0 = u.camara.y - u.tamano.h / 2 / escala;
  const vista: Caja = [x0, y0, x0 + u.tamano.w / escala, y0 + u.tamano.h / escala];
  const candidatos = candidatosCalles(vias, escala, vista, (x, y) => u.aPantalla(x, y), longitudPorClave);
  const anchos = new Map<string, number>();
  const medir = (texto: string, rango: RangoVia) => {
    const clave = `${rango}|${texto}`;
    let ancho = anchos.get(clave);
    if (ancho === undefined) {
      ctx.font = fuente(rango);
      ancho = ctx.measureText(texto).width;
      anchos.set(clave, ancho);
    }
    return ancho;
  };
  const rotulos = ubicarRotulosCalles(candidatos, medir, {
    ancho: u.tamano.w,
    alto: u.tamano.h,
    reservaArriba: reserva.arriba,
    reservaAbajo: reserva.abajo,
    ocupadas,
  });
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const rotulo of rotulos) pintarRotulo(ctx, u, rotulo);
  ctx.restore();
  return rotulos.flatMap((rotulo) => (rotulo.curva?.piezas ?? [rotulo]).map((pieza) => {
    const w = Math.abs(Math.cos(pieza.angulo)) * pieza.w + Math.abs(Math.sin(pieza.angulo)) * pieza.h;
    const h = Math.abs(Math.sin(pieza.angulo)) * pieza.w + Math.abs(Math.cos(pieza.angulo)) * pieza.h;
    return { x: pieza.x - w / 2, y: pieza.y - h / 2, w, h };
  }));
}

function pintarRotulo(ctx: CanvasRenderingContext2D, u: UtilLienzo, rotulo: RotuloCalle) {
  ctx.save();
  ctx.font = fuente(rotulo.rango, rotulo.cuerpo);
  ctx.strokeStyle = u.colores.fondo;
  ctx.lineWidth = 3.2 * rotulo.cuerpo;
  ctx.fillStyle = rotulo.rango === 1 || rotulo.ajena ? u.colores.suave : u.colores.texto;
  if (rotulo.curva) {
    const letras = letrasEnTrazo(ctx, rotulo.texto, rotulo.curva.trazo);
    // Primero todos los halos y después las letras: el halo de una letra no tapa a la anterior.
    for (const pasada of ["halo", "letra"] as const) {
      for (const letra of letras) {
        ctx.save();
        ctx.translate(letra.x, letra.y);
        ctx.rotate(letra.angulo);
        if (pasada === "halo") ctx.strokeText(letra.c, 0, 0.5);
        else ctx.fillText(letra.c, 0, 0.5);
        ctx.restore();
      }
    }
  } else {
    ctx.translate(rotulo.x, rotulo.y);
    ctx.rotate(rotulo.angulo);
    ctx.strokeText(rotulo.texto, 0, 0.5);
    ctx.fillText(rotulo.texto, 0, 0.5);
  }
  ctx.restore();
}

/** Cada letra del nombre sobre el trazo, centrada en su avance y girada con la tangente local. */
function letrasEnTrazo(ctx: CanvasRenderingContext2D, texto: string, trazo: readonly Punto[]): { c: string; x: number; y: number; angulo: number }[] {
  const s: number[] = [0];
  for (let i = 1; i < trazo.length; i += 1) s.push(s[i - 1] + Math.hypot(trazo[i][0] - trazo[i - 1][0], trazo[i][1] - trazo[i - 1][1]));
  const letras = [...texto];
  const avances = letras.map((_, i) => ctx.measureText(letras.slice(0, i + 1).join("")).width - ctx.measureText(letras.slice(0, i).join("")).width);
  const total = avances.reduce((a, b) => a + b, 0);
  let pos = (s[s.length - 1] - total) / 2;
  let k = 1;
  return letras.map((c, i) => {
    const medio = pos + avances[i] / 2;
    pos += avances[i];
    while (k < trazo.length - 1 && s[k] < medio) k += 1;
    const [ax, ay] = trazo[k - 1];
    const [bx, by] = trazo[k];
    const f = s[k] > s[k - 1] ? Math.min(1, Math.max(0, (medio - s[k - 1]) / (s[k] - s[k - 1]))) : 0;
    return { c, x: ax + (bx - ax) * f, y: ay + (by - ay) * f, angulo: Math.atan2(by - ay, bx - ax) };
  });
}
