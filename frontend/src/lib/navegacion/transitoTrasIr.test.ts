import { describe, expect, it } from "vitest";
import { TOPE_DE_TRANSITO_MS, firmaDeMarcas, sigueEnTransito } from "./runtime";

describe("listo() tras ir(): la vista anterior no cuenta como lista", () => {
  const avisos = firmaDeMarcas([{ valor: "monitoreo-telefonico-control-avisos", inactiva: false, descripcion: "" }]);
  const cargando = firmaDeMarcas([{ valor: "false", inactiva: false, descripcion: "" }]);

  it("mientras las marcas son las de la vista anterior, sigue navegando", () => {
    expect(sigueEnTransito({ firma: avisos, desde: 1000 }, avisos, 1700)).toBe(true);
  });

  it("en cuanto cambian las marcas, termina el tránsito", () => {
    expect(sigueEnTransito({ firma: avisos, desde: 1000 }, cargando, 1100)).toBe(false);
  });

  it("si el destino conserva la marca, el tope lo libera", () => {
    expect(sigueEnTransito({ firma: avisos, desde: 0 }, avisos, TOPE_DE_TRANSITO_MS)).toBe(false);
  });

  it("sin tránsito no hay espera", () => {
    expect(sigueEnTransito(null, avisos, 0)).toBe(false);
  });
});
