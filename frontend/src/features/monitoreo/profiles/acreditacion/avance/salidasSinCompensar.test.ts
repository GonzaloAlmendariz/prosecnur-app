import { describe, expect, it } from "vitest";
import type { AcreditacionAdvanceCard } from "./tarjetasDeAvance";
import { tablaDeAcreditacionDelCliente } from "./Salidas";

// Mismo fixture que test-monitoreo-avance-sin-compensar.R: un público en 170 de 100 y otro en 40 de 100.
// "Faltan" no compensa: faltan 60. El cumplimiento lleva la fórmula de las filas, sin techo (D4 del checklist
// de zonas, 2026-11-15): 210 de 200, 105 %.
const tarjeta = (id: string, effective: number, meta: number) =>
  ({ id, actor: id, universe: 300, effective, meta }) as unknown as AcreditacionAdvanceCard;

describe("hoja del cliente de acreditación", () => {
  it("faltan no compensa sobrantes entre públicos y el cumplimiento total es el de las filas", () => {
    const tabla = tablaDeAcreditacionDelCliente([tarjeta("Estudiantes", 170, 100), tarjeta("Docentes", 40, 100)]);
    const total = tabla?.total ?? [];
    expect(String(total[5])).toMatch(/^105/);
    expect(String(total[6])).toBe("60");
    expect(tabla?.filas.map((fila) => String(fila.celdas[5]))).toEqual([expect.stringMatching(/^170/), expect.stringMatching(/^40/)]);
  });

  it("150 de 100 y 50 de 100: cumplimiento total 100 % y faltan 50", () => {
    const tabla = tablaDeAcreditacionDelCliente([tarjeta("Estudiantes", 150, 100), tarjeta("Docentes", 50, 100)]);
    expect(String(tabla?.total?.[5])).toMatch(/^100/);
    expect(String(tabla?.total?.[6])).toBe("50");
  });
});
