import { describe, expect, it } from "vitest";
import { parteDeInforme, publicosDelInforme, reglaEnPalabras, textoVentana } from "./modeloInforme";

describe("pestaña Informe", () => {
  it("dice la regla de diferencias vigente; sin prueba no nombra un nivel", () => {
    const base = { conglomerado: "", alfa: 0.05, umbral_puntos: 10, base_minima: 50 } as const;
    expect(reglaEnPalabras({ ...base, prueba: "umbral" })).toBe("Sin prueba, diferencia de al menos 10 puntos, 50 casos o más por grupo");
    expect(reglaEnPalabras({ ...base, prueba: "z", umbral_puntos: 0 })).toBe("Prueba z, p < 0.05, sin diferencia mínima, 50 casos o más por grupo");
    // Mata: redondear un umbral con decimales.
    expect(reglaEnPalabras({ ...base, prueba: "umbral", umbral_puntos: 7.5 })).toContain("7.5 puntos");
  });

  it("abre la parte del foco y, sin foco, lo que se compara", () => {
    expect(parteDeInforme(null)).toBe("compara");
    expect(parteDeInforme("ficha")).toBe("ficha");
    expect(parteDeInforme("estilo-cliente")).toBe("estilo-cliente");
    expect(parteDeInforme("x")).toBe("compara");
  });

  // Mata: un enlace guardado a una regla (`pestana=reglas&foco=otros`) que aterriza en otra parte.
  it("los focos de la pestaña Reglas de antes abren Reglas", () => {
    for (const f of ["otros", "casos", "base", "redondeo", "calculos"]) expect(parteDeInforme(f)).toBe("reglas");
  });

  it("con varias bases cada base es un público; con una, se parte por una variable", () => {
    const varias = publicosDelInforme(["estudiantes", "docentes"], false);
    expect(varias.rotulo).toBe("2 bases");
    expect(varias.nombres).toEqual(["estudiantes", "docentes"]);
    expect(publicosDelInforme(["estudiantes", "docentes"], true).texto).toContain("su propio informe");
    const una = publicosDelInforme(["datos"], false);
    expect(una.rotulo).toBe("Una base");
    expect(una.nombres).toEqual([]);
  });

  it("la ventana de campo se dice con fechas completas", () => {
    expect(textoVentana("2026-11-03", "2026-11-21")).toBe("Del 3 de noviembre de 2026 al 21 de noviembre de 2026");
    expect(textoVentana("2026-11-03", "")).toBe("Desde el 3 de noviembre de 2026");
    expect(textoVentana("", "")).toBe("");
  });
});
