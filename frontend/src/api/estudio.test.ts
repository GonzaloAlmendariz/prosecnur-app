import { describe, expect, it } from "vitest";
import { normalizarCambiosDeRespuestas } from "./estudio";

describe("normalizarCambiosDeRespuestas", () => {
  it("sin `casos` no hubo reemplazo: la primera subida (`cambios: {}`) da null", () => {
    expect(normalizarCambiosDeRespuestas({})).toBeNull();
    expect(normalizarCambiosDeRespuestas({ columnas_nuevas: [] })).toBeNull();
    expect(normalizarCambiosDeRespuestas({ casos: [] })).toBeNull();
    expect(normalizarCambiosDeRespuestas(null)).toBeNull();
    expect(normalizarCambiosDeRespuestas([])).toBeNull();
  });

  it("con `casos` lee el reemplazo, con los escalares que R envía como vector de largo uno", () => {
    const cambios = normalizarCambiosDeRespuestas({
      casos: { antes: [400], despues: [421], clave: ["id"], nuevos: [21] },
      columnas_nuevas: "p9",
      codificacion_por_readaptar: [true],
    });
    expect(cambios).toEqual({
      casos: { antes: 400, despues: 421, clave: "id", se_mantienen: undefined, nuevos: 21, ya_no_vienen: undefined },
      columnas_nuevas: ["p9"],
      columnas_que_no_vienen: [],
      codificacion_por_readaptar: true,
    });
  });
});
