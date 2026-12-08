import { describe, expect, it } from "vitest";
import type { PreguntaAbierta } from "../../api/codificacion";
import { marcadasParaCodificar } from "./marcadasParaCodificar";

const p = (o: Partial<PreguntaAbierta>): PreguntaAbierta => ({ parent: "x", marcada: true, text_col: "", pareja: null, q_order: 1, ...o } as PreguntaAbierta);

describe("marcadasParaCodificar", () => {
  it("no lista aparte el texto de un Otro emparejado aunque esté marcado", () => {
    const r = marcadasParaCodificar([
      p({ parent: "canales", text_col: "canales_otro", pareja: { text_col: "canales_otro" } as never, q_order: 5 }),
      p({ parent: "canales_otro", text_col: "canales_otro", q_order: 6 }),
      p({ parent: "edad", q_order: 2 }),
    ]);
    expect(r.map((x) => x.parent)).toEqual(["edad", "canales"]);
  });
  it("un texto suelto marcado sigue en la lista", () => {
    expect(marcadasParaCodificar([p({ parent: "comentario", text_col: "comentario" })]).map((x) => x.parent)).toEqual(["comentario"]);
  });
});
