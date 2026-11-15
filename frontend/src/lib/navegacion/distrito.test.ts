import { describe, expect, it } from "vitest";
import { conDistrito, mismaDireccion, parsearDireccion, PARAM_DISTRITO, serializarDireccion } from "./direccion";

describe("`distrito`: parámetro de alcance de Territorio en Hojas de ruta", () => {
  it("se lee junto a `foco` y `ciudad` sin mezclarse con ellos", () => {
    const d = parsearDireccion("/hojas-ruta", "?seccion=territorio&foco=lima&distrito=150120");
    expect(d).toMatchObject({ modulo: "hojas-ruta", seccion: "territorio", foco: "lima", distrito: "150120" });
    expect(d?.extra).toBeUndefined();
  });

  it("se escribe con su nombre canónico y vuelve igual", () => {
    const href = serializarDireccion({ modulo: "hojas-ruta", seccion: "territorio", foco: "lima", distrito: "150120" });
    const url = new URL(href, "http://x");
    expect(url.searchParams.get(PARAM_DISTRITO)).toBe("150120");
    expect(parsearDireccion(url.pathname, url.search)?.distrito).toBe("150120");
  });

  it("no se cuela por `extra` (es reservado)", () => {
    expect(serializarDireccion({ modulo: "hojas-ruta", seccion: "territorio", extra: { distrito: "150120" } })).not.toContain("distrito=");
  });

  it("es encuadre: la misma sección con otro distrito es la misma vista", () => {
    const a = { modulo: "hojas-ruta", seccion: "territorio", distrito: "150120" } as const;
    expect(mismaDireccion(a, { ...a, distrito: "150101" })).toBe(true);
  });

  it("conDistrito reescribe o quita sólo ese param y conserva el resto", () => {
    expect(conDistrito("?seccion=territorio&foco=lima", "150120")).toBe("?seccion=territorio&foco=lima&distrito=150120");
    expect(conDistrito("?distrito=150120&foco=lima", null)).toBe("?foco=lima");
    expect(conDistrito("?distrito=150120", "  ")).toBe("");
  });
});
