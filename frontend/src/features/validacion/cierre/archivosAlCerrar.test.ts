import { describe, expect, it } from "vitest";
import { archivosQueSeGeneranAlCerrar } from "./archivosAlCerrar";

describe("archivosQueSeGeneranAlCerrar (V-17)", () => {
  it("junta los archivos del cierre sin generar; el paquete conserva su línea", () => {
    const claves = archivosQueSeGeneranAlCerrar([
      { clave: "base_limpia", estado: "no_generado" },
      { clave: "registro", estado: "no_generado" },
      { clave: "revision", estado: "no_generado" },
      { clave: "paquete_metodologico", estado: "no_generado" },
    ]);
    expect([...claves]).toEqual(["base_limpia", "registro", "revision"]);
  });

  it("con uno solo sin generar, o ya generados, cada fila dice lo suyo", () => {
    expect(archivosQueSeGeneranAlCerrar([
      { clave: "base_limpia", estado: "al_dia" },
      { clave: "registro", estado: "no_generado" },
      { clave: "revision", estado: "desactualizado" },
    ]).size).toBe(0);
    expect(archivosQueSeGeneranAlCerrar([]).size).toBe(0);
  });
});
