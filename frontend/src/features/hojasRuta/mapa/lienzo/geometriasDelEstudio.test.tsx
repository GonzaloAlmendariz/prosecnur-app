import { describe, expect, it } from "vitest";
import { textoDeAvance } from "./AvanceDeMapas";
import { piezaDePunto, siguienteDistrito } from "./useGeometriasDelEstudio";

describe("mapas de los distritos del estudio (10-F2)", () => {
  const distritos = ["150101", "150103", "150132"];
  it("primero el distrito que se mira, luego los demás en su orden", () => {
    expect(siguienteDistrito(distritos, new Set(), "150132")).toBe("150132");
    expect(siguienteDistrito(distritos, new Set(["150132"]), "150132")).toBe("150101");
    expect(siguienteDistrito(distritos, new Set(), "999999")).toBe("150101");
    expect(siguienteDistrito(distritos, new Set(distritos), null)).toBeNull();
  });
  it("cuenta los listos y nombra los que fallaron", () => {
    expect(textoDeAvance(8, 3, [])).toBe("3 de 8 distritos listos");
    expect(textoDeAvance(8, 7, ["Ate"])).toBe("Sin mapa de manzanas: Ate");
    expect(textoDeAvance(8, 3, ["Ate", "Comas", "Rímac", "Lince", "Breña"])).toBe("Sin mapa de manzanas: Ate, Comas, Rímac y 2 más");
    expect(textoDeAvance(8, 8, [])).toBeNull();
  });
  it("una titular pendiente es un punto sin contorno", () => {
    expect(piezaDePunto({ id: "150101001000050", ubigeo: "150101", x: 10, y: -20 })).toMatchObject({ anillos: [], centro: [10, -20], caja: [10, -20, 10, -20] });
  });
});
