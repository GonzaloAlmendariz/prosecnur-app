import { describe, expect, test } from "vitest";

import type { LimpiezaDecision } from "../types";
import { CONTEXTO, casoDePrueba } from "./caso.fixture";
import { cabeceraDelPanelCaso, chipsDelCaso, hallazgoResaltado, preguntaAEnfocar } from "./modeloPanelCaso";

describe("el título del panel del caso no salta al cargar (V-05)", () => {
  const id = "principal::idx::1";

  test("con el contexto de la tabla, el título es el mismo antes y después de leer el caso", () => {
    const antes = cabeceraDelPanelCaso(id, null, CONTEXTO);
    const despues = cabeceraDelPanelCaso(id, casoDePrueba(), CONTEXTO);
    expect(antes.titulo).toBe("Encuesta 1");
    expect(despues.titulo).toBe(antes.titulo);
    expect(antes.subtitulo).toBe(despues.subtitulo);
  });

  test("sin contexto no adivina: esqueleto en vez de 'Caso Fila 1'", () => {
    expect(cabeceraDelPanelCaso(id, null, null)).toEqual({ titulo: null, subtitulo: null });
    expect(cabeceraDelPanelCaso(id, null, { ...CONTEXTO, numero_encuesta: null }).titulo).toBeNull();
  });

  test("leído, sin número de encuesta, se nombra por la fila", () => {
    expect(cabeceraDelPanelCaso(id, casoDePrueba(null), null).titulo).toBe("Caso Fila 1");
  });

  test("sin caso abierto", () => {
    expect(cabeceraDelPanelCaso(null, null, null).titulo).toBe("Caso");
  });
});

describe("el hallazgo resaltado y su pregunta", () => {
  const caso = casoDePrueba();

  test("abre en el hallazgo de la mesa y en la sección de su pregunta, aunque no sea la primera", () => {
    const resaltado = hallazgoResaltado(caso.hallazgos, "R-sup", null);
    expect(resaltado).toBe("R-sup");
    expect(preguntaAEnfocar(caso, resaltado)).toEqual({ variable: "supervisor", seccion: 0 });
  });

  test("el chip elegido gana al de la mesa; uno ajeno al caso no cuenta", () => {
    expect(hallazgoResaltado(caso.hallazgos, "R-sup", "R-edad")).toBe("R-edad");
    expect(preguntaAEnfocar(caso, "R-edad")).toEqual({ variable: "edad", seccion: 1 });
    expect(hallazgoResaltado(caso.hallazgos, "R-sup", "R-otra")).toBe("R-sup");
  });

  test("si el caso no está en el hallazgo de la mesa, el primero del caso", () => {
    expect(hallazgoResaltado(caso.hallazgos, "R-otra", null)).toBe("R-edad");
    expect(hallazgoResaltado([], "R-sup", null)).toBeNull();
  });
});

describe("los chips de los hallazgos del caso", () => {
  test("cada uno con su clase y su estado en la cola", () => {
    const corregido = {
      id: "d1", status: "ready", action_type: "set_value", source_id: "R-edad", target_case_ids: ["principal::idx::1"],
      target_variable: "edad", action_params: { value: "40" },
    } as unknown as LimpiezaDecision;
    const chips = chipsDelCaso(casoDePrueba().hallazgos, "principal::idx::1", new Map([["R-sup", true]]), [corregido]);
    expect(chips.map((c) => [c.id, c.clase, c.estado])).toEqual([
      ["R-edad", "inconsistencia", "corregido"],
      ["R-sup", "inconsistencia", "por-decidir"],
    ]);
  });
});
