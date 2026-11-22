import { describe, expect, it } from "vitest";
import { casosDeLaBase, ESTUDIO_SIN_DATOS, estudioDelIndice, resultadoDeLaFicha } from "./estudioDelPaquete";

describe("ficha y casos del estudio en el índice del paquete", () => {
  it("un paquete anterior, sin los campos, se lee como sin ficha ni casos", () => {
    expect(estudioDelIndice({ schema: "paquete/v1", resumen: { paginas: 1 } })).toEqual(ESTUDIO_SIN_DATOS);
    expect(estudioDelIndice(null)).toEqual(ESTUDIO_SIN_DATOS);
    expect(estudioDelIndice({ ficha: 3, resumen: { casos: "mil" } })).toEqual(ESTUDIO_SIN_DATOS);
  });

  it("una base: la ficha y los casos de la predeterminada", () => {
    const e = estudioDelIndice({ ficha: "ficha.json", resumen: { casos: 1283, casos_por_base: null } });
    expect(e).toEqual({ ficha: "ficha.json", casos: 1283, casosPorBase: {} });
    expect(casosDeLaBase(e, "b1", "b1")).toBe(1283);
  });

  it("varias bases: los casos de cada una por su código, y ficha null si no viaja", () => {
    const e = estudioDelIndice({
      ficha: null,
      resumen: { casos: [172], casos_por_base: [{ base_datos: "b1", casos: 172 }, { base_datos: ["b2"], casos: [52] }, { base_datos: "b3", casos: null }] },
    });
    expect(e).toEqual({ ficha: null, casos: 172, casosPorBase: { b1: 172, b2: 52 } });
    expect(casosDeLaBase(e, "b2", "b1")).toBe(52);
    expect(casosDeLaBase(e, "b3", "b1")).toBeNull();
    expect(casosDeLaBase(undefined, "b1", "b1")).toBeNull();
  });

  it("ficha.json: el resultado del bloque Ficha técnica, con las fichas por base", () => {
    const r = resultadoDeLaFicha({
      resultado: {
        medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta",
        proporciones_suman_uno: null, base: 172, avisos: [], celdas: [],
        ficha: { casos: 172, base: "b1", base_datos: "b1", rotulo_base: "Estudiantes", ponderado: false, faltan: ["tipo"],
          bases: [{ casos: 172, base: "b1" }, { casos: 52, base: "b2", rotulo_base: "Docentes" }] },
      },
    });
    expect(r?.ficha?.casos).toBe(172);
    expect(r?.ficha?.bases?.map((b) => b.casos)).toEqual([172, 52]);
    expect(() => resultadoDeLaFicha("x")).toThrow();
  });
});
