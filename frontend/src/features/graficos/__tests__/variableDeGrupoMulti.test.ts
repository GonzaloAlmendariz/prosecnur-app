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

  // ADR 0166: la variable que divide un gráfico tiene un solo nombre, también en los que comparan públicos.
  test("se llama igual en los gráficos que comparan públicos", () => {
    const args = [arg("var"), arg("cruce")];
    const rotulos = (g: string) => camposDeDatos(args, { var: "p1" }, g).map((c) => c.rotulo);
    for (const g of ["p_puestos", "p_opciones_publico", "p_tipos_respuesta", "p_diferencias_total", "p_casos_publico"]) {
      expect(rotulos(g), g).toContain("Variable de grupo");
      expect(rotulos(g), g).not.toContain("Comparar por");
    }
  });
});
