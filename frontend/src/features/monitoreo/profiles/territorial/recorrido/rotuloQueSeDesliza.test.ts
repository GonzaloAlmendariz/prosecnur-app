import { describe, expect, it } from "vitest";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import { aPantalla } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { DURACION_DEL_DESLIZ_MS } from "../lienzo/deslizDelRotulo";
import type { PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import { seTocanEnPantalla, type CajaEnPantalla } from "../lienzo/separar";
import { dibujarRotulosDeManzana } from "./dibujoRecorrido";

/**
 * **El rótulo de la manzana en uso no salta (QA geo 7, G7-1).** En la UMP 67
 * a 1440 px, reproduciendo, "UMP 67, manzana 0180" subía 60 px en un cuadro
 * cuando llegaba el 8 (su marcador caía sobre el rótulo) y bajaba 91 px en
 * otro mientras la cámara se movía. El lugar nuevo se decide igual, pero el
 * dibujo llega a él deslizándose en 180 ms con salida suave; la tarjeta trata
 * como ocupado el destino desde el primer cuadro.
 */

const TEXTO = "UMP 67, manzana 0180";

function contextoFalso() {
  const textos: Array<{ texto: string; x: number; y: number }> = [];
  const nada = () => undefined;
  const destino: Record<string, unknown> = {
    fillText: (texto: string, x: number, y: number) => { textos.push({ texto, x, y }); },
    measureText: (texto: string) => ({ width: texto.length * 6 }),
  };
  const ctx = new Proxy(destino, {
    get: (objeto, clave: string) => (clave in objeto ? objeto[clave] : nada),
    set: (objeto, clave: string, valor: unknown) => { objeto[clave] = valor; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, textos };
}

const COLORES = new Proxy({}, { get: () => "#000000" }) as unknown as ColoresDelRecorrido;

function pincelEn(ahora: number, animando: { veces: number }): PincelDelLienzo {
  const tamano = { w: 800, h: 600 };
  const camara = { x: 0, y: 0, s: 10 };
  const util = { camara, tamano, libreAbajo: 540, aPantalla: (x: number, y: number) => aPantalla(camara, tamano, x, y) } as unknown as UtilLienzo;
  return { util, colores: COLORES, sobre: null, ahora, seguirAnimando: () => { animando.veces += 1; }, registrar: () => undefined, ocupar: () => undefined };
}

/** Un cuadro: el rótulo de la manzana en (0, 0) del mundo, con `ocupadas` (los marcadores) en pantalla. */
function cuadro(ahora: number, ocupadas: CajaEnPantalla[], memoria: MemoriaDelLienzo | null) {
  const { ctx, textos } = contextoFalso();
  const animando = { veces: 0 };
  const propias = dibujarRotulosDeManzana(ctx, pincelEn(ahora, animando), [{ x: 0, y: 0, texto: TEXTO }], ocupadas, memoria);
  const dibujado = textos.find((t) => t.texto === TEXTO);
  if (!dibujado) throw new Error("sin rótulo");
  return { y: dibujado.y, caja: propias[0], animando: animando.veces > 0 };
}

// El centro de la pantalla es (400, 300). El 8 llega justo sobre el rótulo.
const OCHO: CajaEnPantalla = { x: 390, y: 292, w: 20, h: 16 };

describe("el rótulo de la manzana en uso cuando un marcador llega sobre él", () => {
  it("el destino cambia (el lugar quedó tapado) y nunca cae sobre el marcador", () => {
    const memoria = new MemoriaDelLienzo();
    const antes = cuadro(1000, [], memoria);
    const despues = cuadro(1016, [OCHO], memoria);
    expect(antes.y).toBe(300);
    expect(despues.caja.y + despues.caja.h / 2).not.toBe(300);
    expect(seTocanEnPantalla(despues.caja, OCHO)).toBe(false);
  });

  it("no salta: cada cuadro de 16 ms avanza a lo sumo un 30 % del camino y llega en 180 ms", () => {
    const memoria = new MemoriaDelLienzo();
    cuadro(1000, [], memoria);
    const ys: number[] = [];
    let ultimo = cuadro(1016, [OCHO], memoria);
    ys.push(300, ultimo.y);
    const destino = ultimo.caja.y + ultimo.caja.h / 2;
    const camino = Math.abs(destino - 300);
    expect(camino).toBeGreaterThan(10);
    for (let t = 1032; t <= 1016 + DURACION_DEL_DESLIZ_MS + 16; t += 16) {
      ultimo = cuadro(t, [OCHO], memoria);
      ys.push(ultimo.y);
    }
    for (let i = 1; i < ys.length; i += 1) expect(Math.abs(ys[i] - ys[i - 1])).toBeLessThanOrEqual(camino * 0.3);
    // Se mueve siempre hacia el destino y termina en él.
    for (let i = 1; i < ys.length; i += 1) expect(Math.abs(destino - ys[i])).toBeLessThanOrEqual(Math.abs(destino - ys[i - 1]) + 1e-9);
    expect(ys[ys.length - 1]).toBeCloseTo(destino, 6);
    // A mitad de camino todavía no llegó: tarda lo que dura el desliz.
    expect(Math.abs(ys[5] - destino)).toBeGreaterThan(0.5);
  });

  it("mientras va en camino pide otro cuadro; quieto, no", () => {
    const memoria = new MemoriaDelLienzo();
    expect(cuadro(1000, [], memoria).animando).toBe(false);
    expect(cuadro(1016, [OCHO], memoria).animando).toBe(true);
    expect(cuadro(1016 + DURACION_DEL_DESLIZ_MS + 1, [OCHO], memoria).animando).toBe(false);
  });

  it("la caja que recibe la tarjeta es el destino desde el primer cuadro: el rótulo se ubica antes y la tarjeta se acomoda", () => {
    const memoria = new MemoriaDelLienzo();
    cuadro(1000, [], memoria);
    const primero = cuadro(1016, [OCHO], memoria);
    const final = cuadro(1016 + DURACION_DEL_DESLIZ_MS + 1, [OCHO], memoria);
    expect(primero.caja).toEqual(final.caja);
    expect(primero.y).not.toBeCloseTo(final.y, 1);
  });

  it("si el destino cambia a mitad del desliz, sigue desde donde está, sin saltar", () => {
    const memoria = new MemoriaDelLienzo();
    cuadro(1000, [], memoria);
    cuadro(1016, [OCHO], memoria);
    const mitad = cuadro(1080, [OCHO], memoria);
    // Otro marcador tapa el destino nuevo: busca otro lugar.
    const tapa = { x: mitad.caja.x, y: mitad.caja.y, w: mitad.caja.w, h: mitad.caja.h };
    const siguiente = cuadro(1096, [OCHO, tapa], memoria);
    expect(siguiente.caja).not.toEqual(mitad.caja);
    expect(Math.abs(siguiente.y - mitad.y)).toBeLessThanOrEqual(Math.abs(siguiente.caja.y + siguiente.caja.h / 2 - mitad.y) * 0.3 + 1e-9);
  });

  it("sin memoria (fuera de la reproducción) va directo a su lugar", () => {
    expect(cuadro(1000, [OCHO], null).y).not.toBe(300);
    expect(cuadro(1000, [OCHO], null).animando).toBe(false);
  });
});
