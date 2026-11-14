/**
 * Sustento del dimensionamiento con el histórico (ADR 0146): la columna
 * referencial solo aparece cuando el marco usa hoy el histórico, y con una tasa
 * única declarada el texto lo dice en vez de culpar a la falta de histórico.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CalcMuestraAulasEstrato } from "../../../../../api/calcMuestra";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { SustentoDimensionamientoCard } from "../../aulas/SustentoDimensionamientoCard";
import { rendimientoParaSustento } from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";
import tasaUnica from "./historicoMotorTasaUnica.json";

const filas = [
  { estrato: "Derecho", N: 900, cuota: 200, avg_conglomerado: 24, estadistico_usado: "p25", tau: 0.5, aulas_base: 17, aulas_reemplazo: 9, aulas_total: 26 },
] as unknown as CalcMuestraAulasEstrato[];

describe("sustento con el histórico", () => {
  it("con sello vigente y nada declarado publica el rendimiento; si no, null", () => {
    const vigente = normalizeCalcMuestraHistorico(historicoCrudo())!;
    expect(rendimientoParaSustento(vigente)?.get("derecho")).toEqual({ tasa: 0.57, k: 12 });
    const desfasado = normalizeCalcMuestraHistorico({ ...historicoCrudo(), sello: { estado: "desfasado" } })!;
    expect(rendimientoParaSustento(desfasado)).toBeNull();
    expect(rendimientoParaSustento(normalizeCalcMuestraHistorico(tasaUnica))).toBeNull();
    expect(rendimientoParaSustento(null)).toBeNull();
  });

  it("con el histórico vigente la columna referencial aparece", () => {
    const h = normalizeCalcMuestraHistorico(historicoCrudo())!;
    const html = renderToStaticMarkup(<SustentoDimensionamientoCard filas={filas} historico={h} />);
    expect(html).toContain("Rendimiento sin estandarizar");
  });

  it("con una tasa única declarada no hay columna y el texto dice por qué es la misma", () => {
    const h = normalizeCalcMuestraHistorico(tasaUnica)!;
    const html = renderToStaticMarkup(<SustentoDimensionamientoCard filas={filas} historico={h} />);
    expect(html).not.toContain("Rendimiento sin estandarizar");
    expect(html).toContain("porque se declaró a mano una tasa única");
    expect(html).not.toContain("no declaró un histórico");
  });
});
