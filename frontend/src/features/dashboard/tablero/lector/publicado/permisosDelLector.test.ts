import { describe, expect, it } from "vitest";
import { conPermiso, leerPermisos } from "./permisosDelLector";

describe("permisos del lector por bloque", () => {
  it("todo vale de partida y solo se escribe lo apagado", () => {
    expect(leerPermisos({})).toEqual({ resaltar: true, imagen: true, datos: true, pantalla: true });
    const sinImagen = conPermiso({ destinos: { b: "filtra" } }, "imagen", false);
    expect(sinImagen).toEqual({ destinos: { b: "filtra" }, lector: { imagen: false } });
    expect(leerPermisos(sinImagen).imagen).toBe(false);
    expect(conPermiso(sinImagen, "imagen", true)).toEqual({ destinos: { b: "filtra" } });
  });
});
