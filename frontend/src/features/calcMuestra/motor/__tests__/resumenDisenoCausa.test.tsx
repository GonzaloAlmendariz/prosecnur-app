/**
 * Checklist datos aulas 2026-11-15, ítem 2b: con las cuatro cifras del cálculo
 * "Por recalcular", la cabecera repetía cuatro veces "Las aulas base deben
 * derivarse de cuota, divisor y tau acreditados.; propuesta tomada de la
 * selección ejecutada". La causa va una sola vez, en lenguaje llano y sin la
 * jerga del motor (tau es la tasa de efectividad).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CalcMuestraAulasState,
  CalcMuestraComponente,
  CalcMuestraEstudio,
  CalcMuestraResultado,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { causaDelResultado, ResumenDiseno } from "../ResumenDiseno";
import type { MotorEfectivo } from "../usePerfilEfectivo";

const normalizeDistribution = vi.hoisted(() => vi.fn());

vi.mock("../../../../api/calcMuestraDistribucionI19", () => ({
  normalizeCalcMuestraDistribucionI19: normalizeDistribution,
}));
vi.mock("../../store", () => ({
  useMotorStore: (selector: (state: unknown) => unknown) => selector({
    resetCanon: () => {},
    decisiones: { escenario: "e1", opcionalesActivos: [] },
  }),
}));

const MENSAJE_R = "Las aulas base deben derivarse de cuota, divisor y tau acreditados.";
const CAUSA = "Las aulas por facultad no coinciden con la cuota, los alumnos por curso-horario y la tasa de efectividad vigentes; recalcula en Cálculo.";

const componente = {
  id: "component-p1",
  actor_id: "estudiantes_universidad",
  tecnica: "prob_conglomerado_multietapico",
  resultado: { n_objetivo: 37, n_operativo: 44, distribucion_universitaria: { raw: true } } as unknown as CalcMuestraResultado,
} as CalcMuestraComponente;

function render() {
  return renderToStaticMarkup(
    <ResumenDiseno
      motor={{ perfil: { nombre: "Universidad", esEjemplo: false }, usaProyecto: true, marcaFuente: "Proyecto activo", tocado: false } as MotorEfectivo}
      estudio={{ componentes: [componente] } as CalcMuestraEstudio}
      workspace={{ aulas_config: { criterios_seleccion: { byVariable: {} } }, motor_recorrido: { decisiones: { escenario: "e1" } } } as unknown as CalcMuestraWorkspace}
      aulasState={{ frame: { frame_hash: "f", criterios_seleccion: { byVariable: {} } } } as unknown as CalcMuestraAulasState}
    />,
  );
}

const ocurrencias = (texto: string, aguja: string) => texto.split(aguja).length - 1;

beforeEach(() => normalizeDistribution.mockReset());

describe("causa del resultado por recalcular (datos aulas, 2b)", () => {
  it("traduce la razón del motor por su código, sin tau ni puntuación doble", () => {
    expect(causaDelResultado({
      kind: "invalid",
      reasons: [MENSAJE_R],
      backend_reasons: [{ code: "design_divisor_ch_required_mismatch", message: MENSAJE_R, details: {} }],
    })).toBe(CAUSA);
    expect(causaDelResultado({
      kind: "invalid",
      reasons: [{ code: "design_divisor_ch_required_mismatch", message: MENSAJE_R }],
    })).toBe(CAUSA);
  });

  it("una razón sin traducción conserva su texto, sin tau", () => {
    const causa = causaDelResultado({ kind: "invalid", reasons: ["La firma no acredita el tau de la facultad."] });
    expect(causa).not.toMatch(/\btau\b/i);
    expect(causa).toContain("tasa de efectividad");
  });

  it("la cabecera dice la causa una sola vez y no en cada celda", () => {
    normalizeDistribution.mockReturnValue({
      kind: "invalid",
      reasons: [MENSAJE_R],
      backend_reasons: [{ code: "design_divisor_ch_required_mismatch", message: MENSAJE_R, details: {} }],
    });
    const html = render();
    expect(ocurrencias(html, CAUSA)).toBe(1);
    expect(html).not.toMatch(/\btau\b/i);
    expect(html).not.toContain(".;");
    for (const label of ["Muestra objetivo", "Sobremuestra operativa", "Se dimensiona con", "Aulas que pide el cálculo"]) {
      const inicio = html.lastIndexOf('<div class="rec-resumen-item"', html.indexOf(`<small>${label}</small>`));
      const celda = html.slice(inicio, html.indexOf("</div>", html.indexOf(`<small>${label}</small>`)));
      expect(celda, label).toContain(">Por recalcular<");
      expect(celda, label).not.toContain("recalcula en Cálculo");
    }
  });
});
