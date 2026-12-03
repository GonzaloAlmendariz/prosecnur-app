// @vitest-environment happy-dom
// Mata: un enunciado escrito en la ficha que sale al XLSForm con un salto de línea al final, porque el contenteditable
// envuelve el texto en un <div> o deja un <br> de cierre (recorrido de la capacitación, 2026-12-03).
import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./MarkdownField";

describe("htmlToMarkdown", () => {
  it("no deja el salto final del bloque del editor", () => {
    expect(htmlToMarkdown("<div>¿Acepta participar en la encuesta?</div>")).toBe("¿Acepta participar en la encuesta?");
    expect(htmlToMarkdown("¿Cuántos años tiene?<br>")).toBe("¿Cuántos años tiene?");
  });

  it("conserva los saltos de adentro y el formato", () => {
    expect(htmlToMarkdown("<div>Primera línea</div><div><b>Segunda</b></div>")).toBe("Primera línea\n**Segunda**");
  });
});
