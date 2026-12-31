import { describe, expect, it } from "vitest";
import type { Slide } from "../../../api/graficos";
import type { ValidationIssue } from "../usePlanValidator";
import { revisionPrevia, rotuloRevision } from "./modeloRevision";
import { omitidasPorValidador, omitidaPorFallo, planSinOmitidas, textoOmitidas } from "./omisionExportacion";

const lamina = (id: string, titulo: string): Slide => ({ id, tipo: "p_slide_un_grafico", payload: { titulo } } as unknown as Slide);
const slides = [lamina("a", "Portada"), lamina("b", "Sexo"), lamina("c", "Satisfacción")];
const error = (slideId: string, message: string): ValidationIssue => ({ severity: "error", code: "slot-empty", message, slideId } as ValidationIssue);
const aviso = (slideId: string | undefined, message: string): ValidationIssue => ({ severity: "warning", code: "titulo-vacio", message, slideId } as ValidationIssue);
const vacia = { slides, issues: [], resumenes: {}, colores: [], previos: [], plan: [], equivalencias: [] };

describe("revisión previa por lámina", () => {
  it("sin nada que revisar no lista láminas y la cabecera lo dice", () => {
    const r = revisionPrevia(vacia);
    expect(r.laminas).toEqual([]);
    expect(r.total).toBe(0);
    expect(rotuloRevision(r.total)).toBe("Sin pendientes");
  });

  // Mata: que los problemas sigan repartidos en listas por tipo y el analista tenga que buscar la lámina.
  it("junta por lámina, en el orden del índice, y deja primero lo que no se dibuja", () => {
    const r = revisionPrevia({
      ...vacia,
      issues: [aviso("c", "Lámina 3, “Satisfacción”: el título está vacío"), error("c", "Lámina 3, “Satisfacción”: el espacio \"Izquierda\" no tiene gráfico.")],
      colores: [{ slideId: "b", pregunta: "Sexo", faltan: 2, lista: "Mujer / Hombre" }],
      resumenes: { b: { estado: null, partes: 1, avisos: 1, avisosTexto: ["Lámina 9, “Sexo”: se achicó la letra del eje"] } },
    });
    expect(r.laminas.map((l) => [l.posicion, l.titulo, l.puntos.map((p) => p.tipo)])).toEqual([
      [2, "Sexo", ["colores", "motor"]],
      [3, "Satisfacción", ["omite", "revisar"]],
    ]);
    expect(r.laminas[1].puntos[0].texto).toBe("El espacio \"Izquierda\" no tiene gráfico.");
    expect(r.laminas[0].puntos[0].texto).toBe("Sexo: faltan 2 colores en \"Mujer / Hombre\"");
    expect(r.omitidas).toBe(1);
    expect(r.total).toBe(2);
    expect(rotuloRevision(r.total)).toBe("2 por revisar");
  });

  it("lo que no es de una lámina va al informe y cuenta", () => {
    const r = revisionPrevia({ ...vacia, issues: [aviso(undefined, "Una paleta tiene colores muy parecidos")], plan: ["La población antigua se convirtió"], previos: ["Faltan datos de la ficha"] });
    expect(r.informe).toEqual(["Una paleta tiene colores muy parecidos", "Faltan datos de la ficha", "La población antigua se convirtió"]);
    expect(r.total).toBe(3);
  });

  it("los avisos previos del motor se cruzan con la lámina por su número", () => {
    const r = revisionPrevia({ ...vacia, previos: ["Lámina 2, “Sexo”: la base es menor que 30"] });
    expect(r.laminas.map((l) => [l.id, l.puntos])).toEqual([["b", [{ tipo: "revisar", texto: "La base es menor que 30" }]]]);
  });

  it("los códigos resumidos en una acción no se listan uno por uno", () => {
    const issues = [{ ...aviso("b", "Lámina 2: se lee de la base estudiantes"), code: "var-base-implicita" } as ValidationIssue];
    expect(revisionPrevia({ ...vacia, issues, resumidos: new Set(["var-base-implicita"]) }).total).toBe(0);
    expect(revisionPrevia({ ...vacia, issues }).total).toBe(1);
  });
});

