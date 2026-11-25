/**
 * Regla y geometría del reparto entre gráfico y tabla, con los casos del prototipo (`tmp/revamp-comparar/js/reparto.js`
 * y `dibujo-barras.js`): imanes, posición desde el divisor, reparto inicial, dónde no se ofrece, teclas, duración del
 * imán y que cada `t` sea una lámina completa (anchos que suman la caja, tabla y leyenda que nunca se ven a la vez,
 * cifras que no se cortan, divisor uno a uno).
 */
import { describe, expect, it } from "vitest";
import { cifrasJuntoALosPuntos, geometriaDeLista, geometriaDePuntos, sitioDeLaCifra } from "./geometriaDelReparto";
import { partirEnElDecimal } from "./medida";
import {
  avisoDelReparto,
  duracionHastaElIman,
  listaReparte,
  motivoSinReparto,
  repartoDeLaTecla,
  repartoInicial,
  repartoMasCercano,
  repartoVisto,
  tDesdeX,
  valorDelDivisor,
  xDesdeT,
  type Imanes,
} from "./reparto";

const PUNTOS: Imanes = [1100, 600, 300];
const LISTA: Imanes = [100, 300, 600];

describe("posición desde el divisor", () => {
  it("en los puntos el gráfico gana hacia la derecha: uno a uno entre imanes y quieto fuera", () => {
    expect([1100, 850, 600, 450, 300].map((x) => tDesdeX(PUNTOS, x))).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(tDesdeX(PUNTOS, 1400)).toBe(0);
    expect(tDesdeX(PUNTOS, -50)).toBe(2);
  });
  it("en la lista el gráfico gana hacia la izquierda", () => {
    expect([100, 200, 300, 450, 600].map((x) => tDesdeX(LISTA, x))).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(tDesdeX(LISTA, 0)).toBe(0);
  });
  it("xDesdeT es lo inverso", () => {
    for (const t of [0, 0.3, 1, 1.7, 2]) expect(tDesdeX(PUNTOS, xDesdeT(PUNTOS, t))).toBeCloseTo(t, 9);
  });
  it("imán más cercano y valor accesible", () => {
    expect([0.49, 0.51, 1.49, 1.51].map(repartoMasCercano)).toEqual(["grafico", "ambos", "ambos", "tabla"]);
    expect([0, 1, 2].map(valorDelDivisor)).toEqual([0, 50, 100]);
  });
});

describe("reparto inicial y visto", () => {
  it("arranca en Gráfico si en Ambos al gráfico le quedarían menos de 190 u (200 en media lámina)", () => {
    expect(repartoInicial(189, 1136, 1)).toBe("grafico");
    expect(repartoInicial(190, 1136, 1)).toBe("ambos");
    expect(repartoInicial(199, 548, 1)).toBe("grafico");
    expect(repartoInicial(200, 548, 1)).toBe("ambos");
    // En la celda real: con letra de 13 px, una unidad mide 0.65 px.
    expect(repartoInicial(123, 700, 0.65)).toBe("grafico");
    expect(repartoInicial(124, 800, 0.65)).toBe("ambos");
  });
  it("Ambos donde no caben los dos se ve como Gráfico y el control lo dice", () => {
    expect(repartoVisto("ambos", "grafico")).toBe("grafico");
    expect(repartoVisto("tabla", "grafico")).toBe("tabla");
    expect(repartoVisto(null, "ambos")).toBe("ambos");
    expect(avisoDelReparto("ambos", "grafico")).toBe("En este ancho no caben los dos.");
    expect(avisoDelReparto("tabla", "tabla")).toBeNull();
  });
});

