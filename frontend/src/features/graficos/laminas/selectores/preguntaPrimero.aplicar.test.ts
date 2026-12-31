// G7 (19-12): el camino entero de "aplicar" en el selector de gráfico (args compatibles, versión y pregunta). Cambiar de
// forma no pierde la pregunta aunque la forma nueva la lea en otro campo (`var` frente a `vars`), ni recorta una lista.
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata, GraficadorRef } from "../../../../api/graficos";
import { compatibleGraficadorRef } from "../../GraficosLibrariesHost";
import { argDePregunta, conPregunta } from "./preguntaPrimero";
import { graficoDeVersion } from "./versionesGrafico";

const arg = (name: string, tipo_input: string) => ({ name, label: name, tipo_input, grupo: "datos" }) as GraficadorMetadata["args"][number];
const meta = (name: string, args: GraficadorMetadata["args"]) => ({ name, args }) as GraficadorMetadata;
const apiladas = meta("p_barras_apiladas", [arg("var", "variable")]);
const multi = meta("p_barras_multiapiladas", [arg("modo", "select"), arg("vars", "variables_list"), arg("var", "variable_opt"), arg("cruces", "variable")]);
const panorama = meta("p_panorama", [arg("vars", "variables_list")]);

// Lo que hace `aplicar` sin pregunta nueva elegida: la pregunta es la que la ranura ya tenía.
const aplicar = (destino: GraficadorMetadata, previo: GraficadorRef, pregunta: string): GraficadorRef =>
  conPregunta(graficoDeVersion(destino.name, compatibleGraficadorRef(destino, previo), previo), destino, pregunta);

describe("aplicar una forma con la misma pregunta", () => {
  it("de una lista a una forma de una pregunta: lleva la primera", () => {
    expect(aplicar(apiladas, { graficador: multi.name, args: { vars: ["a", "b", "c"] } }, "a").args).toEqual({ var: "a" });
  });

  it("de una pregunta a una forma de lista: la lista arranca con ella", () => {
    expect(aplicar(panorama, { graficador: apiladas.name, args: { var: "a" } }, "a").args).toEqual({ vars: ["a"] });
  });

  it("entre formas de lista: la lista queda entera", () => {
    expect(aplicar(panorama, { graficador: multi.name, args: { vars: ["a", "b", "c"] } }, "a").args).toEqual({ vars: ["a", "b", "c"] });
  });

  it("multiapiladas en modo cruce: la pregunta va en `var`, que es lo que ese modo lee", () => {
    const cruce = { graficador: multi.name, args: { modo: "cruce", var: "a", cruces: "sexo" } };
    expect(argDePregunta(multi, cruce.args)).toEqual({ nombre: "var", lista: false });
    expect(aplicar(multi, cruce, "b").args).toMatchObject({ modo: "cruce", var: "b" });
    expect(aplicar(multi, cruce, "b").args).not.toHaveProperty("vars");
  });
});

describe("pasar a un gráfico de indicadores", () => {
  const tabla = meta("p_tabla_indicadores", [arg("vars", "variables_list"), arg("cruce", "variable_opt")]);

  it("una columna de la base no entra en la lista, aunque guarde un puntaje", () => {
    expect(aplicar(tabla, { graficador: apiladas.name, args: { var: "base$puntaje_1" } }, "base$puntaje_1").args).toEqual({});
    expect(aplicar(tabla, { graficador: multi.name, args: { vars: ["a", "b"] } }, "a").args).toEqual({});
  });

  it("entre gráficos de indicadores la lista se conserva", () => {
    const barras = { graficador: "p_barras_indicadores", args: { vars: ["base$ind:tec", "base$ind:fin"] } };
    expect(aplicar(tabla, barras, "base$ind:tec").args).toEqual({ vars: ["base$ind:tec", "base$ind:fin"] });
  });
});
