/**
 * "Tabla" se ve siempre distinto de "Ambos" (pendiente de los recorridos): con 3 o 4 grupos los imanes de los puntos
 * casi coincidían y la tabla apenas crecía. En Tabla el gráfico queda a lo sumo en la mitad de su ancho en Ambos (o en
 * la tira del prototipo con muchas columnas), y la lista en Tabla no deja un hueco entre los nombres y la tira.
 */
import { describe, expect, it } from "vitest";
import { geometriaDeLista, geometriaDePuntos } from "./geometriaDelReparto";
import { minimoDelGrafico, tDesdeX } from "./reparto";

const u = 0.65;

describe("puntos: Tabla distinto de Ambos", () => {
  for (const ancho of [1380, 1066, 640, 470]) {
    for (const columnas of [3, 4, 5, 8]) {
      it(`${ancho} px, ${columnas} columnas`, () => {
        const [am, ta] = [1, 2].map((t) => geometriaDePuntos({ ancho, u, columnas, anchoDelRotulo: 160, emDeCifra: 3.9, t }));
        expect(ta.rotulo + ta.columnaDelEje + columnas * ta.columna).toBeCloseTo(ancho, 6);
        // Donde Ambos se ve (el gráfico llega a su mínimo; si no, Ambos se ve como Gráfico), Tabla es otra lámina: el
        // gráfico pierde al menos la mitad de su ancho y cada columna gana al menos 20 u.
        if (am.graficoEnAmbos < minimoDelGrafico(ancho, u)) return;
        expect(ta.eje).toBeLessThanOrEqual(am.eje * 0.5 + 1e-6);
        expect(ta.columna - am.columna).toBeGreaterThanOrEqual(20 * u - 1e-6);
        for (let k = 0; k <= 40; k++) {
          const g = geometriaDePuntos({ ancho, u, columnas, anchoDelRotulo: 160, emDeCifra: 3.9, t: k / 20 });
          expect(tDesdeX(g.imanes, g.divisor)).toBeCloseTo(k / 20, 6);
        }
      });
    }
  }
});

describe("lista en Tabla: la tira va junto a la tabla", () => {
  it("en una caja ancha, entre la base y la tira queda solo su aire; lo que sobra va al final", () => {
    const g = geometriaDeLista({ ancho: 1380, u, anchoDeNombres: 70, anchoDeBases: 52, t: 2 });
    // Nombre con su letra crecida, su aire, la base y el aire hasta la tira.
    expect(g.nombre + g.base).toBeLessThanOrEqual(70 * 1.15 + 18 * u + 52 + 8 * u + 18 * u + 1e-6);
    expect(g.corrimientoDeBase).toBeLessThan(1);
    expect(g.nombre + g.base + g.eje + g.cifra).toBeLessThanOrEqual(1380 + 1e-6);
  });
  it("Tabla sigue siendo una tira y Ambos una barra larga", () => {
    const [am, ta] = [1, 2].map((t) => geometriaDeLista({ ancho: 1380, u, anchoDeNombres: 70, anchoDeBases: 52, t }));
    expect(ta.eje).toBeLessThan(am.eje * 0.5);
  });
  it("cada t es una lámina completa y el divisor va uno a uno", () => {
    for (let k = 0; k <= 40; k++) {
      const g = geometriaDeLista({ ancho: 1380, u, anchoDeNombres: 70, anchoDeBases: 52, t: k / 20 });
      expect(g.nombre + g.base + g.eje + g.cifra).toBeLessThanOrEqual(1380 + 1e-6);
      expect(tDesdeX(g.imanes, g.divisor)).toBeCloseTo(k / 20, 6);
    }
  });
});