describe("dónde no se ofrece", () => {
  it("lo dice con su causa", () => {
    expect(motivoSinReparto("puntos", "barras")).toBeNull();
    expect(motivoSinReparto("lista", "cifra", ["Hombre", "Mujer"])).toBeNull();
    expect(motivoSinReparto("lista", "cifra", ["Lima Metropolitana y Lima provincias", "Callao"])).toBe("Los nombres de los grupos ocupan ese ancho.");
    expect(motivoSinReparto("lista", "cifra", ["a", "b", "c", "d", "e", "f", "g"])).toBe("Los nombres de los grupos ocupan ese ancho.");
    expect(motivoSinReparto("calor", "barras")).toBe("Las cifras ya están en sus celdas.");
    expect(motivoSinReparto("calorGirado", "barras")).toBe("Las cifras ya están en sus celdas.");
    expect(motivoSinReparto("apiladas", "escala")).toBe("Las cifras ya están en sus celdas.");
    expect(motivoSinReparto("paneles", "mapa")).toBe("El mapa no tiene tabla propia.");
    expect(motivoSinReparto("superpuestas", "radar")).toBe("El tamaño del radar depende del alto, no del ancho.");
    expect(motivoSinReparto("tabla", "tablaBateria")).toBe("Es solo tabla.");
    expect(motivoSinReparto(null, null)).toBe("Sin comparación no hay tabla al lado.");
    expect(motivoSinReparto("donas", "dona")).toBe("Este gráfico no tiene tabla al lado.");
  });
  it("lista: hasta 6 grupos de hasta 18 letras", () => {
    expect(listaReparte(["123456789012345678"])).toBe(true);
    expect(listaReparte(["1234567890123456789"])).toBe(false);
    expect(listaReparte([])).toBe(false);
  });
});

describe("teclas y duración del imán", () => {
  it("las flechas mueven el divisor en su sentido en pantalla; Inicio al extremo izquierdo y Fin al derecho", () => {
    expect(repartoDeLaTecla("ArrowRight", 1, PUNTOS)).toBe("grafico");
    expect(repartoDeLaTecla("ArrowLeft", 1, PUNTOS)).toBe("tabla");
    expect(repartoDeLaTecla("Home", 1, PUNTOS)).toBe("tabla");
    expect(repartoDeLaTecla("End", 1, PUNTOS)).toBe("grafico");
    expect(repartoDeLaTecla("ArrowRight", 1, LISTA)).toBe("tabla");
    expect(repartoDeLaTecla("Home", 1, LISTA)).toBe("grafico");
    expect(repartoDeLaTecla("ArrowRight", 0, PUNTOS)).toBe("grafico");
    expect(repartoDeLaTecla("Enter", 1, PUNTOS)).toBeNull();
  });
  it("520 ms por imán de distancia, con un mínimo de 45 %", () => {
    expect(duracionHastaElIman(1, 2)).toBe(520);
    expect(duracionHastaElIman(0, 2)).toBe(520);
    expect(duracionHastaElIman(1, 1.2)).toBeCloseTo(234, 6);
    expect(duracionHastaElIman(0.3, 0, 420)).toBeCloseTo(189, 6);
  });
});

