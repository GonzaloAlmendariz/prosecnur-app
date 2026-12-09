import { describe, expect, it } from "vitest";
import { disponibilidad, tieneCampanaDeCorreo } from "./modeloDelRail";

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
