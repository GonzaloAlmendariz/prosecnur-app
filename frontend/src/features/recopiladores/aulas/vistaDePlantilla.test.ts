import { describe, expect, it } from "vitest";

import { normalizarVistaDePlantilla } from "../../../api/materialAulasEntrega";
import { alcanceDeLaVista, letraDeColumna } from "./VistaDePlantilla";

describe("Vista previa de las plantillas del equipo", () => {
  it("nombra las columnas como la planilla", () => {
    expect([0, 11, 25, 26, 40, 90].map(letraDeColumna)).toEqual(["A", "L", "Z", "AA", "AO", "CM"]);
  });

  it("dice lo que la vista deja fuera, con concordancia", () => {
    expect(alcanceDeLaVista(3, 3, 8, 8)).toBe("La hoja entera: 3 filas y 8 columnas.");
    expect(alcanceDeLaVista(1, 1, 1, 1)).toBe("La hoja entera: 1 fila y 1 columna.");
    expect(alcanceDeLaVista(2, 2, 12, 91)).toBe("Se ven 12 de 91 columnas (hasta la L). El Excel trae la hoja completa.");
    expect(alcanceDeLaVista(12, 20, 12, 20)).toBe("Se ven las primeras 12 de 20 filas y 12 de 20 columnas (hasta la L). El Excel trae la hoja completa.");
  });

  it("normaliza la respuesta del motor y no inventa hojas", () => {
    const v = normalizarVistaDePlantilla({
      archivo: ["plantilla.xlsx"],
      hojas: [{ nombre: ["Asignación"], filas: [["Código", "Facultad"], ["OP-01", 3]], total_filas: [3], total_columnas: [8] }, "basura"],
    });
    expect(v).toEqual({ archivo: "plantilla.xlsx", hojas: [{ nombre: "Asignación", filas: [["Código", "Facultad"], ["OP-01", "3"]], totalFilas: 3, totalColumnas: 8 }] });
    expect(normalizarVistaDePlantilla(null)).toEqual({ archivo: "", hojas: [] });
  });
});
