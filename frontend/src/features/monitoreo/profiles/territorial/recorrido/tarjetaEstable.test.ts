import { describe, expect, it } from "vitest";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import { aPantalla, encuadre } from "../../../../hojasRuta/mapa/lienzo/camara";
import { RegistroDeLlegadas } from "../lienzo/animacion";
import { hayLugarParaTarjeta } from "../lienzo/camaraQueAcompana";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import type { PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import { cajaDeMarcadorDibujado } from "../lienzo/marcador";
import { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import { conPico } from "../lienzo/tarjetaEmergente";
import { seTocanEnPantalla } from "../lienzo/separar";
import { dibujarMarcadoresDeCaso, dibujarRotulosDeManzana, type MarcadorDeCaso } from "./dibujoRecorrido";
import { cajaDeCamara, planearTarjeta, tarjetaEnCamara, type EntradaDeTarjeta } from "./lugarDeLaTarjeta";

/** Un contexto de Canvas que no pinta: anota las tarjetas (roundRect de radio 12) y los textos. */
function contextoFalso() {
  const tarjetas: Array<{ x: number; y: number; w: number; h: number }> = [];
  const textos: Array<{ texto: string; x: number; y: number }> = [];
  const nada = () => undefined;
  const destino: Record<string, unknown> = {
    roundRect: (x: number, y: number, w: number, h: number, r: number) => { if (r === 12 && w > 100) tarjetas.push({ x, y, w, h }); },
    fillText: (texto: string, x: number, y: number) => { textos.push({ texto, x, y }); },
    measureText: (texto: string) => ({ width: texto.length * 6 }),
  };
  const ctx = new Proxy(destino, {
    get: (objeto, clave: string) => (clave in objeto ? objeto[clave] : nada),
    set: (objeto, clave: string, valor: unknown) => { objeto[clave] = valor; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, tarjetas, textos };
}

const COLORES = new Proxy({}, { get: () => "#000000" }) as unknown as ColoresDelRecorrido;

/** Un lienzo de 800 x 600 con la cámara centrada en (0, 0) y `s` píxeles por metro. */
function pincelCon(s: number, ahora = 1000): PincelDelLienzo {
  const tamano = { w: 800, h: 600 };
  const camara = { x: 0, y: 0, s };
  const util = {
    camara,
    tamano,
    libreAbajo: 540,
    aPantalla: (x: number, y: number) => aPantalla(camara, tamano, x, y),
  } as unknown as UtilLienzo;
  return { util, colores: COLORES, sobre: null, ahora, seguirAnimando: () => undefined, registrar: () => undefined, ocupar: () => undefined };
}

function marcador(id: string, numero: number, x: number, y: number): MarcadorDeCaso {
  return { id, numero, x, y, color: "#000000", forma: "circulo", rotulo: "", elegir: () => undefined, ir: () => undefined };
}

describe("la tarjeta no cambia de variante ni de lado mientras se ve (UMP 67, el 9 a 1024 px)", () => {
  // El 9 en (0, 0) y cuatro vecinos a 5 m. Con 16 px por metro (vecinos a 80 px) la entera no cabe libre y va la
  // compacta arriba; la cámara se acerca a 30 px por metro (vecinos a 150 px) y ahí la entera sí cabría.
  const marcadores = [marcador("nueve", 9, 0, 0), marcador("a", 1, 0, -5), marcador("b", 2, 0, 5), marcador("c", 3, 5, 0), marcador("d", 4, -5, 0)];
  const cuadro = (s: number, memoria: MemoriaDelLienzo | undefined) => {
    const { ctx, tarjetas } = contextoFalso();
    const registro = new RegistroDeLlegadas();
    registro.marcar("nueve", 0);
    const animacion = { registro, tarjeta: () => ({ numero: 9, forma: "circulo" as const, color: "#000000", titulo: "Formulario 9", hora: "10:00", chips: [], resultado: { texto: "Cuenta" } }), memoria };
    const puestos = dibujarMarcadoresDeCaso(ctx, pincelCon(s), marcadores, "nueve", animacion);
    puestos.dibujarTarjeta([]);
    return tarjetas[0] ?? null;
  };

  it("sin memoria (antes), al acercarse la cámara pasaba de compacta a entera en un cuadro", () => {
    expect(cuadro(16, undefined)?.h).toBe(34);
    expect(cuadro(30, undefined)?.h).toBe(66);
  });

  it("con memoria, se decide al aparecer y sigue al punto: compacta y del mismo lado", () => {
    const memoria = new MemoriaDelLienzo();
    const primera = cuadro(16, memoria);
    const segunda = cuadro(30, memoria);
    expect(primera?.h).toBe(34);
    expect(segunda).toEqual(primera);
  });

  it("otro formulario que llega decide de nuevo", () => {
    const memoria = new MemoriaDelLienzo();
    cuadro(16, memoria);
    memoria.olvidarTarjeta();
    expect(cuadro(30, memoria)?.h).toBe(66);
  });
});

describe("el rótulo de la manzana conserva su lugar entre cuadros (histéresis)", () => {
  const texto = "UMP 67, manzana 0180";
  const yDelRotulo = (ocupadas: Array<{ x: number; y: number; w: number; h: number }>, memoria: MemoriaDelLienzo | null, ahora = 1000) => {
    const { ctx, textos } = contextoFalso();
    dibujarRotulosDeManzana(ctx, pincelCon(10, ahora), [{ x: 0, y: 0, texto }], ocupadas, memoria);
    return textos.find((item) => item.texto === texto)?.y ?? null;
  };
  // Un marcador sobre el centro de la manzana (400, 300) aparta el rótulo un renglón; después se va.
  const encima = [{ x: 388, y: 288, w: 24, h: 24 }];

  it("antes volvía al centro en cuanto el marcador se iba: saltaba 20 px", () => {
    const movido = yDelRotulo(encima, null);
    expect(movido).not.toBe(300);
    expect(yDelRotulo([], null)).toBe(300);
  });

  it("con memoria se queda donde estaba mientras ese lugar siga libre", () => {
    const memoria = new MemoriaDelLienzo();
    const movido = yDelRotulo(encima, memoria);
    expect(movido).not.toBe(300);
    expect(yDelRotulo([], memoria)).toBe(movido);
    expect(yDelRotulo([], memoria)).toBe(movido);
  });

  it("si su lugar queda tapado, vuelve a buscar (y llega deslizándose: en el primer cuadro sigue donde estaba)", () => {
    const memoria = new MemoriaDelLienzo();
    const movido = yDelRotulo(encima, memoria);
    expect(movido).not.toBeNull();
    const tapaElLugar = [{ x: 388, y: (movido ?? 0) - 12, w: 24, h: 24 }];
    expect(yDelRotulo(tapaElLugar, memoria, 1000)).toBe(movido);
    expect(yDelRotulo(tapaElLugar, memoria, 1200)).not.toBe(movido);
  });
});

describe("cada formulario que llega muestra su tarjeta: la cámara le hace lugar", () => {
  const tamano = { w: 800, h: 560 };
  const franjas = { arriba: 52, abajo: 72 };
  const zona = { arriba: 56, abajo: 72 };
  const pad = 0.2;
  const MANZANA = [-30, -30, 30, 30] as const;

  it("lejos del borde pero rodeado (el 9 a 1440 px, cámara quieta): antes no seguía y la tarjeta no salía; ahora se acerca", () => {
    // Ocho vecinos a 64 m del 9 (64 px con 1 px por metro; el encuadre acerca hasta 2.4): ni la entera ni la
    // compacta caben libres.
    const camara = { x: 0, y: 0, s: 1 };
    const otros: Array<[number, number]> = [[0, -64], [0, 64], [64, 0], [-64, 0], [64, -64], [-64, -64], [64, 64], [-64, 64]];
    const entrada: EntradaDeTarjeta = { camara, tamano, pad, franjas, zona, llegado: [0, 0], otros, manzanas: [MANZANA] };
    const quieta = tarjetaEnCamara(entrada, camara);
    // La regla anterior sólo miraba el borde: con el punto en el centro no pedía mover la cámara.
    expect(hayLugarParaTarjeta(quieta.punto, tamano, zona)).toBe(true);
    expect(quieta.tarjeta.libre).toBe(false);
    const plan = planearTarjeta(entrada);
    expect(plan.caja).not.toBeNull();
    expect(plan.tarjeta.libre).toBe(true);
    expect(plan.tarjeta.visible).toBe(true);
    // La cámara que resulta de volar a esa caja es la del plan, y la manzana sigue entera a la vista.
    const volada = encuadre(plan.caja ?? MANZANA, tamano, pad, 0, franjas);
    expect(volada.s).toBeCloseTo(plan.camara.s, 6);
    const [x0, y0] = aPantalla(volada, tamano, MANZANA[0], MANZANA[1]);
    const [x1, y1] = aPantalla(volada, tamano, MANZANA[2], MANZANA[3]);
    expect(x0).toBeGreaterThanOrEqual(0);
    expect(x1).toBeLessThanOrEqual(tamano.w);
    expect(y0).toBeGreaterThanOrEqual(franjas.arriba);
    expect(y1).toBeLessThanOrEqual(tamano.h - franjas.abajo);
    // La tarjeta no toca ningún vecino en la cámara nueva.
    const vecinos = otros.map(([x, y]) => aPantalla(volada, tamano, x, y)).map(([x, y]) => cajaDeMarcadorDibujado(x, y));
    expect(vecinos.some((caja) => seTocanEnPantalla(conPico(plan.tarjeta), caja, 2))).toBe(false);
  });

  it("si con la cámara donde está ya cabe, no la mueve", () => {
    const camara = { x: 0, y: 0, s: 1 };
    const plan = planearTarjeta({ camara, tamano, pad, franjas, zona, llegado: [0, 0], otros: [[0, 160]], manzanas: [MANZANA] });
    expect(plan.caja).toBeNull();
    expect(plan.tarjeta.libre).toBe(true);
  });

  it("junto a la miga, con un vecino abajo (las del 7 y el 10 a 1024 px): la cámara se corre lo justo", () => {
    // Lienzo de 612 x 379; el punto a 70 px del borde de arriba y un vecino 64 px debajo.
    const chico = { w: 612, h: 379 };
    const camara = { x: 0, y: 0, s: 1 };
    const llegado: [number, number] = [0, 70 - chico.h / 2];
    const otros: Array<[number, number]> = [[llegado[0], llegado[1] + 64], [llegado[0] + 64, llegado[1]], [llegado[0] - 64, llegado[1]]];
    const entrada: EntradaDeTarjeta = { camara, tamano: chico, pad, franjas, zona, llegado, otros };
    expect(tarjetaEnCamara(entrada, camara).tarjeta.libre).toBe(false);
    const plan = planearTarjeta(entrada);
    expect(plan.tarjeta.libre).toBe(true);
    expect(plan.caja).not.toBeNull();
    // Lo justo: la caja corresponde a la cámara del plan.
    const ida = cajaDeCamara(plan.camara, chico, pad, franjas);
    expect(encuadre(ida, chico, pad, 0, franjas).s).toBeCloseTo(plan.camara.s, 6);
  });
});