describe("exportar sin bloquear", () => {
  it("las láminas con error del plan se omiten, una vez cada una, con su posición en el informe", () => {
    const o = omitidasPorValidador(slides, [error("c", "Lámina 3, “Satisfacción”: falta la pregunta"), error("c", "Lámina 3, “Satisfacción”: falta la pregunta"), aviso("b", "x")]);
    expect(o).toEqual([{ id: "c", posicion: 3, titulo: "Satisfacción", motivo: "Falta la pregunta" }]);
  });

  it("el plan que sale no trae las omitidas y conserva lo demás", () => {
    const plan = { slides, rotulos_cortos: { preguntas: {} } } as never;
    const salida = planSinOmitidas(plan, [{ id: "b" }]);
    expect(salida.slides.map((s) => s.id)).toEqual(["a", "c"]);
    expect((salida as { rotulos_cortos?: unknown }).rotulos_cortos).toEqual({ preguntas: {} });
    expect(planSinOmitidas(plan, [])).toBe(plan);
  });

  it("una lámina que hizo fallar al motor se nombra por su posición en el informe", () => {
    expect(omitidaPorFallo(slides, "b", "su gráfico no se puede dibujar")).toEqual({ id: "b", posicion: 2, titulo: "Sexo", motivo: "Su gráfico no se puede dibujar" });
    expect(omitidaPorFallo(slides, "z", "x")).toBeNull();
  });

  it("el texto concuerda con el número", () => {
    expect(textoOmitidas(1, "se-omite")).toBe("1 lámina no se dibuja y se omite");
    expect(textoOmitidas(3, "se-omitio")).toBe("Se omitieron 3 láminas");
    expect(textoOmitidas(0, "se-omite")).toBe("");
  });
});

describe("avisos del motor con láminas omitidas", () => {
  it("el número del archivo pasa a ser el del índice", async () => {
    const { renumerarAvisos } = await import("./omisionExportacion");
    const completo = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const exportado = [{ id: "a" }, { id: "c" }];
    expect(renumerarAvisos(["Lámina 2, “Satisfacción”: se achicó la letra", "Sin lámina"], exportado, completo))
      .toEqual(["Lámina 3, “Satisfacción”: se achicó la letra", "Sin lámina"]);
    expect(renumerarAvisos(["Lámina 2, x"], completo, completo)).toEqual(["Lámina 2, x"]);
  });
});

// Verificación del frente C: el validador numera en el plan que se manda, sin las omitidas. Sin renumerar, el aviso de la
// lámina 3 caía en la 2, que es justo la omitida.
describe("avisos de la validación con láminas omitidas", () => {
  it("se renumeran al índice y quedan en su lámina", async () => {
    const { renumerarAvisos } = await import("./omisionExportacion");
    const exportado = [slides[0], slides[2]];
    const previos = renumerarAvisos(["Lámina 2, \"Satisfacción\": el eje se recortó"], exportado, slides);
    const r = revisionPrevia({ ...vacia, previos });
    expect(r.laminas.map((l) => l.id)).toEqual(["c"]);
  });

  it("una lámina repartida es un dato: no suma a los pendientes, y con vista previa manda lo que se dibujó", () => {
    const args = { modo: "var", vars: ["a", "b", "c", "d", "e", "f", "g"] };
    const slide = { id: "r", tipo: "p_slide_1_grafico", payload: { titulo: "Batería", grafico: { graficador: "p_barras_multiapiladas", args } } } as unknown as Slide;
    const r = revisionPrevia({ ...vacia, slides: [slide] });
    expect(r.repartidas).toEqual([{ id: "r", posicion: 1, titulo: "Batería", salen: 2 }]);
    expect(r.total).toBe(0);
    expect(revisionPrevia({ ...vacia, slides: [slide], resumenes: { r: { estado: null, partes: 3, avisos: 0 } } }).repartidas[0].salen).toBe(3);
  });
});
