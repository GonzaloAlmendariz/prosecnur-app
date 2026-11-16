import { describe, expect, it } from "vitest";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import { RegistroDeLlegadas } from "../lienzo/animacion";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import type { PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import { seTocanEnPantalla, type CajaEnPantalla } from "../lienzo/separar";
import { cajaDeTarjeta, conPico, type DatosDeTarjeta } from "../lienzo/tarjetaEmergente";
import { SEPARACION_DE_FORMULARIO, type MarcadorDeCaso } from "../recorrido/dibujoRecorrido";
import { dibujarMarcadoresDeLaJornada, ubicarMarcadoresDeLaJornada, type EntornoDeLaJornada } from "./dibujoJornada";
import { zonaLibre } from "./gpsJornadaModel";

/** Un contexto de Canvas que no pinta: anota las tarjetas (roundRect de radio 12, más anchas que un marcador). */
function contextoFalso() {
  const tarjetas: CajaEnPantalla[] = [];
  const nada = () => undefined;
  const destino: Record<string, unknown> = {
    roundRect: (x: number, y: number, w: number, h: number, r: number) => { if (r === 12 && w > 100) tarjetas.push({ x, y, w, h }); },
    measureText: (texto: string) => ({ width: texto.length * 6 }),
  };
  const ctx = new Proxy(destino, {
    get: (objeto, clave: string) => (clave in objeto ? objeto[clave] : nada),
    set: (objeto, clave: string, valor: unknown) => { objeto[clave] = valor; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, tarjetas };
}

const COLORES = new Proxy({}, { get: () => "#000000" }) as unknown as ColoresDelRecorrido;

/** Lienzo de 1000 x 600 en el que el mundo ya está en píxeles de pantalla. */
function utilDe(w = 1000, h = 600): UtilLienzo {
  return { tamano: { w, h }, libreAbajo: h - 52, aPantalla: (x: number, y: number) => [x, y] as [number, number] } as unknown as UtilLienzo;
}

function pincelDe(util: UtilLienzo, ahora = 1000): PincelDelLienzo {
  return { util, colores: COLORES, sobre: null, ahora, seguirAnimando: () => undefined, registrar: () => undefined, ocupar: () => undefined };
}

function marcador(id: string, numero: number, x: number, y: number): MarcadorDeCaso {
  return { id, numero, x, y, color: "#000000", forma: "circulo", rotulo: id, elegir: () => undefined, ir: () => undefined };
}

const DATOS: DatosDeTarjeta = {
  numero: 11,
  forma: "circulo",
  color: "#000000",
  titulo: "Formulario 11",
  hora: "17:53",
  chips: [{ texto: "Mujer" }, { texto: "24 años" }],
  resultado: { texto: "Cuenta, 22 m de su manzana", punto: "#000000" },
};

describe("la tarjeta de GPS de la jornada no tapa la manzana de su formulario ni su rótulo (P884, 23/06)", () => {
  // El 11 llega en (540, 250), 10 px bajo la esquina de su manzana (380..520 x 150..240) con "UMP 6" encima. El 4
  // queda a la derecha, lejos; otra manzana de la jornada abajo a la izquierda.
  const util = utilDe();
  const zona = zonaLibre(1000, 600, util.libreAbajo);
  const manzana = { x: 380, y: 150, w: 140, h: 90 };
  const rotulo = { x0: 430, y0: 126, x1: 470, y1: 142 };
  const jornada: EntornoDeLaJornada = {
    zona,
    manzanas: [
      { caja: manzana, rotulo, ids: new Set(["once"]) },
      { caja: { x: 120, y: 360, w: 160, h: 100 }, rotulo: { x0: 170, y0: 336, x1: 230, y1: 352 }, ids: new Set(["cuatro"]) },
    ],
    cifra: null,
    linea: null,
  };
  const marcadores = [marcador("once", 11, 540, 250), marcador("cuatro", 4, 860, 420)];

  const cuadro = (entorno: EntornoDeLaJornada | null, memoria?: MemoriaDelLienzo, x = 0) => {
    const { ctx, tarjetas } = contextoFalso();
    const registro = new RegistroDeLlegadas();
    registro.marcar("once", 0);
    const ubicados = ubicarMarcadoresDeLaJornada(util, marcadores.map((m) => (m.id === "once" ? { ...m, x: m.x + x } : m)));
    dibujarMarcadoresDeLaJornada(ctx, pincelDe(util), ubicados, "once", { registro, tarjeta: () => DATOS, memoria }, entorno);
    return tarjetas[0];
  };

  it("antes, sin entorno, iba arriba y centrada sobre el punto: tapaba la manzana", () => {
    const antes = cajaDeTarjeta(540, 250, 1000, 8);
    expect(antes.lado).toBe("arriba");
    expect(seTocanEnPantalla(conPico(antes), manzana)).toBe(true);
  });

  it("con entorno va a un costado, sin tocar la manzana, su rótulo ni el marcador", () => {
    const tarjeta = cuadro(jornada);
    expect(tarjeta).toBeDefined();
    expect(seTocanEnPantalla(tarjeta, manzana)).toBe(false);
    expect(seTocanEnPantalla(tarjeta, { x: rotulo.x0, y: rotulo.y0, w: rotulo.x1 - rotulo.x0, h: rotulo.y1 - rotulo.y0 })).toBe(false);
    expect(seTocanEnPantalla(tarjeta, { x: 540 - 19, y: 250 - 19, w: 38, h: 38 })).toBe(false);
    // A la derecha del punto, centrada en alto sobre él.
    expect(tarjeta.x).toBeGreaterThan(540);
    expect(tarjeta.y).toBeLessThan(250);
    expect(tarjeta.y + tarjeta.h).toBeGreaterThan(250);
  });

  it("mide su texto: más angosta que la de 214 px y con los tres renglones (66 px de alto)", () => {
    const tarjeta = cuadro(jornada);
    expect(tarjeta.w).toBeLessThan(214);
    expect(tarjeta.h).toBe(66);
  });

  it("con la memoria no cambia de lado mientras se ve, aunque el punto se mueva", () => {
    const memoria = new MemoriaDelLienzo();
    const primera = cuadro(jornada, memoria);
    const segunda = cuadro(jornada, memoria, -200);
    expect(segunda.x - primera.x).toBe(-200);
    expect(segunda.y).toBe(primera.y);
  });
});

describe("las flechas de los formularios fuera de cuadro no se montan en el borde de arriba", () => {
  // Seis formularios fuera de cuadro, arriba, en 120 px; sus flechas caían en unos 60 px del borde superior.
  const util = utilDe();
  const fuera = [0, 1, 2, 3, 4, 5].map((k) => marcador(`f${k}`, k + 2, 400 + k * 24, -200));
  // Uno visible pegado al borde de arriba, donde caerían las flechas.
  const visible = marcador("v", 9, 500, 52);
  const ubicados = ubicarMarcadoresDeLaJornada(util, [...fuera, visible]);
  const flechas = ubicados.filter((p) => p.fuera);

  it("las seis siguen siendo flechas y quedan a la separación de un marcador entre sí", () => {
    expect(flechas).toHaveLength(6);
    for (const [i, a] of flechas.entries()) {
      for (const b of flechas.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(SEPARACION_DE_FORMULARIO - 0.01);
    }
  });

  it("ninguna cae encima del marcador visible y todas siguen en el borde de arriba, dentro de la zona", () => {
    const v = ubicados.find((p) => p.marcador.id === "v");
    expect(v?.fuera).toBeNull();
    for (const flecha of flechas) {
      expect(Math.hypot(flecha.x - 500, flecha.y - 52)).toBeGreaterThanOrEqual(SEPARACION_DE_FORMULARIO - 0.01);
      expect(flecha.y).toBeLessThan(60);
      expect(flecha.x).toBeGreaterThanOrEqual(16);
      expect(flecha.x).toBeLessThanOrEqual(984);
    }
  });
});
