import { describe, expect, it } from "vitest";
import { recorridoDeCampana } from "./recorridoDeCampana";

const TIPOS = ["aulas", "correo", "telefonica", "territorial"] as const;

describe("recorridoDeCampana", () => {
  it("el paso de las pestañas habla de la etapa abierta", () => {
    for (const tipo of TIPOS) {
      const textos = (etapa: string) => recorridoDeCampana(tipo, etapa).map((p) => p.texto).join(" ");
      expect(textos("preparacion")).toContain("Se trabajan de arriba abajo");
      expect(textos("seguimiento")).not.toContain("Se trabajan de arriba abajo");
      expect(textos("seguimiento")).toContain("Cada pestaña es una parte de esta etapa");
    }
  });
});
