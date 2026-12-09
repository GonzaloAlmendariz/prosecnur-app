import { describe, expect, test } from "vitest";

import { archivosFaltantes, textoArchivosFaltantes, type ProjectStatus } from "./workspace";

const estado = (archivos_faltantes: unknown): ProjectStatus => ({
  has_project: true, path: "/x.pulso", name: "x", dirty: false, last_saved_at: null, archivos_faltantes,
});

describe("archivos que le faltan al proyecto abierto", () => {
  test("backend viejo, lista vacía o valores raros: no falta nada", () => {
    expect(archivosFaltantes(estado(undefined))).toEqual([]);
    expect(archivosFaltantes(estado([]))).toEqual([]);
    expect(archivosFaltantes(estado({}))).toEqual([]);
    expect(archivosFaltantes(estado(["", "NA", 3, null]))).toEqual([]);
  });

  test("se dicen por nombre y con concordancia", () => {
    expect(textoArchivosFaltantes(["datos.xlsx"])).toEqual({
      chip: "falta 1 archivo",
      detalle: "El proyecto no trae datos.xlsx. Las etapas que lo usan no van a funcionar hasta que lo vuelvas a subir.",
    });
    const tres = textoArchivosFaltantes(["a.xlsx", "b.csv", "c.sav"]);
    expect(tres.chip).toBe("faltan 3 archivos");
    expect(tres.detalle).toContain("a.xlsx, b.csv y c.sav");
    expect(tres.detalle).toContain("los vuelvas a subir");
  });
});
