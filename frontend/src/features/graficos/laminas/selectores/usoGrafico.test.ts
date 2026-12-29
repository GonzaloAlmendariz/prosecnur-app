import { describe, expect, it } from "vitest";
import { CATALOGO_GRAFICOS } from "../../iconos/catalogoTipos.generated";
import { USO_GRAFICO } from "./usoGrafico";

describe("uso de cada gráfico en la ficha", () => {
  it("cada entrada es de un tipo del catálogo y trae sus tres líneas como oración", () => {
    const tipos = new Set(CATALOGO_GRAFICOS.map((g) => g.name));
    for (const [tipo, uso] of Object.entries(USO_GRAFICO)) {
      expect(tipos.has(tipo), tipo).toBe(true);
      for (const linea of Object.values(uso)) expect(linea, tipo).toMatch(/^[A-ZÁÉÍÓÚ].*[^.]\.$/);
    }
  });
  it("vale para cualquier estudio: ninguna línea nombra un público ni un tema", () => {
    expect(JSON.stringify(USO_GRAFICO)).not.toMatch(/docente|estudiante|egresado|medio|carrera|acreditaci/i);
  });
});
