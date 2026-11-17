import { describe, expect, it } from "vitest";

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import type { PiezaManzana } from "../../hojasRuta/mapa/lienzo/piezas";
import { encuadreDeZona } from "./MapaDeZona";

const pieza = (id: string, zona: string, x: number): PiezaManzana => ({
  id, ubigeo: "150101", viviendas: 10, zona, nse: 0, anillos: [[x, 0, x + 10, 0, x + 10, 10, x, 10]], caja: [x, 0, x + 10, 10], centro: [x + 5, 5],
});
const ump = (unit_id: string, role: "titular" | "reemplazo", label = unit_id): UnidadTerritorial => ({
  unit_id, label, role, titular_id: null, distrito: "LIMA", ubigeo: "150101", zona: "00100", manzana: "", rango_inicio: null, rango_fin: null, viviendas: null,
});

describe("mapa de la hoja de zona", () => {
  const manzanas = [pieza("a", "00100", 0), pieza("b", "00100", 20), pieza("c", "00100", 40), pieza("z", "00200", 400)];

  it("rotula como el PDF (número de UMP y R con el de su titular), separa los reemplazos y encuadra sólo la zona", () => {
    const v = encuadreDeZona(manzanas, [ump("b", "titular", "UMP 17"), ump("a", "titular", "UMP 3")], [ump("c", "reemplazo", "R 17")], "00100");
    expect(v?.titulares.map((t) => [t.insignia, t.pieza.id])).toEqual([["17", "b"], ["3", "a"]]);
    expect(v?.reemplazos.map((r) => [r.insignia, r.pieza.id])).toEqual([["R17", "c"]]);
    expect(v?.deLaZona.map((m) => m.id)).toEqual([]);
    // La manzana de otra zona (x = 400) queda fuera del encuadre.
    expect(v && v.caja[2]).toBeLessThan(400);
  });

  it("sin ninguna UMP en la cartografía no hay mapa (queda la trama)", () => {
    expect(encuadreDeZona(manzanas, [ump("nada", "titular")], [], "00100")).toBeNull();
  });
});
