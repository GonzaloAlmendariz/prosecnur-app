// @vitest-environment happy-dom
/**
 * La meta en pantalla (motor 4e4a7fdfc): columna "Meta" en la tabla de
 * estudios y las cuatro cifras de la lectura con los rótulos decididos. Un
 * estudio con meta y otro sin ella: lo que falta dice su causa, nunca 0 ni
 * "0 %". La meta por facultad va en la lectura, no junto al rendimiento.
 */
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { EstudiosAnterioresPanel } from "../EstudiosAnterioresPanel";
import { RendimientoPorFacultadPanel } from "../RendimientoPorFacultadPanel";
import { CifrasDeLaLectura } from "../CifrasDeLaLectura";
import { avisoAulasSinObservar, cifrasDeLectura, metaPorFacultad, textoAjuste, advertenciasVisibles } from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pintar(el: ReactElement): HTMLDivElement {
  const c = document.createElement("div");
  document.body.appendChild(c);
  act(() => createRoot(c).render(el));
  return c;
}

function crudo() {
  const c = historicoCrudo();
  const [a, b] = c.estudios as Array<Record<string, unknown>>;
  Object.assign(a!, {
    meta: 800, meta_origen: "diseno", logrado: 421, logrado_origen: "cadena_efectividad",
    diferencia_meta: -379, cumplimiento: 421 / 800, sobremuestra_planificada: 920,
    aulas_sin_observar: 3, lectura_incompleta: true,
  });
  Object.assign(b!, {
    meta: null, meta_origen: "sin_dato", logrado: 980, logrado_origen: "encuentros",
    diferencia_meta: null, cumplimiento: null, aulas_sin_observar: 0, lectura_incompleta: false,
  });
  const ef = c.efectividad_por_facultad as Record<string, unknown>;
  const facs = ef.facultades as Array<Record<string, unknown>>;
  Object.assign((facs[0]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: 400, meta_logradas: 372, meta_k: 18, meta_motivo: null });
  Object.assign((facs[1]!.por_estudio as Array<Record<string, unknown>>)[0]!, { meta: null, meta_logradas: null, meta_k: null, meta_motivo: "sin_cuota" });
  return c;
}
const h = () => normalizeCalcMuestraHistorico(crudo())!;

describe("cifras de la lectura", () => {
  it("con meta del diseño", () => {
    expect(cifrasDeLectura(h().estudios[0]!).map((c) => [c.rotulo, c.valor])).toEqual([
      ["Meta del estudio", "800"],
      ["Encuestas efectivas logradas", "421"],
      ["Diferencia con la meta", "−379"],
      ["Cumplimiento de la meta", "421 (52.6 %)"],
    ]);
  });

  it("sin meta: la causa, nunca 0", () => {
    const valores = cifrasDeLectura(h().estudios[1]!).map((c) => [c.rotulo, c.valor]);
    expect(valores).toEqual([
      ["Meta del estudio", "Sin meta declarada"],
      ["Encuestas efectivas logradas", "980"],
      ["Diferencia con la meta", "Sin meta declarada"],
      ["Cumplimiento de la meta", "Sin meta declarada"],
    ]);
  });

  it("meta de las cuotas: lo dice el rótulo; parcial, excluye las facultades sin cuota", () => {
    const c = crudo();
    Object.assign((c.estudios as Array<Record<string, unknown>>)[0]!, { meta_origen: "cuotas_parcial", diferencia_meta: 120 });
    const cifras = cifrasDeLectura(normalizeCalcMuestraHistorico(c)!.estudios[0]!);
    expect(cifras[0]!.rotulo).toBe("Meta del estudio (suma de cuotas por facultad)");
    expect(cifras[0]!.nota).toBe("Excluye las facultades sin cuota.");
    expect(cifras[2]!.valor).toBe("+120");
  });

  it("aulas sin conteo: aviso con la causa y concordancia", () => {
    expect(avisoAulasSinObservar(h().estudios[0]!)).toBe("3 aulas aplicadas sin conteo de asistentes no entran en lo logrado.");
    expect(avisoAulasSinObservar(h().estudios[1]!)).toBeNull();
    const c = crudo();
    Object.assign((c.estudios as Array<Record<string, unknown>>)[0]!, { aulas_sin_observar: 1 });
    expect(avisoAulasSinObservar(normalizeCalcMuestraHistorico(c)!.estudios[0]!)).toBe("1 aula aplicada sin conteo de asistentes no entra en lo logrado.");
  });

  it("la tarjeta pinta las cuatro cifras y el aviso", () => {
    const el = pintar(<CifrasDeLaLectura estudio={h().estudios[0]!} historico={h()} />);
    expect(el.textContent).toContain("Cumplimiento de la meta");
    expect(el.textContent).toContain("3 aulas aplicadas sin conteo de asistentes no entran en lo logrado.");
    expect(el.textContent).toContain("Meta de la facultad");
    expect(el.textContent).toContain("Logradas en la facultad (según su cuota)");
  });
});

