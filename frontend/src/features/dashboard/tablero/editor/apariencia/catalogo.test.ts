import { describe, expect, it } from "vitest";
import {
  conFormato,
  conPaleta,
  FORMATO_DE_LA_CASA,
  formatosDisponibles,
  formatosPorGrupo,
  ID_DE_LA_CASA,
  idDelFormatoVigente,
  idDeLaPaletaVigente,
  paletasDisponibles,
  type FormatoDeTablero,
} from "./catalogo";

const informe: FormatoDeTablero = { id: "informe", nombre: "Informe", descripcion: "", grupo: "Informe", paleta: "sobria", muestra: [] };
const sala: FormatoDeTablero = { id: "sala", nombre: "Sala", descripcion: "", grupo: "Presentación", modo: "oscuro", muestra: [] };

describe("catálogo de apariencia", () => {
  it("pone el formato de la casa primero y una sola vez", () => {
    expect(formatosDisponibles([]).map((f) => f.id)).toEqual([ID_DE_LA_CASA]);
    expect(formatosDisponibles([sala, { ...FORMATO_DE_LA_CASA, nombre: "Otra casa" }, informe]).map((f) => f.id)).toEqual(["casa", "sala", "informe"]);
    expect(paletasDisponibles([]).map((p) => p.id)).toEqual(["casa"]);
  });

  it("agrupa por familia en el orden de aparición", () => {
    const g = formatosPorGrupo(formatosDisponibles([sala, informe, { ...sala, id: "sala2" }]));
    expect(g.map((x) => [x.grupo, x.formatos.map((f) => f.id)])).toEqual([
      ["De la casa", ["casa"]],
      ["Presentación", ["sala", "sala2"]],
      ["Informe", ["informe"]],
    ]);
  });

  it("aplicar un formato fija su modo y su paleta y conserva lo demás", () => {
    expect(conFormato({ modo: "claro", animacion_comparar: "fundido" }, sala)).toEqual({ modo: "oscuro", animacion_comparar: "fundido", formato: "sala" });
    expect(conFormato({ modo: "oscuro" }, informe)).toEqual({ modo: "oscuro", formato: "informe", paleta: "sobria" });
  });

  it("el de la casa borra la clave en vez de escribirla", () => {
    expect(conFormato({ formato: "sala", modo: "oscuro" }, FORMATO_DE_LA_CASA)).toEqual({ modo: "oscuro" });
    expect(conPaleta({ paleta: "sobria" }, ID_DE_LA_CASA)).toEqual({});
    expect(conPaleta({}, "sobria")).toEqual({ paleta: "sobria" });
  });

  it("un id que el catálogo no conoce se lee como la casa", () => {
    const formatos = formatosDisponibles([sala]);
    expect(idDelFormatoVigente({ formato: "sala" }, formatos)).toBe("sala");
    expect(idDelFormatoVigente({ formato: "retirado" }, formatos)).toBe("casa");
    expect(idDeLaPaletaVigente({ paleta: "x" }, paletasDisponibles([]))).toBe("casa");
  });
});
