import { describe, expect, it } from "vitest";
import type { LugarDelEstudio, TerritorioDelEstudio } from "../../../api/territorio";
import { normalizarTerritorioDelEstudio } from "../../../api/territorio";
import { ambitosDe, borradorDe, cambiado, conCodigoEnBorrador, conSugeridos, formaValida, nombreLegible, sugeridosPendientes } from "./modeloLugares";
import { textoLineaLugares } from "./textoLineaLugares";

const lugar: LugarDelEstudio = {
  variable: "dist", etiqueta: "Distrito", nivel: "distrito", origen: "formulario", conArea: 1, total: 2, zonas: [],
  opciones: [
    { codigo: "1", etiqueta: "Cayma", ubigeo: "040103", area: "Cayma", zona: null, estado: "con_area", sugerido: null },
    { codigo: "2", etiqueta: "Yanahuara", ubigeo: null, area: null, zona: null, estado: "sin_ubigeo", sugerido: { ubigeo: "040126", nombre: "Yanahuara" } },
  ],
};

describe("panel Lugares del estudio", () => {
  it("los sugeridos se ponen solo con el botón y solo donde falta el código", () => {
    const b = borradorDe(lugar);
    expect(sugeridosPendientes(b, lugar)).toBe(1);
    expect(cambiado(b, lugar)).toBe(false);
    const c = conSugeridos(b, lugar);
    expect(c.ubigeos).toEqual({ "1": "040103", "2": "040126" });
    expect(cambiado(c, lugar)).toBe(true);
    expect(ambitosDe(c, lugar)).toEqual([{ codigo: "1", ubigeo: "040103", zona: "" }, { codigo: "2", ubigeo: "040126", zona: "" }]);
  });
  it("valida la forma del código por nivel", () => {
    expect(formaValida("04012", "distrito")).toBe(false);
    expect(formaValida("", "distrito")).toBe(true);
    expect(formaValida("1501", "departamento")).toBe(true);
  });
  it("normaliza lo que manda R (escalares como vectores, listas de uno como objeto)", () => {
    const t = normalizarTerritorioDelEstudio({
      ok: true, base_datos: ["principal"],
      lugares: { variable: ["dist"], etiqueta: ["Distrito"], nivel: ["distrito"], origen: ["procesamiento"], con_area: [1], total: [1], zonas: "Sur",
        opciones: { codigo: ["1"], etiqueta: ["Cayma"], ubigeo: ["040103"], area: ["Cayma"], zona: ["Sur"], estado: ["con_area"], sugerido: {} } },
      desmarcadas: {}, candidatas: [],
    });
    expect(t.lugares[0].origen).toBe("procesamiento");
    expect(t.lugares[0].opciones[0]).toMatchObject({ ubigeo: "040103", sugerido: null, zona: "Sur" });
    expect(t.lugares[0].zonas).toEqual(["Sur"]);
  });
  it("la línea del pie dice cuántas opciones faltan, o que no hay lugares", () => {
    const t = (l: LugarDelEstudio[], cand = 0): TerritorioDelEstudio => ({ baseDatos: "", lugares: l, desmarcadas: [],
      candidatas: Array.from({ length: cand }, () => ({ variable: "x", etiqueta: "x", opciones: 3, nivelSugerido: "distrito" as const, coinciden: 3 })) });
    expect(textoLineaLugares(t([lugar])).texto).toBe("1 pregunta de lugar, 1 opción sin código del INEI");
    expect(textoLineaLugares(t([], 1))).toMatchObject({ texto: "Ninguna pregunta marcada como lugar", aviso: true });
    expect(textoLineaLugares(t([])).aviso).toBe(false);
  });
  it("los nombres del catálogo se leen con iniciales y el contador sigue al borrador", () => {
    expect(nombreLegible("SAN MARTIN DE PORRES")).toBe("San Martin de Porres");
    expect(nombreLegible("VILLA EL SALVADOR")).toBe("Villa El Salvador");
    expect(nombreLegible("Cayma")).toBe("Cayma");
    expect(nombreLegible(null)).toBe("");
    const b = conSugeridos(borradorDe(lugar), lugar);
    expect(conCodigoEnBorrador(b, lugar, "distrito")).toBeGreaterThanOrEqual(conCodigoEnBorrador(borradorDe(lugar), lugar, "distrito"));
  });
});
