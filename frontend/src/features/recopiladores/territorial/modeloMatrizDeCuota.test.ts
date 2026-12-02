import { describe, expect, test } from "vitest";

import type { DimensionCuota } from "../../../api/cuotasDimensiones";
import type { CuotaDeCelda, FichaDeCuotas } from "../../../api/materialTerritorial";
import { dimensionesComunes, dimensionesDeConteo, fichasDeUnidad, hojaDeConteo, matrizDeCuota } from "./modeloMatrizDeCuota";

const dim = (clave: string, etiqueta: string, niveles: [string, string][]): DimensionCuota => ({
  clave, etiqueta, tipo: "categorica", reparto: "igual", niveles: niveles.map(([codigo, e]) => ({ codigo, etiqueta: e })),
});
const SEXO = dim("sexo", "Sexo", [["hombre", "Hombre"], ["mujer", "Mujer"]]);
const COND = dim("condicion", "Condición de estudio", [["cursa", "Cursa estudios superiores"], ["no_cursa", "No cursa estudios superiores"]]);
const LUGAR = dim("lugar", "Lugar de nacimiento", [["urbano", "Urbano"], ["periurbano", "Periurbano"]]);
const q = (celda: Record<string, string>, n: number): CuotaDeCelda => ({ sexo: "", rango_id: "", rango_edad: "", n, celda, rotulo: "" });

describe("matrizDeCuota", () => {
  test("dos dimensiones: la primera en filas, la segunda en columnas, con totales", () => {
    const m = matrizDeCuota({
      dimensiones: [SEXO, COND],
      cuotas: [q({ sexo: "hombre", condicion: "cursa" }, 50), q({ sexo: "hombre", condicion: "no_cursa" }, 40), q({ sexo: "mujer", condicion: "cursa" }, 30), q({ sexo: "mujer", condicion: "no_cursa" }, 20)],
    });
    expect(m.dimensionFilas).toBe("Sexo");
    expect(m.columnas.map((c) => c.partes)).toEqual([["Cursa estudios superiores"], ["No cursa estudios superiores"]]);
    expect(m.grupos).toEqual([]);
    expect(m.filas.map((f) => [f.rotulo, f.celdas, f.total])).toEqual([["Hombre", [50, 40], 90], ["Mujer", [30, 20], 50]]);
    expect(m.totalesColumna).toEqual([80, 60]);
    expect(m.total).toBe(140);
  });

  test("tres dimensiones: la segunda agrupa columnas y la tercera va debajo", () => {
    const cuotas = ["hombre", "mujer"].flatMap((s) => ["cursa", "no_cursa"].flatMap((c) => [q({ sexo: s, condicion: c, lugar: "urbano" }, 38), q({ sexo: s, condicion: c, lugar: "periurbano" }, 12)]));
    const m = matrizDeCuota({ dimensiones: [SEXO, COND, LUGAR], cuotas });
    expect(m.columnas).toHaveLength(4);
    expect(m.grupos).toEqual([{ rotulo: "Cursa estudios superiores", span: 2 }, { rotulo: "No cursa estudios superiores", span: 2 }]);
    expect(m.columnas[1].partes).toEqual(["Cursa estudios superiores", "Periurbano"]);
    expect(m.filas.map((f) => f.total)).toEqual([100, 100]);
    expect(m.total).toBe(200);
  });

  test("una celda que no rige en una fila queda en null, no en cero", () => {
    const m = matrizDeCuota({ dimensiones: [SEXO, COND], cuotas: [q({ sexo: "hombre", condicion: "cursa" }, 5), q({ sexo: "mujer", condicion: "no_cursa" }, 7)] });
    expect(m.filas.map((f) => f.celdas)).toEqual([[5, null], [null, 7]]);
  });

  test("una cuota sin valor en la dimensión de filas va a una fila \"Sin dato\" y cuenta en el total", () => {
    const m = matrizDeCuota({ dimensiones: [SEXO, COND], cuotas: [q({ sexo: "hombre", condicion: "cursa" }, 5), q({ condicion: "cursa" }, 3)] });
    expect(m.filas.map((f) => [f.rotulo, f.total])).toEqual([["Hombre", 5], ["Sin dato", 3]]);
    expect(m.total).toBe(8);
  });

  test("sin celdas declaradas: una fila por cuota con su rótulo", () => {
    const m = matrizDeCuota({ dimensiones: [], cuotas: [{ ...q({}, 10), rotulo: "Hombre, 18 a 25" }, { ...q({}, 12), rotulo: "Mujer, 18 a 25" }] });
    expect(m.filas.map((f) => [f.rotulo, f.total])).toEqual([["Hombre, 18 a 25", 10], ["Mujer, 18 a 25", 12]]);
    expect(m.total).toBe(22);
  });
});

