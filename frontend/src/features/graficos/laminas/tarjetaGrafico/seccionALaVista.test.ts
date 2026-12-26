import { describe, expect, it } from "vitest";
import { seccionALaVista } from "./IndicePlegables";

const s = (clave: string, top: number, visible = true) => ({ clave, top, visible });

describe("sección que se está leyendo", () => {
  it("es la última cuyo comienzo pasó bajo el índice", () => {
    expect(seccionALaVista([s("datos", -400), s("forma", 90), s("detalle", 600)], 100, false)).toBe("forma");
  });
  it("antes de desplazar, la primera; al final del recorrido, la última", () => {
    const secciones = [s("datos", 140), s("forma", 300), s("heredado", 700)];
    expect(seccionALaVista(secciones, 100, false)).toBe("datos");
    expect(seccionALaVista(secciones, 100, true)).toBe("heredado");
  });
  it("una sección oculta no se marca", () => {
    expect(seccionALaVista([s("datos", -50), s("forma", 0, false), s("detalle", 400)], 100, false)).toBe("datos");
    expect(seccionALaVista([s("forma", 0, false)], 100, false)).toBeNull();
  });
});
