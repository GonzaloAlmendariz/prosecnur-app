import { describe, expect, test } from "vitest";
import type { EntradaMiniatura } from "./loteMiniaturas";
import { imagenVigente, srcDelVisor } from "./imagenCacheada";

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
