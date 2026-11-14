import { describe, expect, it } from "vitest";
import type { EntradaMiniatura } from "./loteMiniaturas";
import { dibujoDeMiniatura, rotuloEstado, vistaDeMiniatura } from "./vistaMiniatura";

const e = (over: Partial<EntradaMiniatura>): EntradaMiniatura => ({ estado: "pendiente", clave: "k", src: null, anterior: null, error: null, ...over });

describe("vistaDeMiniatura", () => {
  it("cubre los cinco estados del lote y la ausencia de lote", () => {
    expect(vistaDeMiniatura(e({ estado: "ok", src: "u" }), undefined)).toEqual({ vista: "imagen", src: "u" });
    expect(vistaDeMiniatura(e({ estado: "sin_imagen" }), undefined).vista).toBe("composicion");
    expect(vistaDeMiniatura(e({ estado: "sin_datos", src: "u" }), undefined)).toEqual({ vista: "sin_datos", src: "u" });
    expect(vistaDeMiniatura(e({ estado: "error", error: "x" }), "p").vista).toBe("error");
    expect(vistaDeMiniatura(e({}), undefined).vista).toBe("esqueleto");
    expect(vistaDeMiniatura(undefined, undefined).vista).toBe("ficha");
    expect(vistaDeMiniatura(undefined, "p")).toEqual({ vista: "imagen", src: "p" });
  });

  it("al rehacer muestra la imagen previa atenuada en vez de vaciar la caja", () => {
    expect(vistaDeMiniatura(e({ anterior: "a" }), "p")).toEqual({ vista: "actualizando", src: "a" });
    expect(vistaDeMiniatura(e({}), "p")).toEqual({ vista: "actualizando", src: "p" });
  });

  it("el estado entra al nombre accesible", () => {
    expect(rotuloEstado("sin_datos")).toMatch(/sin datos/);
    expect(rotuloEstado("error")).toMatch(/no se pudo/);
    expect(rotuloEstado("imagen")).toBe("");
  });
});

describe("dibujoDeMiniatura (hallazgo 6)", () => {
  it("la lámina real en cuanto el lote la dibujó", () => {
    expect(dibujoDeMiniatura("imagen", "mini.png", true)).toBe("imagen");
    expect(dibujoDeMiniatura("actualizando", "previa.png", true)).toBe("imagen_actualizando");
  });

  it("sin dibujo todavía, la composición de respaldo", () => {
    expect(dibujoDeMiniatura("esqueleto", null, true)).toBe("composicion");
    expect(dibujoDeMiniatura("ficha", null, true)).toBe("composicion");
    expect(dibujoDeMiniatura("composicion", null, true)).toBe("composicion");
  });

  it("sin la lámina en el plan, esqueleto o ficha", () => {
    expect(dibujoDeMiniatura("esqueleto", null, false)).toBe("esqueleto");
    expect(dibujoDeMiniatura("ficha", null, false)).toBe("ficha");
  });

  it("las marcas no cambian", () => {
    expect(dibujoDeMiniatura("sin_datos", "x.png", true)).toBe("sin_datos");
    expect(dibujoDeMiniatura("retirado", null, true)).toBe("retirado");
    expect(dibujoDeMiniatura("error", null, true)).toBe("error");
  });
});
