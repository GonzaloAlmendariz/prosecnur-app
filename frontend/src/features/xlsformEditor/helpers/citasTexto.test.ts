// Mata: una cita que solo se puede escribir a mano (`${nombre_m}` en el parentesco del miembro del hogar, capacitación
// del 2026-12-04), una lista que ofrece preguntas que aún no se respondieron o que viven en otra repetición, un
// cálculo de la opción de cada vuelta que se lista por su código, y una cita a una pregunta borrada que se ve igual
// que una buena.
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import {
  citasDisponibles,
  citasEnTexto,
  contextoDeCitas,
  filtrarCitas,
  firmaDeCitas,
  htmlConCitas,
  textoDeEtiqueta,
} from "./citasTexto";

const wb: XlsformEditorWorkbook = {
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "calculation", "repeat_count"],
    rows: [
      ["start", "inicio", "", "", ""],
      ["integer", "n_miembros", "¿Cuántas personas viven en el hogar?", "", ""],
      ["note", "aviso", "Ahora hablaremos de cada miembro", "", ""],
      ["begin_repeat", "miembros", "Miembro del hogar", "", "${n_miembros}"],
      ["text", "nombre_m", "¿Cuál es el **nombre** del miembro?", "", ""],
      ["select_one parentesco", "parentesco", "¿Qué relación tiene ${nombre_m} con el jefe o jefa del hogar?", "", ""],
      ["integer", "edad", "Edad", "", ""],
      ["end_repeat", "", "", "", ""],
      ["select_multiple programas", "programas", "¿Qué programas sociales recibe el hogar?", "", ""],
      ["begin_repeat", "programa_rec", "Programa recibido", "", "count-selected(${programas})"],
      ["calculate", "programa_rec_codigo", "", "selected-at(${programas}, position(..) - 1)", ""],
      ["calculate", "programa_rec_nombre", "", "jr:choice-name(${programa_rec_codigo}, '${programas}')", ""],
      ["integer", "meses", "¿Cuántos meses lleva el hogar recibiendo ${programa_rec_nombre}?", "", ""],
      ["end_repeat", "", "", "", ""],
      ["text", "comentario", "Comentario final", "", ""],
    ],
  },
  choices: {
    name: "choices",
    columns: ["list_name", "name", "label"],
    rows: [["parentesco", "1", "Jefe"], ["programas", "1", "Juntos"], ["programas", "2", "Pensión 65"]],
  },
  settings: { name: "settings", columns: [], rows: [] },
};
const { structure } = buildXlsformIndex(wb);
const fila = (name: string) => structure!.outline.find((n) => n.name === name)!;

describe("qué se puede citar", () => {
  it("dentro de la repetición: lo anterior de afuera y lo anterior de la misma vuelta, sin notas ni metadatos", () => {
    const c = citasDisponibles(structure, fila("parentesco"));
    expect(c.map((x) => x.name)).toEqual(["n_miembros", "nombre_m"]);
    expect(c[1]).toMatchObject({ texto: "Cuál es el nombre del miembro", tipo: "Texto corto", repeticion: "Miembro del hogar" });
  });

  it("los cálculos de la opción de cada vuelta entran con su nombre y no con su código", () => {
    const c = citasDisponibles(structure, fila("meses"));
    expect(c.map((x) => x.name)).toEqual(["n_miembros", "programas", "programa_rec_codigo", "programa_rec_nombre"]);
    expect(c.find((x) => x.name === "programa_rec_nombre")?.texto).toBe("Texto de la opción");
    expect(c.find((x) => x.name === "programa_rec_codigo")?.texto).toBe("Código de la opción");
  });

  it("después de una repetición, lo de adentro ya no se ofrece", () => {
    const c = citasDisponibles(structure, fila("comentario")).map((x) => x.name);
    expect(c).toEqual(["n_miembros", "programas"]);
  });

  it("la primera pregunta no tiene nada que citar", () => {
    expect(citasDisponibles(structure, fila("n_miembros"))).toEqual([]);
  });

  it("busca por texto o por código, sin tildes", () => {
    const c = citasDisponibles(structure, fila("meses"));
    expect(filtrarCitas(c, "OPCION").map((x) => x.name)).toEqual(["programa_rec_codigo", "programa_rec_nombre"]);
    expect(filtrarCitas(c, "n_miem").map((x) => x.name)).toEqual(["n_miembros"]);
  });
});

describe("cómo se lee una cita escrita", () => {
  const ctx = contextoDeCitas(structure, fila("parentesco"));

  it("marca la que no existe y la que va fuera de su alcance", () => {
    expect(ctx.resolver("nombre_m")).toEqual({ name: "nombre_m", texto: "Cuál es el nombre del miembro", estado: "ok" });
    expect(ctx.resolver("borrada")).toEqual({ name: "borrada", texto: "borrada", estado: "no-existe" });
    expect(ctx.resolver("comentario").estado).toBe("fuera");
  });

  it("pinta cada ${x} como píldora, conserva el formato y no deja el código crudo", () => {
    const html = htmlConCitas("¿Qué relación tiene **${nombre_m}** con ${ borrada }?", ctx.resolver);
    expect(html).toContain('<strong><span class="pulso-md-cita" contenteditable="false" data-cita="nombre_m" data-estado="ok"');
    expect(html).toContain(">Cuál es el nombre del miembro</span></strong>");
    expect(html).toContain('data-cita="borrada" data-estado="no-existe"');
    expect(html).toContain(">${borrada}</span>");
    expect(html.replace(/<span[^>]*>[^<]*<\/span>/g, "")).not.toContain("${");
  });

  it("el texto de la píldora se escapa", () => {
    const html = htmlConCitas("${x}", (name) => ({ name, texto: "<b>a</b>", estado: "ok" }));
    expect(html).toContain(">&lt;b&gt;a&lt;/b&gt;</span>");
  });

  it("sin contexto pinta igual que antes", () => {
    expect(htmlConCitas("Hola ${nombre_m}")).toBe("Hola ${nombre_m}");
  });

  it("la firma cambia si la pregunta citada cambia de texto o desaparece", () => {
    const antes = firmaDeCitas("${nombre_m}", ctx.resolver);
    expect(firmaDeCitas("${nombre_m}", () => ({ name: "nombre_m", texto: "Nombre", estado: "ok" }))).not.toBe(antes);
    expect(citasEnTexto("${a} y ${ b } y ${a}")).toEqual(["a", "b"]);
  });

  it("el texto corto no lleva signos ni marcas", () => {
    expect(textoDeEtiqueta("¿Cuál es su *edad*?")).toBe("Cuál es su edad");
    expect(textoDeEtiqueta("Nombre:<br>completo")).toBe("Nombre: completo");
  });
});
