import { describe, expect, it } from "vitest";
import { casosDeLaBase, casosDelEstado, ESTUDIO_SIN_DATOS, estudioDelIndice, resultadoDeLaFicha, textoDelCampo } from "./estudioDelPaquete";
import { rangoDeFechas } from "../features/dashboard/tablero/bloques/filasDeLaFicha";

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

describe("casos de cada estado del lector en el índice (`casos_por_estado`)", () => {
  const indice = {
    resumen: {
      casos: 1283,
      casos_por_estado: [
        { estado: "todos.json", corte: [], casos: 1283 },
        { estado: "E2_sex=1.json", corte: [{ variable: "E2_sex", codigo: "1" }], casos: 640 },
        { estado: "E2_sex=3.json", corte: [{ variable: "E2_sex", codigo: 3 }], casos: null },
        { estado: "E2_sex=1+M3_edu=2.json", corte: [{ variable: "E2_sex", codigo: "1" }, { variable: "M3_edu", codigo: "2" }], casos: 101 },
      ],
    },
  };

  it("da los casos del estado del filtro, sin importar el orden de los pares", () => {
    const e = estudioDelIndice(indice);
    expect(casosDelEstado(e, [{ variable: "E2_sex", codigo: "1" }], "b1", "b1")).toBe(640);
    expect(casosDelEstado(e, [{ variable: "M3_edu", codigo: "2" }, { variable: "E2_sex", codigo: "1" }], "b1", "b1")).toBe(101);
  });

  it("un estado que viaja sin cifra da null (no se inventa); uno que no está, o un paquete anterior, da undefined", () => {
    const e = estudioDelIndice(indice);
    expect(casosDelEstado(e, [{ variable: "E2_sex", codigo: "3" }], "b1", "b1")).toBeNull();
    expect(casosDelEstado(e, [{ variable: "E2_sex", codigo: "9" }], "b1", "b1")).toBeUndefined();
    expect(casosDelEstado(estudioDelIndice({ resumen: { casos: 1283 } }), [{ variable: "E2_sex", codigo: "1" }], "b1", "b1")).toBeUndefined();
  });

  it("con varias bases lee los casos de la base de la página", () => {
    const e = estudioDelIndice({
      resumen: {
        casos: 172,
        casos_por_estado: [
          { estado: "E2_sex=1.json", corte: [{ variable: "E2_sex", codigo: "1" }], casos: 90, casos_por_base: [{ base_datos: "b1", casos: 90 }, { base_datos: "b2", casos: null, motivo: "filtro_no_aplica" }] },
        ],
      },
    });
    expect(casosDelEstado(e, [{ variable: "E2_sex", codigo: "1" }], "b1", "b1")).toBe(90);
    expect(casosDelEstado(e, [{ variable: "E2_sex", codigo: "1" }], "b2", "b1")).toBeNull();
  });
});

describe("periodo de campo en el índice (`resumen.campo`)", () => {
  it("con la ventana declarada, la lee y la escribe como rango", () => {
    const e = estudioDelIndice({ resumen: { casos: 612, campo: { inicio: "2026-11-03", fin: ["2026-11-21"] } } });
    expect(e.campo).toEqual({ inicio: "2026-11-03", fin: "2026-11-21" });
    expect(textoDelCampo(e)).toBe("Campo: 3 al 21 de noviembre de 2026");
  });

  it("sin la clave, o sin ninguna fecha válida, no hay campo ni texto", () => {
    const sinClave = estudioDelIndice({ resumen: { casos: 612 } });
    expect("campo" in sinClave).toBe(false);
    expect(textoDelCampo(sinClave)).toBeNull();
    expect(textoDelCampo(undefined)).toBeNull();
    for (const campo of [null, "2026-11-03", { inicio: "3/11/2026", fin: "" }, { inicio: "2026-02-30", fin: null }]) {
      const e = estudioDelIndice({ resumen: { casos: 612, campo } });
      expect(textoDelCampo(e)).toBeNull();
    }
  });

  it("con una sola fecha válida, dice desde o hasta", () => {
    expect(textoDelCampo(estudioDelIndice({ resumen: { campo: { inicio: "2026-11-03" } } }))).toBe("Campo: desde el 3 de noviembre de 2026");
    expect(textoDelCampo(estudioDelIndice({ resumen: { campo: { inicio: null, fin: "2026-11-21" } } }))).toBe("Campo: hasta el 21 de noviembre de 2026");
  });

  it("el rango no repite el mes ni el año que comparten las dos fechas", () => {
    expect(rangoDeFechas("2026-11-03", "2026-11-03")).toBe("3 de noviembre de 2026");
    expect(rangoDeFechas("2026-10-28", "2026-11-21")).toBe("28 de octubre al 21 de noviembre de 2026");
    expect(rangoDeFechas("2026-12-28", "2027-01-05")).toBe("28 de diciembre de 2026 al 5 de enero de 2027");
    expect(rangoDeFechas(null, undefined)).toBeNull();
  });
});
