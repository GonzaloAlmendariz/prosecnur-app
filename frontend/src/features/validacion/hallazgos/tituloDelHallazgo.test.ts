import { describe, expect, it } from "vitest";

import { partirTitulo } from "./tituloDelHallazgo";

describe("partirTitulo (QA 5, H15)", () => {
  it("separa el rango del final para que la fecha final no quede tras la elipsis", () => {
    expect(partirTitulo("Periodo de campo: Fecha fuera de 12.08.2026 a 04.11.2026")).toEqual({
      cabeza: "Periodo de campo: Fecha fuera de",
      cola: "12.08.2026 a 04.11.2026",
    });
    expect(partirTitulo("Edad entre 15 y 25")).toEqual({ cabeza: "Edad entre", cola: "15 y 25" });
    expect(partirTitulo("Ingreso mayor que 5000")).toEqual({ cabeza: "Ingreso mayor que", cola: "5000" });
  });

  it("sin cifras al final, el título va entero y se recorta por el final como siempre", () => {
    expect(partirTitulo('Respuesta obligatoria en "Fecha de entrevista (dd.mm.aaaa)"')).toEqual({
      cabeza: 'Respuesta obligatoria en "Fecha de entrevista (dd.mm.aaaa)"',
      cola: null,
    });
    expect(partirTitulo("P5 sin responder")).toEqual({ cabeza: "P5 sin responder", cola: null });
  });

  it("un conector suelto al final no es cola, ni la primera palabra, ni una cola demasiado larga", () => {
    expect(partirTitulo("Rango de 10 a")).toEqual({ cabeza: "Rango de 10 a", cola: null });
    expect(partirTitulo("2026")).toEqual({ cabeza: "2026", cola: null });
    expect(partirTitulo("Códigos 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15")).toEqual({
      cabeza: "Códigos 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15",
      cola: null,
    });
  });
});
