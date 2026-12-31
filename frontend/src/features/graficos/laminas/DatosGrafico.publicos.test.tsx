// Los gráficos por público y por opción en el panel: lo que depende de otra opción sale solo cuando esa la pide.
import { describe, expect, it } from "vitest";
import type { ArgMetadata } from "../../../api/graficos";
import { camposDeDatos } from "./argsDatosGrafico";

const a = (name: string, tipo_input: ArgMetadata["tipo_input"], extra: Partial<ArgMetadata> = {}): ArgMetadata =>
  ({ name, label: name, tipo_input, grupo: "datos", descripcion: "", ...extra });
const nombres = (args: ArgMetadata[], v: Record<string, unknown>, g: string) => camposDeDatos(args, v, g).map((c) => c.arg.name);

describe("gráficos por público y por opción", () => {
  it("el mínimo de casos sale con los grupos de pocos casos ocultos", () => {
    const args = [a("var", "variable"), a("cruce", "variable"), a("ocultar_pocos", "bool", { default: false }), a("minimo_casos", "number", { default: 50 })];
    expect(nombres(args, {}, "p_diferencias_total")).not.toContain("minimo_casos");
    expect(nombres(args, { ocultar_pocos: true }, "p_diferencias_total")).toContain("minimo_casos");
  });
  it("los puntos de diferencia salen solo si el color los usa", () => {
    const args = [a("var", "variable"), a("color", "choice", { default: "porcentaje" }), a("umbral", "number")];
    expect(nombres(args, {}, "p_opciones_juntas")).not.toContain("umbral");
    expect(nombres(args, { color: "diferencia" }, "p_opciones_juntas")).toContain("umbral");
    expect(nombres([a("var", "variable"), a("cruce", "variable"), a("umbral", "number")], {}, "p_diferencias_total")).toContain("umbral");
  });
  it("el porcentaje de cada tipo pide un tipo completo", () => {
    const args = [a("var", "variable"), a("grupos", "partes"), a("total_grupo", "bool", { default: false })];
    expect(nombres(args, { grupos: [{ rotulo: "Digitales", codigos: [] }] }, "p_opciones_tipo")).not.toContain("total_grupo");
    expect(nombres(args, { grupos: [{ rotulo: "Digitales", codigos: ["web"] }] }, "p_opciones_tipo")).toContain("total_grupo");
  });
  it("los nombres de los tramos salen en la lectura que los dibuja", () => {
    const args = [a("vars", "variables_list"), a("grupos", "partes"), a("lectura", "choice"), a("combinaciones", "bool"), a("rotulo_varios", "string", { grupo: "textos" })];
    expect(nombres(args, { lectura: "un_grupo" }, "p_tipos_respuesta")).toContain("rotulo_varios");
    expect(nombres(args, { lectura: "alguna" }, "p_tipos_respuesta")).not.toContain("rotulo_varios");
    expect(nombres(args, { combinaciones: true }, "p_tipos_respuesta")).not.toContain("rotulo_varios");
  });
});
