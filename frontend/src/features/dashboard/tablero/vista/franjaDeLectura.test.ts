import { describe, expect, it } from "vitest";
import { FRANJA_CENTRAL, franjaDeLectura } from "./franjaDeLectura";

describe("franja de la lectura por escenas", () => {
  it("con el escenario al lado es la franja central de la ventana", () => {
    expect(franjaDeLectura(720, null)).toBe(FRANJA_CENTRAL);
  });

  it("con el escenario arriba se centra en el texto que se ve debajo", () => {
    // Ventana de 600 px y escenario hasta los 430: quedan 170 px de texto; la franja deja 68 px a cada lado del medio.
    expect(franjaDeLectura(600, 430)).toBe("-498px 0px -68px 0px");
  });

  it("si bajo el escenario no queda lugar para leer, vuelve a la franja central", () => {
    expect(franjaDeLectura(600, 580)).toBe(FRANJA_CENTRAL);
    expect(franjaDeLectura(600, 0)).toBe(FRANJA_CENTRAL);
  });
});
