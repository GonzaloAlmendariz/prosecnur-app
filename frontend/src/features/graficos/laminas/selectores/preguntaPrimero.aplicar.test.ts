// G7 (19-12): el camino entero de "aplicar" en el selector de gráfico (args compatibles, versión y pregunta). Cambiar de
// forma no pierde la pregunta aunque la forma nueva la lea en otro campo (`var` frente a `vars`), ni recorta una lista.
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata, GraficadorRef } from "../../../../api/graficos";
import { compatibleGraficadorRef } from "../../GraficosLibrariesHost";
import { conPregunta } from "./preguntaPrimero";
import { graficoDeVersion } from "./versionesGrafico";

const arg = (name: string, tipo_input: string) => ({ name, label: name, tipo_input, grupo: "datos" }) as GraficadorMetadata["args"][number];
const meta = (name: string, args: GraficadorMetadata["args"]) => ({ name, args }) as GraficadorMetadata;
const apiladas = meta("p_barras_apiladas", [arg("var", "variable")]);
const multi = meta("p_barras_multiapiladas", [arg("vars", "variables_list")]);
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
});
