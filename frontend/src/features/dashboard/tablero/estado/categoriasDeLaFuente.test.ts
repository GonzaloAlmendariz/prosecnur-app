import { describe, expect, it } from "vitest";

import type { FuenteDelTablero, VariableDeFuente } from "../modelo/tipos";
import { categoriasDeLaFuente } from "./categoriasDeLaFuente";

const v = (x: Partial<VariableDeFuente> & { variable: string }): VariableDeFuente => ({
  etiqueta: x.variable, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1, ...x,
});

describe("rótulos de categorías para las notas de los bloques", () => {
  it("toma las categorías de los filtros y, en las demás preguntas, sus opciones", () => {
    const fuente = {
      variables: [
        v({ variable: "E2_sex", categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640, menos_del_minimo: false }] }),
        v({ variable: "M3_edu", opciones: [{ codigo: "3", etiqueta: "Superior" }] }),
      ],
    } as unknown as FuenteDelTablero;
    expect(categoriasDeLaFuente(fuente)).toEqual({ E2_sex: { "1": "Hombre" }, M3_edu: { "3": "Superior" } });
    expect(categoriasDeLaFuente(null)).toBeUndefined();
  });
});
