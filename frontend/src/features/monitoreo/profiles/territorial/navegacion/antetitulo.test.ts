import { describe, expect, it } from "vitest";
import { antetituloDePestana } from "./modeloDelRail";

// M12: la miga encima del nombre de la pestaña se escribía "Control › Calidad".
// El separador "›" no va en rótulos; la sección y su grupo se unen con coma.
describe("antetítulo de la pestaña territorial", () => {
  it("une sección y grupo con coma, sin flecha ni punto medio", () => {
    expect(antetituloDePestana("control", "recorrido")).toBe("Control, calidad");
    expect(antetituloDePestana("control", "reportes")).toBe("Control, ocurrencias");
    expect(antetituloDePestana("control", "conciliacion")).toBe("Control, correcciones");
    for (const pestana of ["bandeja", "senales", "equipo", "ocurrencias", "subsanaciones", "anulaciones"]) {
      expect(antetituloDePestana("control", pestana)).not.toMatch(/[›·]/);
    }
  });

  it("fuera de Control es sólo el nombre de la sección", () => {
    expect(antetituloDePestana("avance", "mapa")).toBe("Avance");
    expect(antetituloDePestana("insumos", "conexiones")).toBe("Insumos");
  });
});
