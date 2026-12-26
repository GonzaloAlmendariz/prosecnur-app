import { describe, expect, it } from "vitest";

import { detalleDeFichas } from "./ArchivosDelBarrido";
import { textoDeLosCasos } from "./SheetsDelBarrido";

describe("Entrega al equipo, textos de cada salida", () => {
  it("las fichas dicen cuántas salen o por qué no hay ninguna", () => {
    expect(detalleDeFichas(1, false, "")).toBe("1 ficha en A4 con los casos por cuota, el guion y los estados");
    expect(detalleDeFichas(10, false, "")).toContain("10 fichas en A4, una por operador");
    expect(detalleDeFichas(0, false, "Sin operadores.")).toBe("Sin operadores.");
    expect(detalleDeFichas(0, true, "")).toBe("Leyendo el reparto");
  });

  it("el Sheets dice qué datos personales lleva antes de crearlo", () => {
    expect(textoDeLosCasos(null, false)).toBe("Leyendo los casos de la campaña.");
    const resumen = { disponible: true, casos: 1, muestra: 1, respaldo: 0, respaldoFuera: 0, responsables: 1 } as Parameters<typeof textoDeLosCasos>[0];
    expect(textoDeLosCasos(resumen, true)).toMatch(/^1 fila con el código, el nombre, los teléfonos/);
  });
});