describe("fichasDeUnidad", () => {
  const ficha = (unit_id: string, sede: string | null, zona: string): FichaDeCuotas => ({
    unit_id, ump: 1, label: unit_id, n: 8, rango_inicio: 1, rango_fin: 8, sede, zona_o_area: zona, zona_o_area_nombre: zona,
    estrato_rotulo: "", area_asignada: [], tope_por_punto: null, cuotas: [],
  });
  const fichas = [ficha("F1", null, "150110"), ficha("F2", null, "150128"), ficha("F3", "cusco", "080101"), ficha("F4", "cusco", "periurbano")];

  test("una zona toma sus fichas por zona y una sede, todas las de la sede", () => {
    expect(fichasDeUnidad({ id_zona: "150110", tipo_unidad: "zona" }, fichas).map((f) => f.unit_id)).toEqual(["F1"]);
    expect(fichasDeUnidad({ id_zona: "cusco", tipo_unidad: "sede" }, fichas).map((f) => f.unit_id)).toEqual(["F3", "F4"]);
  });

  test("una zona con el mismo código que la zona de una sede no se lleva sus fichas", () => {
    expect(fichasDeUnidad({ id_zona: "080101", tipo_unidad: "zona" }, fichas)).toEqual([]);
  });
});

describe("hoja de conteo por zona (etapa 10)", () => {
  const EDAD = dim("edad", "Edad", [["18a29", "18 a 29"], ["30a44", "30 a 44"]]);
  const zona = {
    dimensiones: [SEXO, EDAD],
    cuotas: [q({ sexo: "hombre", edad: "18a29" }, 5), q({ sexo: "hombre", edad: "30a44" }, 6), q({ sexo: "mujer", edad: "18a29" }, 4), q({ sexo: "mujer", edad: "30a44" }, 3)],
  };

  test("por defecto va en columnas la primera declarada, como el PDF sin dim_columnas", () => {
    const h = hojaDeConteo(zona);
    expect(h.enColumnas?.etiqueta).toBe("Sexo");
    expect(h.columnas.map((c) => c.rotulo)).toEqual(["Hombre", "Mujer"]);
    expect(h.filas.map((f) => [f.rotulo, f.cuotas])).toEqual([["18 a 29", [5, 4]], ["30 a 44", [6, 3]]]);
    expect(h.total).toBe(18);
  });

  test("con Edad en columnas, el sexo pasa a filas y cada celda conserva su cuota", () => {
    const h = hojaDeConteo(zona, "edad");
    expect(h.columnas.map((c) => c.rotulo)).toEqual(["18 a 29", "30 a 44"]);
    expect(h.filas.map((f) => [f.rotulo, f.cuotas])).toEqual([["Hombre", [5, 6]], ["Mujer", [4, 3]]]);
  });

  test("las opciones de En columnas son las dimensiones reales de la cuota, nunca fijas", () => {
    expect(dimensionesDeConteo({ dimensiones: [SEXO, COND], cuotas: [q({ sexo: "hombre", condicion: "cursa" }, 1)] }).map((d) => d.etiqueta)).toEqual(["Sexo", "Condición de estudio"]);
  });

  test("con una sola dimensión, sus niveles van en filas y una columna Total", () => {
    const h = hojaDeConteo({ dimensiones: [SEXO], cuotas: [q({ sexo: "hombre" }, 7), q({ sexo: "mujer" }, 8)] }, "sexo");
    expect(h.enColumnas).toBeNull();
    expect(h.columnas).toEqual([{ clave: "total", rotulo: "Total" }]);
    expect(h.filas.map((f) => [f.rotulo, f.cuotas])).toEqual([["Hombre", [7]], ["Mujer", [8]]]);
  });

  test("una celda que no rige queda en null y el PDF de todas sólo acepta dimensiones comunes", () => {
    const h = hojaDeConteo({ dimensiones: [SEXO, EDAD], cuotas: [q({ sexo: "hombre", edad: "18a29" }, 2), q({ sexo: "mujer", edad: "30a44" }, 1)] });
    expect(h.filas.map((f) => f.cuotas)).toEqual([[2, null], [null, 1]]);
    expect(dimensionesComunes([zona, { dimensiones: [SEXO, COND], cuotas: [q({ sexo: "hombre", condicion: "cursa" }, 1)] }])).toEqual(["sexo"]);
  });
});
