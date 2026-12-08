// Segunda pasada de Gráficos, hallazgo 5: en la Estructura, una lámina de gráficos se distingue por su pregunta, no por
// el nombre de su composición ("Un gráfico" en 41 de 43 filas de Arte).
import { describe, expect, it } from "vitest";
import type { Slide, SlideType } from "../../../api/graficos";
import type { VarWithSource } from "../useVariables";
import { construirEstructura, detalleDeFila, filtrarEstructura, preguntasDeLamina, subtituloDeLamina } from "./modeloEstructura";

const s = (id: string, tipo: SlideType, payload: Record<string, unknown> = {}): Slide => ({ id, tipo, payload });
const v = (name: string, label: string, source = "docentes"): VarWithSource => ({ name, label, source } as VarWithSource);

const variables = [v("p12", "Los docentes se mantienen actualizados"), v("p13", "Hay tutoría"), v("p14", "Hay biblioteca"), v("p12", "Los docentes se mantienen actualizados", "estudiantes")];

const multi = { graficador: "p_barras_multiapiladas", args: { modo: "multilista", vars: ["docentes$p12", "estudiantes$p12", "docentes$p13", "docentes$p14"] } };

describe("preguntasDeLamina", () => {
  it("una pregunta por variable, aunque cruce dos bases, con su etiqueta", () => {
    const p = preguntasDeLamina(s("a", "p_slide_1_grafico", { grafico: multi }), variables);
    expect(p).toHaveLength(3);
    expect(p[0]).toEqual({ nombre: "p12", etiqueta: "Los docentes se mantienen actualizados" });
  });

  it("un tema que junta variables equivalentes de dos bases es una pregunta (lámina 22 de Arte)", () => {
    const temas = { graficador: "p_barras_multiapiladas", args: { modo: "var_cruce", vars: { Actualizados: ["docentes$p12", "estudiantes$p15"], Tutoria: ["docentes$p13", "estudiantes$p16"] }, titulos_grupo: { Actualizados: "Se mantienen actualizados", Tutoria: "Hay tutoría" } } };
    const p = preguntasDeLamina(s("a", "p_slide_1_grafico", { grafico: temas }), variables);
    expect(p.map((x) => x.etiqueta ?? x.nombre)).toEqual(["Se mantienen actualizados", "Hay tutoría"]);
    expect(subtituloDeLamina(p, "CARACTERÍSTICAS DEL CUERPO ACADÉMICO")).toEqual({ texto: "Se mantienen actualizados", mas: 1 });
  });

  it("sin gráfico no hay preguntas", () => {
    expect(preguntasDeLamina(s("a", "p_slide_1_grafico"), variables)).toEqual([]);
    expect(preguntasDeLamina(s("b", "p_slide_portada", { titulo: "Estudio" }), variables)).toEqual([]);
  });
});

describe("subtituloDeLamina", () => {
  const p = [{ nombre: "p12", etiqueta: "Los docentes se mantienen actualizados" }, { nombre: "p13", etiqueta: null }];

  it("con título propio, la etiqueta de la primera pregunta y cuántas más", () => {
    expect(subtituloDeLamina(p, "PROPÓSITOS DE LA UNIDAD")).toEqual({ texto: "Los docentes se mantienen actualizados", mas: 1 });
  });

  it("si el título ya es la pregunta, nunca el nombre de la variable (P9): cuántas preguntas o nada", () => {
    expect(subtituloDeLamina(p, "LOS DOCENTES SE MANTIENEN ACTUALIZADOS")).toEqual({ texto: "2 preguntas", mas: 0 });
    expect(subtituloDeLamina(p.slice(0, 1), "LOS DOCENTES SE MANTIENEN ACTUALIZADOS")).toBeNull();
  });

  it("sin etiqueta, el nombre de la variable; sin preguntas, nada", () => {
    expect(subtituloDeLamina([{ nombre: "p9", etiqueta: null }], "X")).toEqual({ texto: "p9", mas: 0 });
    expect(subtituloDeLamina([], "X")).toBeNull();
  });
});

describe("construirEstructura con preguntas", () => {
  const plan = [
    s("a", "p_slide_1_grafico", { titulo: "PROPÓSITOS DE LA UNIDAD", grafico: { graficador: "p_barras_apiladas", args: { var: "docentes$p13" } } }),
    s("b", "p_slide_1_grafico", { titulo: "PROPÓSITOS DE LA UNIDAD", grafico: { graficador: "p_barras_apiladas", args: { var: "docentes$p14" } } }),
  ];
  const e = construirEstructura(plan, undefined, (sl) => preguntasDeLamina(sl, variables));

  it("dos láminas con el mismo título se distinguen por su pregunta", () => {
    expect(e.laminas.map((l) => l.subtitulo?.texto)).toEqual(["Hay tutoría", "Hay biblioteca"]);
  });

  it("la búsqueda encuentra la lámina por su pregunta", () => {
    const nodos = filtrarEstructura(e, "biblioteca");
    const ids = nodos.flatMap((n) => (n.clase === "bloque" ? n.laminas.map((l) => l.id) : []));
    expect(ids).toEqual(["b"]);
  });

  it("sin la función de preguntas no hay subtítulo (Vista general, Índice)", () => {
    expect(construirEstructura(plan).laminas.every((l) => l.subtitulo === null)).toBe(true);
  });
});

describe("detalleDeFila", () => {
  const base = { id: "a", posicion: 1, tipo: "p_slide_1_grafico" as SlideType, titulo: "T", tipoLabel: "Un gráfico", ranuras: 1, ranurasLlenas: 1, antetituloHeredado: null };

  it("con preguntas, la primera y cuántas más; nunca el nombre de la composición", () => {
    expect(detalleDeFila({ ...base, subtitulo: { texto: "p12", mas: 2 } })).toEqual({ texto: "p12", mas: 2, conTipo: true });
  });

  it("con ranuras vacías, avisa cuántas tienen gráfico", () => {
    expect(detalleDeFila({ ...base, ranurasLlenas: 0, subtitulo: null }).texto).toBe("Un gráfico, 0 de 1 con gráfico");
  });

  it("sin preguntas, el tipo", () => {
    expect(detalleDeFila({ ...base, subtitulo: null }).texto).toBe("Un gráfico");
  });
});