describe("meta por facultad", () => {
  it("de la lectura del estudio elegido, con el motivo cuando falta", () => {
    // o3b, 11: el motivo va una sola vez, como nota de la facultad.
    expect(metaPorFacultad(h(), "estudio-a").map(({ facultad, meta, logradas, nota }) => ({ facultad, meta, logradas, nota }))).toEqual([
      { facultad: "Ciencias e Ingeniería", meta: "400", logradas: "372", nota: undefined },
      { facultad: "Derecho", meta: "", logradas: "", nota: "Sin cuota en el libro" },
    ]);
    expect(metaPorFacultad(h(), "estudio-b")).toEqual([]);
  });

  it("no aparece en el panel de rendimiento por facultad", () => {
    const el = pintar(<RendimientoPorFacultadPanel historico={h()} ocupado={false} onElegir={() => undefined} />);
    expect(el.textContent).not.toMatch(/[Mm]eta/);
  });
});

describe("columna Meta", () => {
  it("con la meta de cada estudio y la causa donde falta", () => {
    const el = pintar(
      <EstudiosAnterioresPanel
        historico={h()} ocupado={false} avisoQuitar={null} lecturaId={null}
        onVerLectura={() => undefined} onUsarReferencia={() => undefined} onQuitar={() => undefined}
        onModo={() => undefined} onAgregar={() => undefined} agregarAbierto={false}
      />,
    );
    const ths = [...el.querySelectorAll("thead th")].map((t) => t.textContent?.trim());
    expect(ths).toContain("Meta");
    const filas = [...el.querySelectorAll("tbody tr")].map((r) => r.textContent ?? "");
    expect(filas[0]).toContain("800");
    expect(filas[1]).toContain("Sin meta declarada");
    // Cabe en 1024: los anchos declarados suman 840 px o menos.
    const cols = [...el.querySelectorAll("col")].map((c) => Number.parseFloat((c as HTMLElement).style.width));
    expect(cols.reduce((s, w) => s + w, 0)).toBeLessThanOrEqual(840);
  });
});

describe("denominador desconocido", () => {
  it("la celda de ajuste dice la causa y el aviso se ve", () => {
    const usa = h().efectividad_por_facultad!.facultades[0]!.usa;
    expect(textoAjuste({ ...usa, aplicado: false, motivo: "denominador_desconocido" }, 12)).toBe("1, sin denominador declarado");
    const c = crudo();
    const ef = c.efectividad_por_facultad as Record<string, unknown>;
    ef.advertencias = [{ tipo: "denominador_desconocido", estudio_id: "estudio-b", mensaje: "Este estudio no declara su denominador y no entra en el promedio." }];
    expect(advertenciasVisibles(normalizeCalcMuestraHistorico(c))).toEqual([
      expect.objectContaining({ texto: "Opinión estudiantil 2024: Este estudio no declara su denominador y no entra en el promedio." }),
    ]);
  });
});
