import { describe, expect, it } from "vitest";

import { rotuloDeAplicar } from "./BotonAplicar";
import { aplicadaEnElEstudio } from "./useAplicadaEnElEstudio";

describe("codificación aplicada antes", () => {
  const estudio = { bases: { "Base única": { status: { codificacion_adaptada: true } }, Otra: { status: { codificacion: true } } } } as never;

  it("la lee del estado de la base en el estudio", () => {
    expect(aplicadaEnElEstudio(estudio, "Base única")).toBe(true);
    expect(aplicadaEnElEstudio(estudio, "Otra")).toBe(false);
    expect(aplicadaEnElEstudio(estudio, "No existe")).toBe(false);
    expect(aplicadaEnElEstudio(null, "Base única")).toBe(false);
  });

  it("el botón dice que vuelve a aplicar", () => {
    expect(rotuloDeAplicar(4, true)).toBe("Volver a aplicar");
    expect(rotuloDeAplicar(4)).toBe("Aplicar 4 preguntas");
  });
});
