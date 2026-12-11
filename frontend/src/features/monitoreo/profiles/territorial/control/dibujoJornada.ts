import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import type { Pieza } from "../../../../hojasRuta/mapa/lienzo/piezas";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { conAlfa } from "../lienzo/colores";
import type { PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import { progreso, rebote, suaveSalida } from "../lienzo/animacion";
import { LARGO_DE_FLECHA, cajaDeMarcadorDibujado, dibujarFlecha, dibujarGuia, dibujarMarcador } from "../lienzo/marcador";
import { apartarFlechas, puntaDeFlecha } from "../lienzo/flechas";
import { separarEnEspiral, type CajaEnPantalla } from "../lienzo/separar";
import { cajaDeTarjeta, dibujarTarjetaEnCaja, estadoDeTarjeta, medirTarjeta, type DatosDeTarjeta, type EntornoDeTarjeta } from "../lienzo/tarjetaEmergente";
import { SEPARACION_DEL_ELEGIDO, SEPARACION_DE_FORMULARIO, type AnimacionDeLlegadas, type MarcadorDeCaso } from "../recorrido/dibujoRecorrido";
import { flechaEnZonaLibre, flechaSobreLaLinea, TOKEN_DE_TRAMO, tramoDentroDeLaZona, zonaDeFlechas, zonaLibre, type Rect, type ZonaLibre } from "./gpsJornadaModel";
import type { TramoDeDistancia } from "./recorridoModel";
import { PESO_DE_LO_QUE_SE_LEE, aCajaDelLienzo, cajaDeMarcador, cajasDeSegmento, lugarSobreLaLinea, type CajaOcupada, type RotuloColocado, type RotuloPorColocar } from "./rotulosDeManzana";

/**
 * Lo que GPS de la jornada y el mapa del caso en la Bandeja pintan sobre el
 * lienzo de Monitoreo, además de los marcadores y el camino de Recorrido por
 * GPS (`recorrido/dibujoRecorrido.ts`): la manzana de cada formulario, su
 * rótulo sobre el borde de arriba, la línea al borde con su distancia, y para
 * un punto lejano la cápsula al borde del mapa y el plano de ubicación.
 */

/** Verde, ámbar, rojo y gris de la distancia, leídos de los tokens (el Canvas no entiende `var()`). */
export function leerColoresDeDistancia(): Record<TramoDeDistancia, string> {
  const css = getComputedStyle(document.documentElement);
  const v = (token: string) => css.getPropertyValue(token).trim();
  return {
    cerca: v(TOKEN_DE_TRAMO.cerca),
    revision: v(TOKEN_DE_TRAMO.revision),
    lejos: v(TOKEN_DE_TRAMO.lejos),
    impreciso: v(TOKEN_DE_TRAMO.impreciso),
    "sin-medir": v(TOKEN_DE_TRAMO["sin-medir"]),
    "sin-gps": v(TOKEN_DE_TRAMO["sin-gps"]),
  };
}

/** Las manzanas trabajadas: rellenas con el tono de la manzana en uso y con borde. */
export function dibujarManzanasTrabajadas(ctx: CanvasRenderingContext2D, u: UtilLienzo, colores: ColoresDelRecorrido, piezas: readonly Pieza[]) {
  ctx.save();
  for (const pieza of piezas) {
    const trazo = u.trazo(pieza);
    ctx.fillStyle = colores.manzanaEnUso;
    ctx.fill(trazo, "evenodd");
    ctx.strokeStyle = colores.navy;
    ctx.lineWidth = 2 * u.px;
    ctx.stroke(trazo);
  }
  ctx.restore();
}

/** La fuente de los rótulos de manzana: la misma para medirlos y para dibujarlos. */
function fuenteDeRotulo(colores: ColoresDelRecorrido): string {
  return `700 11px ${colores.fuente}`;
}

/** Ancho de cada rótulo con su fuente, para colocarlo antes de dibujarlo. */
export function medirRotulo(ctx: CanvasRenderingContext2D, colores: ColoresDelRecorrido, texto: string): number {
  ctx.save();
  ctx.font = fuenteDeRotulo(colores);
  const ancho = ctx.measureText(texto).width;
  ctx.restore();
  return ancho;
}

/** El rótulo de cada manzana en pantalla: centro, borde de arriba y de abajo, y ancho medido. */
export function rotulosEnPantalla(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  manzanas: ReadonlyArray<{ caja: readonly [number, number, number, number]; texto: string }>,
): RotuloPorColocar[] {
  const { util, colores } = pincel;
  return manzanas.map(({ caja, texto }) => {
    const [x, arriba] = util.aPantalla((caja[0] + caja[2]) / 2, caja[1]);
    const [, abajo] = util.aPantalla((caja[0] + caja[2]) / 2, caja[3]);
    return { texto, x, arriba: Math.min(arriba, abajo), abajo: Math.max(arriba, abajo), ancho: medirRotulo(ctx, colores, texto) };
  });
}

/**
 * Los rótulos ya colocados (`colocarRotulos`), con un halo blanco ancho: así
 * una calle o un tramo que pase por debajo no se lee como parte del texto.
 */
export function dibujarRotulosDeManzana(ctx: CanvasRenderingContext2D, colores: ColoresDelRecorrido, rotulos: readonly RotuloColocado[]) {
  ctx.save();
  ctx.font = fuenteDeRotulo(colores);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const rotulo of rotulos) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = colores.superficie;
    ctx.strokeText(rotulo.texto, rotulo.x, rotulo.y);
    ctx.fillStyle = colores.navy;
    ctx.fillText(rotulo.texto, rotulo.x, rotulo.y);
  }
  ctx.restore();
}

