import { describe, expect, it } from "vitest";

import { textoChip } from "../../../../components/TabHeading";
import { FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { basePredeterminada } from "../modelo/bases";
import { chipsDeDatos } from "./chipsDeDatos";

const base = basePredeterminada(TABLERO_VIVO, FUENTE_VIVA.base);

describe("cifras de la cabecera de Datos", () => {
  it("Preguntas dice cuántas entran al tablero sobre el total, con su base", () => {
    const [incluidas] = chipsDeDatos("preguntas", TABLERO_VIVO, FUENTE_VIVA, base);
    expect(incluidas.base).toBe(String(FUENTE_VIVA.variables.length));
    expect(textoChip(incluidas)).toMatch(/^\d+\/\d+ en el tablero$/);
  });

  it("Filtros cuenta los filtros de la barra y concuerda en número", () => {
    const sin = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: [] } };
    expect(textoChip(chipsDeDatos("filtros", sin, FUENTE_VIVA, base)[0])).toBe("0 filtros en la barra");
  });

  it("Cifras y bases dice los casos de la base; Territorio no lleva cifras", () => {
    expect(textoChip(chipsDeDatos("minimo", TABLERO_VIVO, FUENTE_VIVA, base)[0])).toMatch(/casos en la base$/);
    expect(chipsDeDatos("territorio", TABLERO_VIVO, FUENTE_VIVA, base)).toEqual([]);
  });
});
