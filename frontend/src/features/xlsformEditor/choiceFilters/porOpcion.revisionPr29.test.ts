import { describe, expect, test } from "vitest";
import { expresionDirecta, leerPorOpcion } from "./porOpcion";

// Revisión del PR 29: un código con apóstrofo ("d'agua") perdía el apóstrofo al escribir el filtro y dejaba de calzar.
describe("códigos con apóstrofo en Por opción", () => {
  const asignaciones = {
    "d'agua": { pregunta: "", valores: [] },
    rio: { pregunta: "fuente", valores: ["l'eau"] },
  };

  test("se escriben entre comillas dobles y se conservan", () => {
    const e = expresionDirecta(["d'agua", "rio"], asignaciones, () => false);
    expect(e).toBe(`name = "d'agua" or (name = 'rio' and \${fuente} = "l'eau")`);
  });

  test("se vuelven a leer con el mismo código y la misma respuesta", () => {
    const lectura = leerPorOpcion(expresionDirecta(["d'agua", "rio"], asignaciones, () => false));
    expect(lectura?.siempre).toEqual(["d'agua"]);
    expect(lectura?.directa?.rio).toEqual({ pregunta: "fuente", valores: ["l'eau"] });
  });
});
