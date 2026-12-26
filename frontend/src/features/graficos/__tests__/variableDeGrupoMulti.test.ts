import { describe, expect, test } from "vitest";
import type { ArgMetadata } from "../../../api/graficos";
import { camposDeDatos } from "../laminas/argsDatosGrafico";

// G12 (Gonzalo, 2026-10-13): en la multiapilada el grupo se elige en su bloque ("Cada barra: Un grupo"), no en un campo aparte.
const arg = (name: string): ArgMetadata => ({ name, label: name, tipo_input: "variable", grupo: "datos" } as ArgMetadata);

describe("Variable de grupo", () => {
  test("no se ofrece aparte en multiapiladas y sí en barras apiladas", () => {
    const args = [arg("var"), arg("cruces")];
    const rotulos = (g: string) => camposDeDatos(args, { var: "p1" }, g).map((c) => c.rotulo);
    expect(rotulos("p_barras_multiapiladas")).not.toContain("Variable de grupo");
    expect(rotulos("p_barras_apiladas")).toContain("Variable de grupo");
  });
});
