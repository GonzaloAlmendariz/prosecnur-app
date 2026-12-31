import { describe, expect, it } from "vitest";

import { camposEnBlanco, mismoContacto, supervisorPropuesto } from "./modeloContacto";

const ambito = (clave: string, unidades: number, supervisor: string) => ({ clave, rotulo: clave, tipo: "distrito" as const, unidades, supervisor });

describe("contacto de confirmación", () => {
  it("propone al supervisor de campo con más unidades, y a nadie si las fichas no llevan supervisor", () => {
    expect(supervisorPropuesto([ambito("a", 4, "Persona 1"), ambito("b", 3, "Persona 2"), ambito("c", 3, "Persona 2")])).toBe("Persona 2");
    expect(supervisorPropuesto([ambito("a", 4, " ")])).toBe("");
  });
  it("dice qué campos salen en blanco", () => {
    expect(camposEnBlanco({ nombre: "Persona 1", telefono: "", correo: " " })).toEqual(["teléfono", "correo"]);
    expect(mismoContacto({ nombre: "A ", telefono: "", correo: "" }, { nombre: "A", telefono: "", correo: "" })).toBe(true);
  });
});
