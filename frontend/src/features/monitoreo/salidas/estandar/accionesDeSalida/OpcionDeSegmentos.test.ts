import { describe, expect, it } from "vitest";

import type { SegmentoCorte } from "../../../../../api/monitoreoSegmentos";
import { cortesFueraDelInforme, publicosConCortes } from "./OpcionDeSegmentos";

function corte(actor: string, variable: string, aviso: string | null = null): SegmentoCorte {
  return { id: `${actor}-${variable}`, actor, variable, rotulo: variable, aviso } as SegmentoCorte;
}

describe("cortes de Avance por segmento en Salidas", () => {
  // Acreditación Institucional, 2026-12-02: Administrativos tenía su corte
  // declarado, pero la columna no había llegado al marco y Salidas lo omitía
  // sin decir por qué.
  const aviso = "La columna Dependencia no está en el marco de Administrativos: falta en su hoja del universo o el Sheets no se ha vuelto a leer.";
  const estado = { cortes: [corte("Docentes Campus", "Departamento académico"), corte("Administrativos", "Dependencia", aviso)] };

  it("solo ofrece los públicos con cortes que tienen tabla", () => {
    expect(publicosConCortes(estado)).toEqual([{ actor: "Docentes Campus", cortes: 1 }]);
  });

  it("dice qué corte queda fuera del informe y por qué", () => {
    expect(cortesFueraDelInforme(estado)).toEqual([aviso]);
    expect(cortesFueraDelInforme({ cortes: [corte("Docentes Campus", "Departamento académico")] })).toEqual([]);
    expect(cortesFueraDelInforme(null)).toEqual([]);
  });
});
