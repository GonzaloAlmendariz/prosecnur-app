// C-02: el panel "Anexar columnas", su estado y el motivo de "Anexar" deshabilitado.
import { describe, expect, it } from "vitest";
import type { AnexarVista } from "../../../api/estudio";
import {
  ANEXAR_INICIAL,
  motivoDeAnexar,
  pasosDeAnexar,
  reducirAnexar,
  rotuloDeAnexar,
  textoDeCoincidencia,
  detalleDeColumna,
} from "./anexarColumnasModel";

const VISTA: AnexarVista = {
  archivo: "cruce.xlsx",
  claves: [{ clave: "_uuid", n_base: 1000, n_archivo: 980, n_coinciden: 950, repetidas_en_archivo: 0 }],
  columnas: [
    { nombre: "estrato", ya_en_la_base: false, n_con_dato: 950, n_valores: 4 },
    { nombre: "vacia", ya_en_la_base: false, n_con_dato: 0, n_valores: 0 },
    { nombre: "sexo", ya_en_la_base: true, n_con_dato: 990, n_valores: 2 },
  ],
};

describe("anexar columnas", () => {
  it("sin archivo, Anexar no se puede pulsar y dice por qué", () => {
    expect(motivoDeAnexar(ANEXAR_INICIAL)).toBe("Elige el archivo con las columnas.");
    expect(pasosDeAnexar(ANEXAR_INICIAL)).toEqual({ archivo: "actual", identificador: "pendiente", columnas: "pendiente" });
  });

  it("al leer el archivo propone las nuevas con datos y toma la primera clave", () => {
    const e = reducirAnexar(reducirAnexar(ANEXAR_INICIAL, { tipo: "leyendo" }), { tipo: "leido", archivoId: "f1", vista: VISTA });
    expect(e.elegidas).toEqual(["estrato"]);
    expect(e.clave).toBe("_uuid");
    expect(motivoDeAnexar(e)).toBeNull();
    expect(pasosDeAnexar(e)).toEqual({ archivo: "hecho", identificador: "hecho", columnas: "hecho" });
    expect(rotuloDeAnexar(e.elegidas.length)).toBe("Anexar 1 columna");
  });

  it("una columna que la base ya tiene no se elige; sin elegidas, el motivo lo dice", () => {
    let e = reducirAnexar(ANEXAR_INICIAL, { tipo: "leido", archivoId: "f1", vista: VISTA });
    e = reducirAnexar(e, { tipo: "alternar", nombre: "sexo" });
    expect(e.elegidas).toEqual(["estrato"]);
    e = reducirAnexar(e, { tipo: "alternar", nombre: "estrato" });
    expect(motivoDeAnexar(e)).toBe("Elige al menos una columna.");
    expect(rotuloDeAnexar(0)).toBe("Anexar");
  });

  it("sin identificador común, el motivo es la causa", () => {
    const e = reducirAnexar(ANEXAR_INICIAL, { tipo: "leido", archivoId: "f1", vista: { ...VISTA, claves: [] } });
    expect(motivoDeAnexar(e)).toBe("El archivo no comparte un identificador con la base.");
  });

  it("anexadas: vuelve al primer paso con el resultado a la vista", () => {
    const e = reducirAnexar({ ...ANEXAR_INICIAL, vista: VISTA, ocupado: "anexando" }, { tipo: "anexadas", texto: "listo" });
    expect(e.vista).toBeNull();
    expect(e.mensaje).toEqual({ ok: true, texto: "listo" });
  });

  it("textos de la coincidencia y de cada columna", () => {
    expect(textoDeCoincidencia(VISTA.claves[0])).toBe("Coinciden 950 de 1,000 casos de la base.");
    expect(textoDeCoincidencia({ ...VISTA.claves[0], repetidas_en_archivo: 2 })).toContain("2 identificadores repetidos en el archivo");
    expect(detalleDeColumna(VISTA.columnas[1])).toBe("Sin datos");
    expect(detalleDeColumna(VISTA.columnas[2])).toBe("La base ya la tiene");
  });
});
