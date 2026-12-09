import { describe, expect, it } from "vitest";
import { correoDelEstudio, disponibilidad, tieneCampanaDeCorreo } from "./modeloDelRail";

describe("Control › Correo en Multiactor", () => {
  it("existe con una campaña de correo de Material aunque no haya audiencia", () => {
    const deMaterial = tieneCampanaDeCorreo([{ tipo: "correo", archived: false }]);
    expect(deMaterial).toBe(true);
    expect(disponibilidad({ correo: deMaterial, barrido: false })("control", "correo")).toBe(true);
  });

  it("una campaña archivada o de otro tipo no la abre", () => {
    expect(tieneCampanaDeCorreo([{ tipo: "correo", archived: true }, { tipo: "telefonica", archived: false }])).toBe(false);
    expect(disponibilidad({ correo: false, barrido: false })("control", "correo")).toBe(false);
  });

  it("mientras no se sabe, se ofrece", () => {
    expect(disponibilidad({ correo: null, barrido: null })("control", "correo")).toBe(true);
  });
});

describe("correoDelEstudio", () => {
  it("un sí basta; sin sí, una respuesta que falta deja la capacidad sin saber", () => {
    expect(correoDelEstudio(false, true)).toBe(true);
    expect(correoDelEstudio(true, null)).toBe(true);
    // Backend sin registro de campañas: no se oculta Correo por eso.
    expect(correoDelEstudio(false, null)).toBeNull();
    expect(correoDelEstudio(null, null)).toBeNull();
    expect(correoDelEstudio(false, false)).toBe(false);
  });
});
