// @vitest-environment happy-dom
// Mata: un enunciado escrito en la ficha que sale al XLSForm con un salto de línea al final, porque el contenteditable
// envuelve el texto en un <div> o deja un <br> de cierre (recorrido de la capacitación, 2026-12-03).
import { describe, expect, it } from "vitest";
import { firmaDeCitas, htmlConCitas } from "../helpers/citasTexto";
import { firmaDelDom, htmlToMarkdown } from "./MarkdownField";

describe("htmlToMarkdown", () => {
  it("no deja el salto final del bloque del editor", () => {
    expect(htmlToMarkdown("<div>¿Acepta participar en la encuesta?</div>")).toBe("¿Acepta participar en la encuesta?");
    expect(htmlToMarkdown("¿Cuántos años tiene?<br>")).toBe("¿Cuántos años tiene?");
  });

  it("conserva los saltos de adentro y el formato", () => {
    expect(htmlToMarkdown("<div>Primera línea</div><div><b>Segunda</b></div>")).toBe("Primera línea\n**Segunda**");
  });
});

// Mata: una cita que en la ficha se ve como píldora pero que se guarda con el texto de la pregunta en vez de `${x}`.
describe("htmlToMarkdown con citas", () => {
  it("la píldora vuelve a ser ${nombre}, dentro del formato y junto al texto", () => {
    const resolver = (name: string) => ({ name, texto: "Nombre del miembro", estado: "ok" as const });
    const md = "¿Qué relación tiene **${nombre_m}** con el jefe o jefa del hogar?";
    expect(htmlToMarkdown(htmlConCitas(md, resolver))).toBe(md);
    expect(htmlToMarkdown('Edad de <span data-cita="borrada" contenteditable="false">${borrada}</span>')).toBe("Edad de ${borrada}");
    // El espacio de ancho cero que deja el editor detrás de la píldora no llega al XLSForm.
    expect(htmlToMarkdown('Pregunte por <span data-cita="x" contenteditable="false">X</span>​ y anote')).toBe("Pregunte por ${x} y anote");
  });

  // Mata: una cita que se inserta al inicio del campo porque el editor se repintó mientras la lista estaba abierta (el
  // texto sin citas cambió la firma y el repintado dejó el cursor guardado en el principio).
  it("el editor se repinta solo cuando las píldoras a la vista no son las que tocan", () => {
    const resolver = (name: string) =>
      name === "borrada"
        ? { name, texto: name, estado: "no-existe" as const }
        : { name, texto: "Nombre del miembro", estado: "ok" as const };
    const el = document.createElement("div");
    const pintar = (md: string) => {
      el.innerHTML = htmlConCitas(md, resolver);
      return firmaDelDom(el);
    };
    for (const md of ["Sin citas", "¿Edad de ${nombre_m}?", "${nombre_m} y ${borrada} y ${nombre_m}"]) {
      expect(pintar(md)).toBe(firmaDeCitas(md, resolver));
    }
    el.innerHTML = "¿Sexo de ${nombre_m}?";
    expect(firmaDelDom(el)).not.toBe(firmaDeCitas("¿Sexo de ${nombre_m}?", resolver));
    el.innerHTML = "¿Cuál es el sexo de ";
    expect(firmaDelDom(el)).toBe(firmaDeCitas("¿Cuál es el sexo de", resolver));
  });
});
