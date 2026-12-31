import { describe, expect, it } from "vitest";
import { escalaDeDias, proyeccionAlCierre } from "./proyeccionAlCierreModelo";
import type { AcreditacionAdvanceCard } from "./tarjetasDeAvance";

const fechas = ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"];
const capa = (publico: string, valores: number[]) => ({ publico, valores, total: valores.reduce((a, b) => a + b, 0) });
const serie = {
  fechas,
  totales: fechas.map(() => 0),
  capas: [
    capa("Egresados", [90, 1, 1, 0, 0, 2, 2, 1]),
    capa("Estudiantes", [0, 7, 7, 7, 7, 7, 7, 7]),
  ],
};
const tarjeta = (actor: string, effective: number, meta: number | null) => ({ id: actor, actor, effective, meta, universe: 500 }) as AcreditacionAdvanceCard;

describe("proyección de cada público al cierre", () => {
  it("compara los días que necesita con los que quedan y pone primero a quien no llega", () => {
    const lectura = proyeccionAlCierre(
      [tarjeta("Estudiantes", 93, 100), tarjeta("Egresados", 97, 104), tarjeta("Docentes", 80, 80)],
      serie,
      "2026-12-11",
    );
    expect(lectura?.restantes).toBe(1);
    expect(lectura?.publicos.map((item) => [item.publico, item.llegada, item.dias])).toEqual([
      // 7 efectivas en los últimos 7 días: el pico de 90 del primer día no entra.
      ["Egresados", "no-llega", 7],
      ["Estudiantes", "llega", 1],
      ["Docentes", "cumplida", 0],
    ]);
    expect(lectura?.noLlegan).toBe(1);
  });

  it("un público con meta y sin ninguna efectiva no desaparece de la lista", () => {
    const lectura = proyeccionAlCierre([tarjeta("Administrativos", 0, 30), tarjeta("Egresados", 97, 104)], serie, "2026-12-20");
    expect(lectura?.publicos[0]).toMatchObject({ publico: "Administrativos", llegada: "sin-ritmo", dias: null, necesario: 3 });
  });

  it("sin cierre, sin metas o con dos días de campo no proyecta", () => {
    expect(proyeccionAlCierre([tarjeta("Egresados", 97, 104)], serie, null)).toBeNull();
    expect(proyeccionAlCierre([tarjeta("Egresados", 97, null)], serie, "2026-12-11")).toBeNull();
    expect(proyeccionAlCierre([tarjeta("Egresados", 97, 104)], { ...serie, fechas: fechas.slice(0, 2) }, "2026-12-11")).toBeNull();
  });

  it("con el cierre pasado no quedan días ni ritmo necesario", () => {
    const lectura = proyeccionAlCierre([tarjeta("Egresados", 97, 104)], serie, "2026-12-08");
    expect(lectura?.restantes).toBe(0);
    expect(lectura?.publicos[0]).toMatchObject({ llegada: "no-llega", necesario: null });
  });

  it("la escala tiene tope para que un público casi detenido no aplaste a los demás", () => {
    const lectura = proyeccionAlCierre([tarjeta("Egresados", 97, 900), tarjeta("Estudiantes", 93, 100)], serie, "2026-12-11");
    expect(escalaDeDias(lectura!)).toBe(14);
  });
});
