import { describe, expect, test } from "vitest";

import type { Slide } from "../../../../api/graficos";
import type { VarWithSource } from "../../useVariables";
import { bloqueDeLamina, bloquesCandidatos, payloadConBloque } from "./repetirBloque";

const v = (source: string, name: string, seccion: string, list_name = "acuerdo"): VarWithSource =>
  ({ source, name, label: name.toUpperCase(), tipo: "select_one", seccion, list_name } as VarWithSource);

const variables = [
  ...["doc", "est"].flatMap((b) => [v(b, "g1", "Gestión"), v(b, "g2", "Gestión"), v(b, "s1", "Satisfacción"), v(b, "s2", "Satisfacción"), v(b, "s3", "Satisfacción")]),
  v("doc", "d1", "Docencia"), v("doc", "d2", "Docencia"),
  v("doc", "x1", "Otra"), v("est", "x1", "Otra"), v("doc", "x2", "Otra", "si_no"), v("est", "x2", "Otra", "si_no"),
];

const lamina = {
  id: "s1",
  tipo: "p_slide_1_grafico",
  payload: {
    titulo: "Gestión",
    grafico: { graficador: "p_barras_multiapiladas", args: { vars: ["doc$g1", "doc$g2", "est$g1", "est$g2"], decimales: 1 } },
  },
} as unknown as Slide;

describe("repetir una lámina de varias premisas por otro bloque", () => {
  test("lee el bloque de la lámina", () => {
    expect(bloqueDeLamina(lamina, variables)).toEqual({ ok: true, bloque: { nombres: ["g1", "g2"], bases: ["doc", "est"], seccion: "Gestión", firma: "acuerdo" } });
  });

  test("ofrece secciones de la misma escala presentes en todos los públicos", () => {
    const r = bloqueDeLamina(lamina, variables);
    if (!r.ok) throw new Error(r.motivo);
    expect(bloquesCandidatos(r.bloque, variables)).toEqual([{ seccion: "Satisfacción", nombres: ["s1", "s2", "s3"], rotulos: ["S1", "S2", "S3"] }]);
  });

  test("la sección propia no se ofrece aunque traiga más preguntas", () => {
    const parcial = { ...lamina, payload: { grafico: { graficador: "p_barras_multiapiladas", args: { vars: ["doc$s1", "doc$s2", "est$s1", "est$s2"] } } } } as unknown as Slide;
    const r = bloqueDeLamina(parcial, variables);
    if (!r.ok) throw new Error(r.motivo);
    expect(bloquesCandidatos(r.bloque, variables).map((b) => b.seccion)).toEqual(["Gestión"]);
  });

  test("la copia cambia las premisas en el mismo orden y el título que era la sección", () => {
    const r = bloqueDeLamina(lamina, variables);
    if (!r.ok) throw new Error(r.motivo);
    const p = payloadConBloque(lamina, r.bloque, { seccion: "Satisfacción", nombres: ["s1", "s2", "s3"], rotulos: [] });
    expect((p.grafico as { args: Record<string, unknown> }).args).toEqual({ vars: ["doc$s1", "doc$s2", "doc$s3", "est$s1", "est$s2", "est$s3"], decimales: 1 });
    expect(p.titulo).toBe("Satisfacción");
  });

  test("una lámina de gráficos sueltos no se repite por bloque", () => {
    const sueltos = { id: "s2", tipo: "p_slide_2_graficos", payload: {
      grafico_1: { graficador: "p_barras", args: { var: "doc$g1" } }, grafico_2: { graficador: "p_barras", args: { var: "doc$g2" } },
    } } as unknown as Slide;
    expect(bloqueDeLamina(sueltos, variables).ok).toBe(false);
  });
});