describe("cada t de los puntos es una lámina completa", () => {
  // Letra de 13 px (u = 0.65), 5 columnas, "100.0 %" mide 3.9 em.
  const casos = [
    { ancho: 1066, columnas: 5 },
    { ancho: 640, columnas: 8 },
    { ancho: 420, columnas: 3 },
  ];
  for (const { ancho, columnas } of casos) {
    it(`${ancho} px, ${columnas} columnas`, () => {
      const u = 0.65;
      for (let k = 0; k <= 40; k += 1) {
        const t = k / 20;
        const g = geometriaDePuntos({ ancho, u, columnas, anchoDelRotulo: 160, emDeCifra: 3.9, t });
        // Los anchos suman la caja.
        expect(g.rotulo + g.columnaDelEje + columnas * g.columna).toBeCloseTo(ancho, 6);
        // La tabla y la leyenda nunca se leen a la vez.
        expect(Math.min(g.opacidadDeTabla, g.opacidadDeLeyenda)).toBeLessThan(0.01);
        // Ninguna cifra visible se corta.
        if (g.opacidadDeTabla > 0.01) expect(g.letraDeCifra * 3.9).toBeLessThanOrEqual(sitioDeLaCifra(g.columna, u) + 1e-6);
        // El divisor va uno a uno con t (si Ambos y Tabla caen en el mismo sitio, no hay más tabla que dar).
        if (t <= 1 || Math.abs(g.imanes[1] - g.imanes[2]) > 1) expect(tDesdeX(g.imanes, g.divisor)).toBeCloseTo(t, 6);
        expect(g.eje).toBeGreaterThanOrEqual(40 * u);
      }
      const [gr, am, ta] = [0, 1, 2].map((t) => geometriaDePuntos({ ancho, u, columnas, anchoDelRotulo: 160, emDeCifra: 3.9, t }));
      expect(gr.columna).toBe(0);
      expect(gr.opacidadDeLeyenda).toBe(1);
      expect(am.opacidadDeTabla).toBe(1);
      expect(ta.columna).toBeGreaterThanOrEqual(am.columna);
      expect(ta.letraDeCifra).toBeGreaterThanOrEqual(am.letraDeCifra);
    });
  }
});

describe("cada t de la lista es una lámina completa", () => {
  it("anchos que suman la caja, base que cambia de sitio sin verse dos veces y divisor uno a uno", () => {
    const u = 0.65;
    for (let k = 0; k <= 40; k += 1) {
      const t = k / 20;
      const g = geometriaDeLista({ ancho: 1066, u, anchoDeNombres: 70, anchoDeBases: 52, t });
      // Lo que sobra en Tabla queda después de la cifra (`resto`), no entre la tabla y la tira.
      expect(g.nombre + g.base + g.eje + g.cifra + g.resto).toBeCloseTo(1066, 6);
      expect(Math.min(g.opacidadDeBaseAlLado, g.opacidadDeBaseAbajo)).toBeLessThan(0.01);
      expect(tDesdeX(g.imanes, g.divisor)).toBeCloseTo(t, 6);
    }
  });
});

describe("cifras junto a sus puntos", () => {
  const base = { radio: 6, paso: 40, letra: 9, u: 0.65, anchoDe: () => 30, desde: -3, hasta: 800, total: null };
  it("la menor a su izquierda, la mayor a su derecha y las del medio arriba o abajo si no pisan", () => {
    const c = cifrasJuntoALosPuntos({ ...base, puntos: [{ j: 0, x: 100, desvio: 0 }, { j: 1, x: 300, desvio: 0 }, { j: 2, x: 500, desvio: 0 }] });
    const de = (j: number) => c.find((q) => q.j === j);
    expect(c).toHaveLength(3);
    expect(de(0)?.x).toBeLessThan(100);
    expect(de(2)?.x).toBeGreaterThan(500);
    expect(de(1)?.y).toBeLessThan(0);
  });
  it("ninguna cifra sobre la raya del Total, y sin alto en la fila no hay cifras", () => {
    const c = cifrasJuntoALosPuntos({ ...base, total: 300, puntos: [{ j: 0, x: 100, desvio: 0 }, { j: 1, x: 300, desvio: 0 }, { j: 2, x: 500, desvio: 0 }] });
    expect(c.map((q) => q.j).sort()).toEqual([0, 2]);
    expect(cifrasJuntoALosPuntos({ ...base, paso: 20, puntos: [{ j: 0, x: 100, desvio: 0 }] })).toEqual([]);
  });
});

it("la cifra se parte en su separador decimal para alinear la columna", () => {
  expect(partirEnElDecimal("67.8 %")).toEqual(["67", ".8 %"]);
  expect(partirEnElDecimal("3.45")).toEqual(["3", ".45"]);
  expect(partirEnElDecimal("1,283")).toEqual(["1,283", ""]);
  expect(partirEnElDecimal("12 de 22 casos")).toEqual(["12 de 22 casos", ""]);
});
