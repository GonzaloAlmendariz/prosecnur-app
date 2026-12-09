import { describe, expect, it } from "vitest";

import { ofrecerInstrumentoDelEstudio } from "./instrumentoDelEstudio";

const instrumento = { file_id: "f1", nombre: "acnurcg-instrumento.xlsx", base: "Base 1", n_questions: 66 };

describe("ofrecerInstrumentoDelEstudio (hallazgo 12 de la auditoría visual)", () => {
  it("con sólo un borrador de 1 pregunta, se ofrece el instrumento de 66", () => {
    expect(ofrecerInstrumentoDelEstudio(instrumento, [{ source: null, nQuestions: 1 }])).toBe(true);
  });

  it("con la biblioteca vacía también se ofrece", () => {
    expect(ofrecerInstrumentoDelEstudio(instrumento, [])).toBe(true);
  });

  it("si un formulario ya viene de ese archivo, no", () => {
    const forms = [{ source: { kind: "xlsform", original_name: "ACNURCG-instrumento.xlsx" }, nQuestions: 60 }];
    expect(ofrecerInstrumentoDelEstudio(instrumento, forms)).toBe(false);
  });

  it("si ya hay un formulario tan grande como el instrumento, no se le discute", () => {
    expect(ofrecerInstrumentoDelEstudio(instrumento, [{ source: null, nQuestions: 70 }])).toBe(false);
  });

  it("sin instrumento, o con uno sin preguntas, no", () => {
    expect(ofrecerInstrumentoDelEstudio(null, [])).toBe(false);
    expect(ofrecerInstrumentoDelEstudio({ ...instrumento, n_questions: 0 }, [])).toBe(false);
  });
});

describe("ofrecerInstrumentoDelEstudio con la base ligada a un formulario de la biblioteca", () => {
  // Recorrido entre módulos (2026-12-09): Carga guardó el formulario del editor como
  // "satisfaccion_de_usuarios_2026.xlsx" y contó 13 preguntas (con inicio, fin y el cálculo) contra las 10 del
  // editor; la biblioteca ofrecía "abrir el instrumento del estudio", que era el mismo formulario.
  const ligado = { file_id: "f2", nombre: "satisfaccion_de_usuarios_2026.xlsx", base: "default", n_questions: 13, form_id: "form-a" };

  it("si el formulario dueño de la revisión está en la biblioteca, no se ofrece", () => {
    const forms = [{ id: "form-a", source: { kind: "xlsform", original_name: "satisfaccion_xlsform.xlsx" }, nQuestions: 10 }];
    expect(ofrecerInstrumentoDelEstudio(ligado, forms)).toBe(false);
  });

  it("si el formulario dueño ya no está (se borró), se sigue ofreciendo", () => {
    const forms = [{ id: "otro", source: null, nQuestions: 1 }];
    expect(ofrecerInstrumentoDelEstudio(ligado, forms)).toBe(true);
  });
});