const FUENTE_DE_PASTILLA = (colores: ColoresDelRecorrido) => `700 11px ${colores.fuente}`;
const ALTO_DE_PASTILLA = 20;

/** Ancho de la pastilla de la distancia con su texto, para ubicarla antes de dibujarla. */
export function anchoDePastilla(ctx: CanvasRenderingContext2D, colores: ColoresDelRecorrido, texto: string): number {
  ctx.save();
  ctx.font = FUENTE_DE_PASTILLA(colores);
  const ancho = ctx.measureText(texto).width + 14;
  ctx.restore();
  return ancho;
}

/** Pastilla con la distancia, centrada en (x, y) de pantalla. */
export function dibujarPastilla(ctx: CanvasRenderingContext2D, colores: ColoresDelRecorrido, x: number, y: number, texto: string): CajaOcupada {
  const ancho = anchoDePastilla(ctx, colores, texto);
  const alto = ALTO_DE_PASTILLA;
  ctx.save();
  ctx.font = FUENTE_DE_PASTILLA(colores);
  ctx.beginPath();
  ctx.roundRect(x - ancho / 2, y - alto / 2, ancho, alto, alto / 2);
  ctx.fillStyle = colores.superficie;
  ctx.fill();
  ctx.strokeStyle = colores.borde;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = colores.texto;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y + 0.5);
  ctx.restore();
  return { x0: x - ancho / 2, y0: y - alto / 2, x1: x + ancho / 2, y1: y + alto / 2, peso: PESO_DE_LO_QUE_SE_LEE };
}

/** La línea al borde ya dibujada, en pantalla, con las cajas que ocupa su trazo. */
export type LineaEnPantalla = { x0: number; y0: number; x1: number; y1: number; cajas: CajaOcupada[] };

/**
 * Línea punteada del GPS al borde más cercano de su manzana (en el mundo), del color de su distancia. `null` si en
 * pantalla mide menos de 16 px. La cifra va aparte (`ponerCifraSobreLaLinea`), cuando ya se sabe dónde caen los
 * marcadores.
 */
export function trazarLineaAlBorde(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  { desde, hasta, color }: { desde: readonly [number, number]; hasta: readonly [number, number]; color: string },
): LineaEnPantalla | null {
  const { util } = pincel;
  const [x0, y0] = util.aPantalla(desde[0], desde[1]);
  const [x1, y1] = util.aPantalla(hasta[0], hasta[1]);
  if (Math.hypot(x1 - x0, y1 - y0) < 16) return null;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.restore();
  return { x0, y0, x1, y1, cajas: cajasDeSegmento(x0, y0, x1, y1) };
}

