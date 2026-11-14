import { describe, expect, it } from "vitest";
import { datosDeVersionActual, datosDeVersionAnterior } from "./versionesDeLaFuenteModel";

const fila = (extra: Partial<Parameters<typeof datosDeVersionActual>[0]> = {}) => ({
  base: { nombre: "default", data_file_name: "respuestas_10_07_26.xlsx" } as Parameters<typeof datosDeVersionActual>[0]["base"],
  fuentes: [],
  respuestas: 1283,
  columnas: 141,
  ...extra,
});

describe("datosDeVersionActual", () => {
  it("archivo, respuestas y columnas; sin fecha si el motor no la publica", () => {
    expect(datosDeVersionActual(fila()).map((d) => d.rotulo)).toEqual(["Archivo", "Respuestas", "Columnas"]);
    expect(datosDeVersionActual(fila()).find((d) => d.rotulo === "Respuestas")?.valor).toMatch(/respuestas$/);
  });

  it("no inventa lo que falta", () => {
    expect(datosDeVersionActual(fila({ base: null, respuestas: null, columnas: null }))).toEqual([]);
  });
});

describe("datosDeVersionAnterior", () => {
  it("sin copia o con copia dañada no hay versión anterior", () => {
    expect(datosDeVersionAnterior(null)).toBeNull();
    expect(datosDeVersionAnterior({ creadoEn: null, archivo: "a.xlsx", nFilas: 3, legible: false, causa: "dañada" })).toBeNull();
  });

  it("con copia legible da su archivo y sus respuestas", () => {
    const d = datosDeVersionAnterior({ creadoEn: null, archivo: "a.xlsx", nFilas: 3, legible: true, causa: null });
    expect(d?.map((x) => x.rotulo)).toEqual(["Archivo", "Respuestas"]);
  });
});
