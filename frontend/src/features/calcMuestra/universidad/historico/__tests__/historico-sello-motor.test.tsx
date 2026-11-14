// @vitest-environment happy-dom
/**
 * Sello declarado con el payload REAL del motor. Los dos JSON los emitió
 * `calc_muestra_historico_publicar()` (api/R/calc_muestra_historico_estudios.R)
 * serializado como Plumber (`auto_unbox`, `na = "null"`), con dos estudios y
 * dos facultades sintéticas: uno con `fuente = "tau_global"` (tasa única) y
 * otro con un sello sin origen que no coincide con la referencia (sello
 * anterior). El motor marca cada facultad con `aplicado = FALSE` y
 * `declarado = TRUE`, y conserva el `multiplicador` que daría el histórico.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { RendimientoPorFacultadPanel } from "../RendimientoPorFacultadPanel";
import { avisoDelSello, rendimientoParaSustento } from "../historicoModel";
import tasaUnica from "./historicoMotorTasaUnica.json";
import selloAnterior from "./historicoMotorSelloAnterior.json";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pintar(el: ReactElement): HTMLDivElement {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(el));
  return c;
}

/** Texto de cada celda de la fila de una facultad, en orden de columnas. */
function fila(c: HTMLElement, facultad: string): string[] {
  const tr = [...c.querySelectorAll("tbody tr")].find((r) => r.textContent?.includes(facultad));
  return [...(tr?.querySelectorAll("td") ?? [])].map((td) => td.textContent?.trim() ?? "");
}
const encabezados = (c: HTMLElement) => [...c.querySelectorAll("thead th")].map((th) => th.textContent?.trim());

describe("sello declarado con el payload del motor", () => {
  it("tasa única: Usa muestra la tasa declarada y el ajuste es el que daría el histórico", () => {
    const h = normalizeCalcMuestraHistorico(tasaUnica)!;
    expect(h.sello).toMatchObject({ estado: "declarado", declaracion: "tasa_unica", tasa_unica: 0.5 });
    expect(h.efectividad_por_facultad!.facultades[0]!.usa).toMatchObject({ aplicado: false, declarado: true });
    const c = pintar(<RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={() => undefined} />);
    expect(encabezados(c).slice(0, 3)).toEqual(["Facultad", "Usa", "Ajuste que daría el histórico"]);
    const derecho = fila(c, "Derecho");
    expect(derecho[1]).toBe("50.0 %");
    // La celda trae el F del histórico (1.13), no el "1" de lo no aplicado.
    expect(derecho[2]).toBe("1.13");
    expect(avisoDelSello(h.sello)!.texto).toBe("El marco usa una sola tasa para todas las facultades (50.0 %), declarada a mano.");
    expect(rendimientoParaSustento(h)).toBeNull();
  });

  it("sello anterior: las dos columnas dicen lo que daría el histórico", () => {
    const h = normalizeCalcMuestraHistorico(selloAnterior)!;
    expect(h.sello).toMatchObject({ declaracion: "sello_anterior", tasa_unica: null });
    const c = pintar(<RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={() => undefined} />);
    expect(encabezados(c).slice(0, 3)).toEqual(["Facultad", "Daría el histórico", "Ajuste que daría el histórico"]);
    const derecho = fila(c, "Derecho");
    expect(derecho[1]).toBe("63.3 %");
    expect(derecho[2]).toBe("1.13");
    expect(avisoDelSello(h.sello)!.reconstruir).toBe(true);
    expect(rendimientoParaSustento(h)).toBeNull();
  });

  it("desde la ronda 4 el motor manda también motivo declarado: se lee igual", () => {
    const crudo = JSON.parse(JSON.stringify(tasaUnica)) as { efectividad_por_facultad: { facultades: Array<{ usa: Record<string, unknown> }> } };
    for (const f of crudo.efectividad_por_facultad.facultades) {
      f.usa.motivo = "declarado";
      delete f.usa.declarado;
    }
    const h = normalizeCalcMuestraHistorico(crudo)!;
    expect(h.efectividad_por_facultad!.facultades[0]!.usa.declarado).toBe(true);
    const c = pintar(<RendimientoPorFacultadPanel historico={h} ocupado={false} onElegir={() => undefined} />);
    expect(fila(c, "Derecho")[2]).toBe("1.13");
  });
});
