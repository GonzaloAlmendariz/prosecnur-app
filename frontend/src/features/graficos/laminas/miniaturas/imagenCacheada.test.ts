import { describe, expect, test } from "vitest";
import type { EntradaMiniatura } from "./loteMiniaturas";
import type { PreviewForma } from "../../../../api/graficos";
import { dibujoEnCurso, formasDeLaImagen, formasVigentes, imagenVigente, srcDelVisor } from "./imagenCacheada";

const entrada = (e: Partial<EntradaMiniatura> = {}): EntradaMiniatura => ({
  estado: "ok", clave: "k1", src: "mini.png", imagen: "grande.png", anterior: null, error: null, ...e,
});

describe("imagenVigente", () => {
  test("la imagen completa del lote cuando la clave es la vigente", () => {
    expect(imagenVigente(entrada(), "k1")).toBe("grande.png");
  });

  test("una lámina editada después del dibujo no muestra la imagen vieja", () => {
    expect(imagenVigente(entrada(), "k2")).toBeNull();
  });

  test("pendiente, error, sin datos, retirado o sin imagen: queda la maqueta", () => {
    expect(imagenVigente(entrada({ estado: "pendiente" }), "k1")).toBeNull();
    expect(imagenVigente(entrada({ estado: "error" }), "k1")).toBeNull();
    expect(imagenVigente(entrada({ estado: "sin_datos" }), "k1")).toBeNull();
    expect(imagenVigente(entrada({ retirado: true }), "k1")).toBeNull();
    expect(imagenVigente(entrada({ imagen: null }), "k1")).toBeNull();
    expect(imagenVigente(undefined, "k1")).toBeNull();
    expect(imagenVigente(entrada(), null)).toBeNull();
  });
});

describe("srcDelVisor", () => {
  test("sin Previsualizar abre en la lámina cacheada", () => {
    expect(srcDelVisor({ srcPreview: null, verComoQueda: false, falta: null, cacheada: "grande.png" })).toBe("grande.png");
  });

  test("sin caché queda la maqueta", () => {
    expect(srcDelVisor({ srcPreview: null, verComoQueda: false, falta: null, cacheada: null })).toBeNull();
  });

  test("con un dato pendiente manda la maqueta aunque haya caché", () => {
    expect(srcDelVisor({ srcPreview: null, verComoQueda: false, falta: "Falta la pregunta", cacheada: "grande.png" })).toBeNull();
  });

  test("la vista previa del motor manda sobre la caché", () => {
    expect(srcDelVisor({ srcPreview: "motor.png", verComoQueda: true, falta: null, cacheada: "grande.png" })).toBe("motor.png");
  });
});

// H5 de la re-QA del formato (2026-12-03): al cambiar de formato el lienzo quedaba en la maqueta sin decir que la lámina
// se redibujaba. La maqueta lo dice mientras la miniatura de la clave vigente está pendiente.
describe("dibujoEnCurso", () => {
  test("pendiente con la clave vigente: se está dibujando", () => {
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), "k1")).toBe(true);
  });
  test("lista, con error, de otra clave o sin entrada: no", () => {
    expect(dibujoEnCurso(entrada(), "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "error" }), "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), "k2")).toBe(false);
    expect(dibujoEnCurso(undefined, "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), null)).toBe(false);
  });
});

const forma = (nombre: string, y: number): PreviewForma => ({
  nombre, rol: "grafico", x: 0.5, y, w: 12.5, h: 5, ptMin: null, ptMax: null, lineas: null, recortado: null, grupo: null, ptEstandar: null,
});

describe("formasDeLaImagen", () => {
  const lote = [forma("lote", 1.9)];
  const previa = [forma("previa", 1.4)];
  const base = { imagenPreview: "previa.png", formasPreview: previa, imagenLote: "lote.png", formasLote: lote, parte: 1 };

  test("sobre la imagen del lote, sin vista previa, los marcos usan las formas del lote", () => {
    expect(formasDeLaImagen({ ...base, src: "lote.png", imagenPreview: null, formasPreview: null })).toBe(lote);
  });

  test("sobre la imagen de la vista previa, las formas de la vista previa", () => {
    expect(formasDeLaImagen({ ...base, src: "previa.png" })).toBe(previa);
  });

  test("las formas del lote son de la primera parte: en otra parte no se usan", () => {
    expect(formasDeLaImagen({ ...base, src: "lote.png", parte: 2 })).toBeNull();
  });

  test("sin imagen (maqueta) no hay formas", () => {
    expect(formasDeLaImagen({ ...base, src: null })).toBeNull();
  });
});

describe("formasVigentes", () => {
  test("las formas del lote sólo con la clave vigente", () => {
    const f = [forma("lote", 1.9)];
    expect(formasVigentes(entrada({ formas: f }), "k1")).toBe(f);
    expect(formasVigentes(entrada({ formas: f }), "k2")).toBeNull();
    expect(formasVigentes(entrada({ formas: [] }), "k1")).toBeNull();
  });
});
