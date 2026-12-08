import { describe, expect, it } from "vitest";
import type { MonitoreoSource, MonitoreoVariable } from "../../../../../api/client";
import {
  conteoDeFila,
  hayCambios,
  indiceEnElConteo,
  preguntasCandidatas,
  preguntasDelFiltro,
  rotuloDeCondiciones,
  totalDelFiltro,
  valorAlCambiarPregunta,
  valorPreferido,
  valoresDePregunta,
} from "./filtroDeEfectivaModel";

const variable = (name: string, values: string[], label = name) => ({ name, label, values, n_unique: values.length, tipo: "select_one" }) as unknown as MonitoreoVariable;

describe("filtroDeEfectivaModel", () => {
  const preguntas = preguntasDelFiltro(
    [variable("consentimiento", ["Sí", "No"]), variable("_uuid", ["a"]), variable("edad", []), variable("termino", ["Sí", "No"])],
    null,
    [] as MonitoreoSource[],
  );

  it("ofrece solo preguntas con valores y sin columnas técnicas", () => {
    expect(preguntas.map((p) => p.value)).toEqual(["consentimiento", "termino"]);
  });

  it("propone el consentimiento como candidata mientras no hay condiciones", () => {
    expect(preguntasCandidatas(preguntas, false).map((p) => p.value)).toEqual(["consentimiento"]);
    expect(preguntasCandidatas(preguntas, true)).toEqual([]);
  });

  it("elige Sí como valor preferido y conserva un valor guardado que ya no aparece", () => {
    expect(valorPreferido(["No", "Sí"])).toBe("Sí");
    expect(valoresDePregunta(preguntas, "consentimiento", "Yes")).toEqual(["Yes", "Sí", "No"]);
  });

  it("cuenta solo las condiciones completas al ubicar la fila en el conteo", () => {
    const borrador = [{ variable: "consentimiento", value: "Sí" }, { variable: "", value: "" }, { variable: "termino", value: "Sí" }];
    expect(indiceEnElConteo(borrador, 2)).toBe(1);
  });

  it("detecta cambios sin contar filas a medio llenar", () => {
    const guardado = [{ variable: "consentimiento", value: "Sí" }];
    expect(hayCambios([...guardado, { variable: "", value: "" }], guardado)).toBe(false);
    expect(hayCambios([{ variable: "consentimiento", value: "No" }], guardado)).toBe(true);
  });

  it("explica la fila sin pregunta y lee lo que queda en la fila completa", () => {
    expect(conteoDeFila({ variable: "", value: "" }, 0, null, false)).toEqual({ estado: "sin-pregunta" });
    expect(conteoDeFila({ variable: "consentimiento", value: "Sí" }, 0, null, true)).toEqual({ estado: "contando" });
    const conteo = { base: 236, efectivas: 229, criterios: [{ variable: "consentimiento", cumplen: 229, quedan: 229, columna: "consentimiento" }] };
    expect(conteoDeFila({ variable: "consentimiento", value: "Sí" }, 0, conteo, false)).toMatchObject({ estado: "listo", quedan: 229, porcentaje: "97.0 %" });
  });

  it("escribe el total una vez, con su base", () => {
    expect(totalDelFiltro({ base: 236, efectivas: 229, criterios: [] })).toBe("Quedan 229 de 236 respuestas sin prueba (97.0 %)");
    expect(totalDelFiltro({ base: 0, efectivas: 0, criterios: [] })).toMatch(/no tiene respuestas/);
  });

  it("concuerda el rótulo con el número de condiciones", () => {
    expect(rotuloDeCondiciones(0)).toBe("Sin condiciones");
    expect(rotuloDeCondiciones(1)).toBe("1 condición");
    expect(rotuloDeCondiciones(2)).toBe("2 condiciones");
  });
});

describe("valorAlCambiarPregunta", () => {
  it("conserva el valor cuando la nueva pregunta lo escribe con otra caja o sin tilde", () => {
    expect(valorAlCambiarPregunta(["no", "Sí"], "No")).toBe("no");
    expect(valorAlCambiarPregunta(["Si", "No"], "Sí")).toBe("Si");
  });
  it("usa el valor preferido cuando la nueva pregunta no tiene el valor", () => {
    expect(valorAlCambiarPregunta(["Sí", "No"], "Tal vez")).toBe("Sí");
    expect(valorAlCambiarPregunta([], "No")).toBe("");
  });
});
