import { describe, expect, it } from "vitest";
import { conFormato, conPaleta, FORMATOS_DE_TABLERO, formatosPorGrupo, formatoVigente, paletaSigueAlFormato, paletaVigente } from "./catalogo";

describe("catálogo de apariencia en el editor", () => {
  it("agrupa por familia con su rótulo, la casa primero", () => {
    const g = formatosPorGrupo(FORMATOS_DE_TABLERO);
    expect(g[0]).toMatchObject({ grupo: "De la casa" });
    expect(g.map((x) => x.grupo)).toEqual(["De la casa", "Informe", "Presentación"]);
    expect(g.flatMap((x) => x.formatos).length).toBe(FORMATOS_DE_TABLERO.length);
  });

  it("sin paleta elegida, la vigente es la del formato", () => {
    const t = conFormato({}, "informe");
    expect(formatoVigente(t).id).toBe("informe");
    expect(paletaVigente(t).id).toBe("acredita");
    expect(paletaSigueAlFormato(t)).toBe(true);
  });

  it("elegir la paleta que trae el formato no la fija; otra sí", () => {
    const t = conFormato({}, "informe");
    expect(conPaleta(t, "acredita")).toEqual({ formato: "informe" });
    const otra = conPaleta(t, "tierra");
    expect(otra).toEqual({ formato: "informe", paleta: "tierra" });
    expect(paletaSigueAlFormato(otra)).toBe(false);
    // Volver a la del formato borra la elección y un formato nuevo trae la suya.
    expect(paletaVigente(conFormato(conPaleta(otra, "acredita"), "ejecutivo")).id).toBe("oceano");
  });

  it("un id desconocido se lee como la casa", () => {
    expect(formatoVigente({ formato: "retirado" }).id).toBe("pulso");
  });
});
