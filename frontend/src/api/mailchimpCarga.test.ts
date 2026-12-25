import { describe, expect, test } from "vitest";

import { normalizarCambiosDeLaCarga } from "./mailchimpCarga";

describe("cambios de la carga", () => {
  test("un solo correo y un solo público llegan de R como texto suelto", () => {
    const c = normalizarCambiosDeLaCarga({
      etiqueta: "Estudio / Docentes", personas: 30, entran: { personas: 1, correos: "a@x.pe" }, salen: { personas: 0, correos: {} },
      campos: [{ tag: "CARRERA", nombre: "Carrera", personas: 3 }], rechazos: { personas: 2, correos: ["b@x.pe", "c@x.pe"], incluidos: false },
      compartidos: [{ correo: "d@x.pe", publico: "Docentes", otros: "Egresados", elegido: "" }],
    });
    expect(c.entran).toEqual({ personas: 1, correos: ["a@x.pe"] });
    expect(c.salen).toEqual({ personas: 0, correos: [] });
    expect(c.compartidos[0].otros).toEqual(["Egresados"]);
    expect(c.rechazos.personas).toBe(2);
  });
});
