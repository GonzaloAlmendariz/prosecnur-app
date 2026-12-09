import { describe, expect, it } from "vitest";
import { antetituloDePestana, antetituloSinEco } from "./modeloDelRail";
import { MONITOREO_PESTANAS } from "../../../../../lib/navegacion/catalogos/monitoreo";

// M12 la escribió "Control, calidad", que une dos datos con coma (W16, 16/11). La forma es la de Telefónico y
// Acreditación: la sección y su grupo con "›", el grupo con su mayúscula.
describe("antetítulo de la pestaña territorial", () => {
  it("sección y grupo con la forma de los otros modos, sin coma ni punto medio", () => {
    expect(antetituloDePestana("control", "recorrido")).toBe("Control › Entrevistas");
    expect(antetituloDePestana("control", "reportes")).toBe("Control › Partes de campo");
    expect(antetituloDePestana("control", "conciliacion")).toBe("Control › Correcciones");
    for (const pestana of ["bandeja", "senales", "equipo", "ocurrencias", "subsanaciones", "anulaciones"]) {
      expect(antetituloDePestana("control", pestana)).not.toMatch(/[,·]/);
    }
  });

  it("fuera de Control es sólo el nombre de la sección", () => {
    expect(antetituloDePestana("avance", "mapa")).toBe("Avance");
    expect(antetituloDePestana("insumos", "conexiones")).toBe("Insumos");
  });

  it("N55: toda pestaña de Control lleva sección y grupo, y ningún grupo se llama como una pestaña", () => {
    const pestanas = MONITOREO_PESTANAS.territorial.control;
    const rotulos = new Set(pestanas.map((tab) => tab.label.toLocaleLowerCase("es")));
    for (const tab of pestanas) {
      const antetitulo = antetituloDePestana("control", tab.key);
      expect(antetitulo.split(" › ")).toHaveLength(2);
      expect(rotulos.has(antetitulo.split(" › ")[1].toLocaleLowerCase("es"))).toBe(false);
      expect(antetituloSinEco(antetitulo, tab.label)).toBe(antetitulo);
    }
  });

  it("sin eco: el grupo que repite el título se calla (N15)", () => {
    expect(antetituloSinEco("Control › Calidad", "Calidad")).toBe("Control");
    expect(antetituloSinEco("Control › Calidad", "Recorrido")).toBe("Control › Calidad");
    expect(antetituloSinEco("Avance", "Avance")).toBe("Avance");
  });
});
