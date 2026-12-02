import { describe, expect, it } from "vitest";

import { normalizarDocumentoDeIndicadores } from "../../../../api/indicadores";
import { analisisCambiaron, analisisParaGuardar } from "./guardarAnalisis";
import { analisisDelDocumento, analisisNuevo } from "./modeloDeAnalisis";

const doc = normalizarDocumentoDeIndicadores({
  revision: 4,
  documento: {
    indicadores: [],
    analisis: [
      { id: "analisis_1", nombre: "Distribución nueva", tipo: "distribucion", indicador: "tec", corte: null },
      { id: "analisis_2", nombre: "Relación", tipo: "relaciones", indicadores: ["tec", "fin"] },
    ],
  },
});

describe("guardado de los análisis", () => {
  it("lo leído vuelve igual: no hay nada que guardar", () => {
    expect(analisisCambiaron(doc, analisisDelDocumento(doc.analisis))).toBe(false);
  });

  it("un análisis nuevo viaja con los de la pantalla y conserva al final los que la pantalla no lee", () => {
    const vistos = analisisDelDocumento(doc.analisis);
    const lista = [...vistos, analisisNuevo("brechas", vistos, null, doc.analisis.map((a) => String(a.id)))];
    expect(analisisCambiaron(doc, lista)).toBe(true);
    expect(analisisParaGuardar(doc, lista).map((a) => [a.id, a.tipo])).toEqual([
      ["analisis_1", "distribucion"],
      ["analisis_3", "brechas"],
      ["analisis_2", "relaciones"],
    ]);
  });
});
