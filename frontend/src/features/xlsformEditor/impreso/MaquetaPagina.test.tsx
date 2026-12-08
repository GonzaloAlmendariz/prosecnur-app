// El esquema de página responde a cada opción y se parece al PDF. Mata: un esquema decorativo que no cambia con las
// opciones, o que dibuja algo distinto de lo que imprime el motor (hallazgo 13 de la guía de ejemplos).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_PDF_DIALOG_STATE as D, type PdfDialogState } from "../shell/pdfExportPreference";
import { MaquetaPagina } from "./MaquetaPagina";

const html = (e: Partial<PdfDialogState>, hayMatrices = true) => renderToStaticMarkup(<MaquetaPagina estado={{ ...D, ...e }} hayMatrices={hayMatrices} />);
const recuadrosNumero = (h: string) => (h.match(/data-recuadro-numero/g) ?? []).length;

describe("esquema de la primera página", () => {
  it("cada opción cambia el dibujo", () => {
    const base = html({ columns: 2 });
    expect(html({ columns: 1 })).not.toBe(base);
    expect(html({ matrixLayout: "column" })).not.toBe(base);
    expect(html({ defaultIntro: false })).not.toBe(base);
    expect(html({ likertHorizontal: false })).not.toBe(base);
    expect(html({}, false)).not.toBe(base);
  });

  it("Automáticas se dibuja como Dos columnas, igual que el motor cuando todo cabe en media página", () => {
    expect(html({ columns: "auto" })).toBe(html({ columns: 2 }));
  });

  it('la portada dibuja "institución, periodo" sin punto medio y el bloque de control sólo si están puestos', () => {
    const base = html({});
    expect(base).not.toContain("Encuestador:");
    const conPortada = html({ institution: "Equipo de campo", period: "2026-2", controlBlock: true });
    expect(conPortada).toContain("Equipo de campo, 2026-2");
    expect(conPortada).not.toContain("·");
    expect(conPortada).toContain("Encuestador:");
    expect(conPortada).toContain("Supervisor:");
    expect(html({ period: "2026-2" })).toContain(">2026-2<");
  });

  it("los recuadros de N.º aparecen sólo con el número de cuestionario", () => {
    expect(recuadrosNumero(html({ showQuestionnaireNumber: true }))).toBe(4);
    expect(recuadrosNumero(html({ showQuestionnaireNumber: false }))).toBe(0);
  });
});
