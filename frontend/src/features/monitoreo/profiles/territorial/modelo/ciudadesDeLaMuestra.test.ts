import { describe, expect, it } from "vitest";
import type { TerritorialBlockProgress } from "../../../../../api/client";
import { CIUDADES } from "../../../../hojasRuta/mapa/territorio/ciudades";
import { cajaEnSvg, ciudadElegida, ciudadesDeLaMuestra, encuadrarMundo, OTRAS, trazoDeContorno } from "./ciudadesDeLaMuestra";

const bloque = (ubigeo: string, tipo = "titular") => ({ ubigeo, tipo_manzana: tipo, id_manzana: `${ubigeo}-${Math.random()}` }) as unknown as TerritorialBlockProgress;

describe("ciudadesDeLaMuestra", () => {
  const lima = CIUDADES.find((ciudad) => ciudad.codigo === "lima");
  const otra = CIUDADES.find((ciudad) => ciudad.codigo !== "lima");

  it("agrupa por ciudad del índice, de más a menos titulares, y deja al final los distritos sin ciudad", () => {
    if (!lima || !otra) throw new Error("índice de ciudades vacío");
    const ciudades = ciudadesDeLaMuestra([
      bloque(otra.ubigeos[0]), bloque(otra.ubigeos[0]), bloque(otra.ubigeos[0]),
      bloque(lima.ubigeos[0]), bloque(lima.ubigeos[1]), bloque(lima.ubigeos[1], "Reemplazo"),
      bloque("999999"), bloque("999999"), bloque("999999"), bloque("999999"),
    ]);
    expect(ciudades.map((ciudad) => [ciudad.codigo, ciudad.manzanas])).toEqual([[otra.codigo, 3], ["lima", 2], [OTRAS, 4]]);
    expect(ciudades[1].ubigeos).toHaveLength(2);
    expect(ciudadElegida(ciudades, null)?.codigo).toBe(otra.codigo);
    expect(ciudadElegida(ciudades, "lima")?.codigo).toBe("lima");
    expect(ciudadElegida(ciudades, "no-existe")?.codigo).toBe(otra.codigo);
  });
});

describe("encuadrarMundo", () => {
  it("llena el lienzo con margen parejo y conserva la proporción", () => {
    const encuadre = encuadrarMundo([[0, 0, 100, 50]], 1000, 600, 20);
    expect(encuadre.mundo(0, 0)).toEqual({ x: 20, y: 300 - 240 });
    expect(encuadre.mundo(100, 50)).toEqual({ x: 980, y: 300 + 240 });
    expect(cajaEnSvg([0, 0, 100, 50], encuadre)).toEqual({ x0: 20, y0: 60, x1: 980, y1: 540 });
  });

  it("dibuja los anillos planos como trazo cerrado", () => {
    const encuadre = encuadrarMundo([[0, 0, 10, 10]], 100, 100, 0);
    expect(trazoDeContorno({ anillos: [[0, 0, 10, 0, 10, 10]] }, encuadre)).toBe("M0.0 0.0L100.0 0.0L100.0 100.0Z");
  });
});
