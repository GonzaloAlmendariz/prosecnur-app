import { describe, expect, it } from "vitest";

import { GRUPOS_DE_PASOS } from "./EnvioPorMailchimp";
import { TITULOS, type IdDePaso } from "./modeloRuta";

describe("grupos de pasos del envío por Mailchimp (ADR 0161)", () => {
  it("cada paso cae en un solo grupo, en el orden de la ruta", () => {
    const todos = Object.keys(TITULOS) as IdDePaso[];
    const agrupados = GRUPOS_DE_PASOS.flatMap((g) => g.ids);
    expect(agrupados).toEqual(todos);
  });
});