/**
 * La cifra de la línea en su pastilla, sobre la línea, en el primer punto libre de lo que ya ocupa el mapa
 * (marcadores, rótulos, el camino) y dentro de la zona libre (sin leyenda, escala ni zoom), desde el medio del tramo
 * visible hacia los extremos (`lugarSobreLaLinea`). Solo si el tramo visible mide al menos 70 px. Devuelve su caja.
 */
export function ponerCifraSobreLaLinea(
  ctx: CanvasRenderingContext2D,
  colores: ColoresDelRecorrido,
  linea: LineaEnPantalla,
  { texto, zona, ocupadas = [] }: { texto: string; zona?: ZonaLibre; ocupadas?: readonly CajaOcupada[] },
): CajaOcupada | null {
  if (!texto) return null;
  const { x0, y0, x1, y1 } = linea;
  const tramo = zona ? tramoDentroDeLaZona(x0, y0, x1, y1, zona) : { t0: 0, t1: 1 };
  if (!tramo || Math.hypot(x1 - x0, y1 - y0) * (tramo.t1 - tramo.t0) < 70) return null;
  const lugar = lugarSobreLaLinea({
    x0, y0, x1, y1, t0: tramo.t0, t1: tramo.t1,
    ancho: anchoDePastilla(ctx, colores, texto),
    alto: ALTO_DE_PASTILLA,
    ocupadas,
    limites: zona,
  });
  return lugar ? dibujarPastilla(ctx, colores, lugar.x, lugar.y, texto) : null;
}

/**
 * La línea al borde con su cifra de una vez, para un mapa con un solo punto (el del caso en la Bandeja): la cifra
 * esquiva lo que se le pase en `ocupadas` (el marcador del punto). Devuelve lo que ocupa en pantalla, para que el
 * rótulo de la manzana no quede debajo.
 */
export function dibujarLineaAlBorde(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  {
    desde,
    hasta,
    color,
    texto,
    zona,
    ocupadas = [],
  }: {
    desde: readonly [number, number];
    hasta: readonly [number, number];
    color: string;
    texto: string;
    /** Con la zona libre, la cifra va en el tramo que se ve: un punto a 8 km dejaba el medio fuera del mapa. */
    zona?: ZonaLibre;
    ocupadas?: readonly CajaOcupada[];
  },
): CajaOcupada[] {
  const linea = trazarLineaAlBorde(ctx, pincel, { desde, hasta, color });
  if (!linea) return [];
  const cifra = ponerCifraSobreLaLinea(ctx, pincel.colores, linea, { texto, zona, ocupadas });
  return cifra ? [...linea.cajas, cifra] : linea.cajas;
}

export const ALTO_DE_CAPSULA = 46;

/** Ancho de la cápsula para sus dos líneas de texto. */
export function anchoDeCapsula(ctx: CanvasRenderingContext2D, fuente: string, linea1: string, linea2: string): number {
  ctx.save();
  ctx.font = `700 12.5px ${fuente}`;
  const a = ctx.measureText(linea1).width;
  ctx.font = `500 12px ${fuente}`;
  const b = ctx.measureText(linea2).width;
  ctx.restore();
  return Math.max(a, b) + 60;
}

/**
 * Cápsula pegada al borde del mapa del lado del punto lejano: un círculo del
 * color de la distancia con una flecha blanca girada hacia el punto, la
 * distancia y el distrito donde cae. La línea punteada sale del borde de la
 * manzana (`origen`, en pantalla) y llega a la cápsula.
 */
