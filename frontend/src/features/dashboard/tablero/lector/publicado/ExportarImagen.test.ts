// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { entraEnLaImagen, nombreDeArchivo, partirEnLineas, pieDeLaImagen } from "./ExportarImagen";

describe("imagen del bloque y de la página", () => {
  it("el archivo se nombra por el título, sin tildes ni signos", () => {
    expect(nombreDeArchivo("¿Dónde vio los mensajes?")).toBe("donde-vio-los-mensajes.png");
    expect(nombreDeArchivo("")).toBe("tablero.png");
    expect(nombreDeArchivo("a".repeat(80)).length).toBeLessThanOrEqual(64);
  });

  it("el pie dice el filtro activo y la base", () => {
    expect(pieDeLaImagen({ filtros: ["Sexo, Mujer"], base: "Base: 641 casos" })).toEqual(["Filtros: Sexo, Mujer.", "Base: 641 casos"]);
    expect(pieDeLaImagen({ filtros: [] })).toEqual(["Sin filtros: total del estudio."]);
    expect(pieDeLaImagen({ filtros: [], filtroFijo: "Distrito, Ate" })).toEqual(["Filtro fijo de la página: Distrito, Ate. Sin filtros: total del estudio."]);
  });

  it("el título se parte en líneas enteras, sin puntos suspensivos", () => {
    const medir = (t: string) => t.length * 10;
    expect(partirEnLineas("Encuesta territorial de percepción", 140, medir)).toEqual(["Encuesta", "territorial de", "percepción"]);
  });

  it("los controles no entran en la imagen", () => {
    const acciones = document.createElement("div");
    acciones.className = "tb-bloque-acciones";
    const marcado = document.createElement("button");
    marcado.setAttribute("data-exportar", "no");
    const cifra = document.createElement("span");
    expect(entraEnLaImagen(acciones)).toBe(false);
    expect(entraEnLaImagen(marcado)).toBe(false);
    expect(entraEnLaImagen(cifra)).toBe(true);
    expect(entraEnLaImagen(document.createTextNode("x"))).toBe(true);
  });
});
