/** El territorio de los mapas sin uno guardado: la pregunta de lugar del estudio, con la misma regla que el motor. */
import { describe, expect, it } from "vitest";
import type { LugarDelEstudio, OpcionDeLugar } from "../../../../api/territorio";
import { territorioDeLugares } from "./territorioDelEstudio";

const opcion = (codigo: string, ubigeo: string | null): OpcionDeLugar => ({ codigo, etiqueta: `Lugar ${codigo}`, ubigeo, area: null, zona: null, estado: ubigeo ? "con_area" : "sin_ubigeo", sugerido: null });
const lugar = (variable: string, opciones: OpcionDeLugar[]): LugarDelEstudio => ({ variable, etiqueta: variable, nivel: "departamento", origen: "formulario", opciones, conArea: 0, total: opciones.length, zonas: [] });

describe("territorioDeLugares", () => {
  it("una sola pregunta de lugar con ubigeos da el territorio, con las opciones que tienen código", () => {
    expect(territorioDeLugares({ lugares: [lugar("region", [opcion("1", "15"), opcion("2", null), opcion("3", "04")])] })).toEqual({
      variable: "region",
      nivel: "departamento",
      ambitos: [{ codigo: "1", ubigeo: "15" }, { codigo: "3", ubigeo: "04" }],
    });
  });
  it("sin preguntas, con dos o con una sin ningún ubigeo, no hay territorio", () => {
    expect(territorioDeLugares({ lugares: [] })).toBeNull();
    expect(territorioDeLugares(null)).toBeNull();
    expect(territorioDeLugares({ lugares: [lugar("a", [opcion("1", "15")]), lugar("b", [opcion("1", "04")])] })).toBeNull();
    expect(territorioDeLugares({ lugares: [lugar("a", [opcion("1", null)])] })).toBeNull();
  });
  it("una pregunta sin ubigeos no le quita el lugar a la única que los tiene", () => {
    expect(territorioDeLugares({ lugares: [lugar("a", [opcion("1", null)]), lugar("b", [opcion("1", "04")])] })?.variable).toBe("b");
  });
});

describe("territorioDeLugares con las columnas de la base", () => {
  it("una pregunta de lugar que la base no trae no cuenta: queda la única que sí está", () => {
    const estudio = { lugares: [lugar("a", [opcion("1", "15")]), lugar("b", [opcion("1", "04")])] };
    expect(territorioDeLugares(estudio, new Set(["b", "otra"]))?.variable).toBe("b");
    expect(territorioDeLugares(estudio, new Set(["otra"]))).toBeNull();
  });
});