export function dibujarCapsulaAlBorde(
  ctx: CanvasRenderingContext2D,
  colores: ColoresDelRecorrido,
  {
    origen,
    centro,
    angulo,
    ancho,
    color,
    linea1,
    linea2,
  }: { origen: readonly [number, number]; centro: readonly [number, number]; angulo: number; ancho: number; color: string; linea1: string; linea2: string },
) {
  const [ox, oy] = origen;
  const [qx, qy] = centro;
  const alto = ALTO_DE_CAPSULA;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(qx, qy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(ox, oy, 4, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = colores.superficie;
  ctx.lineWidth = 2;
  ctx.stroke();

  const bx = qx - ancho / 2;
  const by = qy - alto / 2;
  ctx.shadowColor = conAlfa(colores.sombra, 0.18);
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = colores.superficie;
  ctx.beginPath();
  ctx.roundRect(bx, by, ancho, alto, alto / 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = colores.borde;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx + 0.5, by + 0.5, ancho - 1, alto - 1, alto / 2);
  ctx.stroke();

  // Círculo con la flecha girada hacia el punto.
  const fx = bx + 24;
  ctx.beginPath();
  ctx.arc(fx, qy, 15, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.translate(fx, qy);
  ctx.rotate(angulo);
  ctx.strokeStyle = colores.tinta;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(1.5, -4.5);
  ctx.lineTo(6, 0);
  ctx.lineTo(1.5, 4.5);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = colores.texto;
  ctx.font = `700 12.5px ${colores.fuente}`;
  ctx.fillText(linea1, bx + 46, qy - 8);
  ctx.fillStyle = colores.suave;
  ctx.font = `500 12px ${colores.fuente}`;
  ctx.fillText(linea2, bx + 46, qy + 9);
  ctx.restore();
}

/**
 * Plano de ubicación arriba a la derecha: los distritos de Lima, el cuadrado
 * de la manzana, el punto y la línea entre ellos, a la escala que haga falta
 * para que entren los dos.
 */
export function dibujarPlanoDeUbicacion(
  ctx: CanvasRenderingContext2D,
  colores: ColoresDelRecorrido,
  {
    rect,
    contornos,
    manzana,
    punto,
    color,
  }: { rect: Rect; contornos: readonly ContornoDistrito[]; manzana: readonly [number, number]; punto: readonly [number, number]; color: string },
) {
  const caja = [Math.min(manzana[0], punto[0]), Math.min(manzana[1], punto[1]), Math.max(manzana[0], punto[0]), Math.max(manzana[1], punto[1])];
  const margen = Math.max(caja[2] - caja[0], caja[3] - caja[1]) * 0.25 + 500;
  const s = Math.min((rect.w - 16) / (caja[2] - caja[0] + 2 * margen), (rect.h - 16) / (caja[3] - caja[1] + 2 * margen));
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const ux = (x: number) => rect.x + rect.w / 2 + (x - cx) * s;
  const uy = (y: number) => rect.y + rect.h / 2 + (y - cy) * s;
  const visible = [cx - rect.w / 2 / s, cy - rect.h / 2 / s, cx + rect.w / 2 / s, cy + rect.h / 2 / s];

  ctx.save();
  ctx.shadowColor = conAlfa(colores.sombra, 0.16);
  ctx.shadowBlur = 10;
  ctx.fillStyle = colores.superficie;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = colores.borde;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = colores.suave;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  for (const contorno of contornos) {
    const c = contorno.caja;
    if (c[2] < visible[0] || c[0] > visible[2] || c[3] < visible[1] || c[1] > visible[3]) continue;
    ctx.beginPath();
    for (const anillo of contorno.anillos) {
      for (let i = 0; i + 1 < anillo.length; i += 2) {
        if (i === 0) ctx.moveTo(ux(anillo[i]), uy(anillo[i + 1]));
        else ctx.lineTo(ux(anillo[i]), uy(anillo[i + 1]));
      }
      ctx.closePath();
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(ux(manzana[0]), uy(manzana[1]));
  ctx.lineTo(ux(punto[0]), uy(punto[1]));
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = colores.navy;
  ctx.fillRect(ux(manzana[0]) - 4, uy(manzana[1]) - 4, 8, 8);
  ctx.beginPath();
  ctx.arc(ux(punto[0]), uy(punto[1]), 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = colores.tinta;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `600 10.5px ${colores.fuente}`;
  ctx.fillStyle = colores.suave;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Ubicación", rect.x + 8, rect.y + rect.h - 8);
  ctx.restore();
}

/** Un marcador de la jornada ya ubicado en pantalla: su lugar real, el separado y, si quedó tapado, su flecha. */
export type MarcadorUbicado = {
  marcador: MarcadorDeCaso;
  px: number;
  py: number;
  sx: number;
  sy: number;
  fuera: { x: number; y: number; angulo: number } | null;
  x: number;
  y: number;
};

/**
 * Dónde cae cada marcador en pantalla: separados en espiral los que se pisan y,
 * lo que cae bajo la leyenda, la escala o el zoom, como flecha en el borde de la
 * zona libre. Las flechas se apartan de los marcadores que se ven y entre sí
 * (`apartarFlechas`, como en Recorrido por GPS): seis formularios fuera de
 * cuadro hacia el mismo lado quedaban montados en 120 px del borde de arriba.
 * La que va sobre la línea al borde de su manzana (el elegido) se pone primero
 * y con la distancia de su halo, así es la que menos se mueve. Se calcula antes
 * de dibujar para que los rótulos de manzana los esquiven.
 */
export function ubicarMarcadoresDeLaJornada(
  util: UtilLienzo,
  marcadores: readonly MarcadorDeCaso[],
  /** Por id, el extremo en pantalla de la línea al borde de su manzana: la flecha de ese punto va sobre la línea. */
  anclas: ReadonlyMap<string, readonly [number, number]> = new Map(),
): MarcadorUbicado[] {
  const { w, h } = util.tamano;
  const zona = zonaLibre(w, h, util.libreAbajo);
  // La flecha se apoya más adentro que la zona libre: la punta y el marcador no quedan cortados contra el borde.
  const apoyo = zonaDeFlechas(zona);
  const separados = separarEnEspiral(marcadores.map((marcador) => {
    const [px, py] = util.aPantalla(marcador.x, marcador.y);
    return { marcador, px, py };
  }));
  const seVe = (p: { sx: number; sy: number }) => p.sx >= zona.x0 && p.sx <= zona.x1 && p.sy >= zona.y0 && p.sy <= zona.y1;
  const porId = new Map(separados.map((p) => [p.marcador.id, p]));
  const crudos = separados.map((p) => {
    const ancla = anclas.get(p.marcador.id);
    // Sin línea al borde, la flecha va donde el tramo con su vecino visible (el anterior y luego el siguiente) sale
    // de la vista: en la recta desde el centro quedaba a 160 px de su tramo (QA del 16/11, P316 el 23/06).
    const vecinos = (p.marcador.vecinos ?? []).flatMap((id) => {
      const vecino = porId.get(id);
      return vecino && seVe(vecino) ? [vecino] : [];
    });
    const fuera = seVe(p)
      ? null
      : (ancla ? flechaSobreLaLinea(ancla, p.px, p.py, apoyo) : null)
        ?? vecinos.reduce<ReturnType<typeof flechaSobreLaLinea>>((hallada, vecino) => hallada ?? flechaSobreLaLinea([vecino.px, vecino.py], p.px, p.py, apoyo), null)
        ?? flechaEnZonaLibre(p.sx, p.sy, apoyo);
    return { p, fuera, ancla: Boolean(ancla) };
  });
  // Ninguna flecha encima de un marcador visible ni de otra flecha: se deslizan por su borde, la anclada primero.
  const conFlecha = crudos.flatMap((item, indice) => (item.fuera ? [{ indice, flecha: item.fuera, ancla: item.ancla }] : []))
    .sort((a, b) => Number(b.ancla) - Number(a.ancla) || a.indice - b.indice);
  const apartadas = apartarFlechas(
    conFlecha.map((item) => item.flecha),
    crudos.filter((item) => !item.fuera).map((item) => ({ x: item.p.sx, y: item.p.sy })),
    SEPARACION_DE_FORMULARIO,
    apoyo,
    conFlecha.map((item) => (item.ancla ? SEPARACION_DEL_ELEGIDO : undefined)),
  );
  const flechaDe = new Map(conFlecha.map((item, k) => [item.indice, apartadas[k]]));
  return crudos.map(({ p }, indice) => {
    const fuera = flechaDe.get(indice) ?? null;
    return { marcador: p.marcador, px: p.px, py: p.py, sx: p.sx, sy: p.sy, fuera, x: fuera ? fuera.x : p.sx, y: fuera ? fuera.y : p.sy };
  });
}

/** Lo que ocupan los marcadores ubicados, para los rótulos de manzana. */
export function cajasDeMarcadores(ubicados: readonly MarcadorUbicado[]): CajaOcupada[] {
  return ubicados.map((p) => cajaDeMarcador(p.x, p.y));
}

/** Una manzana de la jornada en pantalla, con su rótulo ya colocado y los formularios que la trabajaron. */
export type ManzanaEnPantalla = { caja: CajaEnPantalla; rotulo: CajaOcupada | null; ids: ReadonlySet<string> };

/** Lo que el mapa de la jornada ya puso y la tarjeta emergente no debe tapar. */
export type EntornoDeLaJornada = {
  zona: ZonaLibre;
  manzanas: readonly ManzanaEnPantalla[];
  /** La cifra de la distancia ("2.8 km") en su pastilla. */
  cifra: CajaOcupada | null;
  /** El trazo de la línea al borde, del formulario `id`. */
  linea: { id: string; cajas: readonly CajaOcupada[] } | null;
};

/** La caja en pantalla de una caja del mundo (`[x0, y0, x1, y1]`). */
export function cajaEnPantalla(util: Pick<UtilLienzo, "aPantalla">, caja: readonly [number, number, number, number]): CajaEnPantalla {
  const [ax, ay] = util.aPantalla(caja[0], caja[1]);
  const [bx, by] = util.aPantalla(caja[2], caja[3]);
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
}

/** La flecha y su marcador: lo que tapa en pantalla un formulario fuera de la vista. */
function cajasDeFlecha(p: MarcadorUbicado): CajaEnPantalla[] {
  if (!p.fuera) return [];
  const punta = puntaDeFlecha(p.fuera, LARGO_DE_FLECHA);
  return [{ x: punta.x - 7, y: punta.y - 7, w: 14, h: 14 }];
}

/**
 * Dónde puede ir la tarjeta del formulario `id` en (x, y) sin tapar lo que se lee. Nunca tapa su marcador ni el
 * rótulo de su manzana ("UMP 6"); prefiere no tapar los demás marcadores y flechas (con su halo y su aro), los
 * otros rótulos ni la cifra de la distancia; evita su manzana y la línea a su borde aunque tenga que ir compacta, y
 * las demás manzanas si puede. Arriba, a un costado y recién después abajo.
 */
export function entornoDeLaTarjeta(
  id: string,
  x: number,
  y: number,
  puntos: readonly MarcadorUbicado[],
  { elegido, sobre }: { elegido: string | null; sobre: string | null },
  jornada: EntornoDeLaJornada,
): EntornoDeTarjeta {
  const ocupadas: CajaEnPantalla[] = [];
  for (const p of puntos) {
    if (p.marcador.id === id) continue;
    ocupadas.push(cajaDeMarcadorDibujado(p.x, p.y, { activo: p.marcador.id === elegido, sobre: sobre === `c:${p.marcador.id}` }), ...cajasDeFlecha(p));
  }
  // El propio, sin su halo: el pico de la tarjeta apunta al punto desde 17 px y el halo del elegido mide 19.
  const intocables: CajaEnPantalla[] = [cajaDeMarcadorDibujado(x, y)];
  const evitar: CajaEnPantalla[] = [];
  const suaves: CajaEnPantalla[] = [];
  for (const manzana of jornada.manzanas) {
    const propia = manzana.ids.has(id);
    if (manzana.rotulo) (propia ? intocables : ocupadas).push(aCajaDelLienzo(manzana.rotulo));
    (propia ? evitar : suaves).push(manzana.caja);
  }
  if (jornada.cifra) ocupadas.push(aCajaDelLienzo(jornada.cifra));
  if (jornada.linea?.id === id) evitar.push(...jornada.linea.cajas.map(aCajaDelLienzo));
  return { ocupadas, intocables, evitar, suaves, limiteAbajo: jornada.zona.y1, preferirCostados: true };
}

/**
 * Los marcadores de la jornada, como los de Recorrido por GPS (rebote, onda y
 * una sola tarjeta emergente), con una diferencia: lo que cae bajo la leyenda,
 * la escala o el zoom no se dibuja tapado; se vuelve flecha en el borde de la
 * zona libre y su clic lleva la cámara a él. El elegido fuera de cuadro va a
 * color pleno, con su halo y la flecha de su color; los demás, desvanecidos.
 * La tarjeta va donde no tapa lo que se lee (`entornoDeLaTarjeta`) y, con la
 * memoria del lienzo, no cambia de lado ni de variante mientras se ve.
 */
export function dibujarMarcadoresDeLaJornada(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  puntos: readonly MarcadorUbicado[],
  elegido: string | null,
  animacion: AnimacionDeLlegadas,
  jornada: EntornoDeLaJornada | null = null,
) {
  const { util, colores, sobre, registrar, ahora } = pincel;
  const { w } = util.tamano;
  for (const p of puntos) {
    if (p.fuera || (p.sx === p.px && p.sy === p.py)) continue;
    dibujarGuia(ctx, p.px, p.py, p.sx, p.sy, colores.suave);
  }
  const ultima = animacion.registro.ultima();
  let tarjeta: { id: string; x: number; y: number; datos: DatosDeTarjeta; t0: number } | null = null;
  for (const p of puntos) {
    const clave = `c:${p.marcador.id}`;
    const { fuera, x, y } = p;
    const esElegido = elegido === p.marcador.id;
    const t0 = animacion.registro.t0(p.marcador.id);
    const aparece = progreso(t0, ahora, 260, 460);
    if (aparece <= 0) continue;
    const onda = progreso(t0, ahora, 260, 900);
    if (onda > 0 && onda < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 12 + 30 * suaveSalida(onda), 0, Math.PI * 2);
      ctx.strokeStyle = p.marcador.color;
      ctx.globalAlpha = 0.55 * (1 - onda);
      ctx.lineWidth = 3 * (1 - onda) + 0.5;
      ctx.stroke();
      ctx.restore();
    }
    if (fuera) dibujarFlecha(ctx, x, y, fuera.angulo, esElegido ? p.marcador.color : colores.suave);
    dibujarMarcador(ctx, x, y, p.marcador.numero, p.marcador.color, colores, {
      r: 11 * rebote(aparece),
      forma: p.marcador.forma,
      activo: aparece >= 1 && esElegido,
      sobre: sobre === clave,
      tenue: Boolean(fuera) && !esElegido,
      fuente: colores.fuente,
    });
    if (t0 != null && !fuera && p.marcador.id === ultima) {
      const datos = animacion.tarjeta(p.marcador.id);
      if (datos) tarjeta = { id: p.marcador.id, x, y, datos, t0 };
    }
    registrar({ clave, x, y, r: 16, rotulo: fuera ? `${p.marcador.numero}. Fuera de la vista: clic para ir` : p.marcador.rotulo, accion: fuera ? p.marcador.ir : p.marcador.elegir });
  }
  if (tarjeta) {
    const estado = estadoDeTarjeta(ahora - tarjeta.t0 - 300);
    const memoria = animacion.memoria ?? null;
    // Decidida al aparecer: no cambia de variante ni de lado y sigue al punto si la cámara se mueve.
    let caja = memoria?.tarjetaDe(tarjeta.id, tarjeta.x, tarjeta.y) ?? null;
    if (!caja) {
      const medida = medirTarjeta(ctx, tarjeta.datos, colores.fuente);
      const entorno = jornada ? entornoDeLaTarjeta(tarjeta.id, tarjeta.x, tarjeta.y, puntos, { elegido, sobre }, jornada) : {};
      caja = cajaDeTarjeta(tarjeta.x, tarjeta.y, w, jornada ? jornada.zona.y0 : 8, { ...entorno, medida });
      if (estado.alfa > 0.01) memoria?.fijarTarjeta(tarjeta.id, tarjeta.x, tarjeta.y, caja);
    }
    if (caja.visible && estado.viva) pincel.ocupar({ x: caja.x - 8, y: caja.y - 8, w: caja.w + 16, h: caja.h + 16 });
    if (estado.viva) pincel.seguirAnimando();
    dibujarTarjetaEnCaja(ctx, tarjeta.x, tarjeta.y, tarjeta.datos, estado, colores, caja);
  }
  if (animacion.registro.animando(ahora)) pincel.seguirAnimando();
}
