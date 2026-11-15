/**
 * QA final de aulas, ítem 6: "De dónde sale la tasa" y la tasa de cada facultad.
 *
 * Medido en hsvg2026 reconstruido:
 * - "Rendimiento que usa el cálculo: La del estudio de referencia…": el rótulo
 *   es masculino y el valor arranca con "La" (de tasa), con dos puntos dobles.
 * - "Se aplica a los 5,263 cursos-horario del marco" con 2,561 elegibles: la
 *   tasa dimensiona sobre los que entran al marco, no sobre las filas leídas.
 * - "15 lo usan dos veces": no dice qué significa (su propio rendimiento
 *   ajusta la tasa además de la función común).
 * - "rindió menos que su tamaño en 14 aulas de el histórico".
 * - "148 aula": el conteo de aulas se recortaba al lado de un nombre largo.
 * - La etiqueta del P25 quedaba cruzada por su propia marca.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { normalizeCalcMuestraHistorico, type CalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { historicoCrudo } from "../../historico/__tests__/historicoFixture";
import { FuenteEfectividadCard } from "../FuenteEfectividadCard";
import { fraseTasaVigente } from "../fraseTasaVigente";

function historico(modo: string): CalcMuestraHistorico {
  const c = historicoCrudo();
  (c as Record<string, unknown>).efectividad_modo = modo;
  return normalizeCalcMuestraHistorico(c)!;
}

const texto = (html: string) => html.replace(/<[^>]+>/g, "");

describe("frase de la tasa vigente", () => {
  it("concuerda y no repite los dos puntos", () => {
    expect(fraseTasaVigente(historico("referencia"))).toBe("la tasa del estudio de referencia, Opinión estudiantil (2025)");
    expect(fraseTasaVigente(historico("promedio"))).toMatch(/^el promedio de los estudios \(\d+ estudios?\)$/);
    expect(fraseTasaVigente(null)).toBeNull();
  });
});

describe("De dónde sale la tasa", () => {
  const props = {
    efectividad: {},
    aulaFrame: [
      { efectividad_fuente: "historico", efectividad_periodo: "2025", included: true },
      { efectividad_fuente: "historico", efectividad_periodo: "2025", included: true },
      { efectividad_fuente: "historico", efectividad_periodo: "2025", included: false },
    ],
    tauDiseno: 0.53,
    puedeReconstruir: true,
    onDeclararTauGlobal: vi.fn(),
    onVolverACalibracion: vi.fn(),
    onReconstruir: vi.fn(),
    historico: historico("referencia"),
  };
  const t = texto(renderToStaticMarkup(<FuenteEfectividadCard {...props} />));

  it("dice la tasa que usa el cálculo con concordancia", () => {
    expect(t).not.toContain("Rendimiento que usa el cálculo: La");
    expect(t).toContain("El cálculo usa la tasa del estudio de referencia, Opinión estudiantil (2025).");
  });

  it("dice a cuántos cursos-horario elegibles se aplica", () => {
    expect(t).toContain("Se aplica a los 2 cursos-horario elegibles del marco.");
    expect(t).not.toContain("3 cursos-horario");
  });
});

describe("tasa de cada facultad y distribución de elegibles", () => {
  const tsx = readFileSync(resolve(__dirname, "../TasaEfectividadFacultadCard.tsx"), "utf8");
  it("sin 'de el' ni 'lo usan dos veces'", () => {
    expect(tsx).not.toMatch(/aulas de`\s*:\s*""\}\s*el histórico/);
    expect(tsx).not.toContain("dos veces");
  });

  it("el conteo de aulas no se recorta y la etiqueta del P25 no la cruza su marca", () => {
    const css = readFileSync(resolve(__dirname, "../distribucionElegibles.css"), "utf8");
    const num = (sel: string, prop: string) => {
      const bloque = css.match(new RegExp(`\\.${sel}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      return Number((bloque.match(new RegExp(`${prop}:\\s*(-?[\\d.]+)px`)) ?? [])[1]);
    };
    const valorAbajo = num("cmv2-distelig-valor", "top") + num("cmv2-distelig-valor", "line-height");
    expect(valorAbajo).toBeLessThanOrEqual(num("cmv2-distelig-p25", "top"));
    expect(css).toMatch(/\.cmv2-distelig-nombre small\s*\{[^}]*flex:\s*none/);
  });
});
