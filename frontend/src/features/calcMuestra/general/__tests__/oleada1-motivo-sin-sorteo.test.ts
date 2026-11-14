/**
 * Etapa 1.2 del plan de maquetas (2026-11-13): el motivo de "va por cuotas"
 * nombraba la técnica por su código interno (`no_prob_cuotas`).
 */
import { describe, expect, it } from "vitest";

import { motivoSinSorteo } from "../modelo";

describe("motivoSinSorteo", () => {
  it("nombra la técnica no probabilística por su rótulo, no por el código", () => {
    const motivo = motivoSinSorteo("no_prob_cuotas");
    expect(motivo).not.toContain("no_prob_");
    expect(motivo).toContain('"Muestreo por cuotas"');
  });

  it("nombra por su rótulo la probabilística que el sorteo de elementos no cubre", () => {
    const motivo = motivoSinSorteo("prob_conglomerado_multietapico");
    expect(motivo).not.toContain("prob_conglomerado");
    expect(motivo).toContain('"Por conglomerados"');
    expect(motivo).toContain("marco único");
  });

  it("deja el código tal cual si la técnica no tiene rótulo", () => {
    expect(motivoSinSorteo("tecnica_rara")).toContain('"tecnica_rara"');
  });
});
